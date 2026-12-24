import type { SupabaseClient } from '@supabase/supabase-js'
import {
  ajouterJours,
  ajouterMois,
  ecartJours,
  formaterDate,
  formaterDateCourte,
} from '../../lib/dates'
import { appeler, enregistrerUnique, lister, type Resultat } from '../../lib/donnees'
import { libelleRole, libelleSource, type Contact } from '../contacts/contacts'
import { creerTache, type Tache } from '../taches/taches'

/**
 * Fiches inactives (étape 4.6) : le tri que le RGPD demande. Repère de la CNIL rappelé par le
 * cadrage : un prospect se garde 3 ans après le dernier contact. La page liste les fiches sans
 * échange depuis une durée réglable ; pour chacune, on choisit : relancer, anonymiser ou
 * supprimer. Rien n'est jamais supprimé ni anonymisé automatiquement.
 *
 * Les clients ayant une vente sont traités à part : une vente en cours, ou close depuis
 * moins de 5 ans (obligations de conservation, lutte contre le blanchiment), protège la
 * fiche ; la base refuse alors l'anonymisation, et la suppression n'est pas proposée (elle
 * emporterait le dossier de vente).
 */

/** Durée sans échange au-delà de laquelle une fiche est listée, par défaut : 36 mois. */
export const MOIS_INACTIVITE_PAR_DEFAUT = 36

/** Les durées proposées, en mois. */
export const DUREES_INACTIVITE = [
  { valeur: '12', libelle: '1 an' },
  { valeur: '24', libelle: '2 ans' },
  { valeur: '36', libelle: '3 ans', annonce: '3 ans, repère de la CNIL' },
  { valeur: '60', libelle: '5 ans' },
] as const

export type DureeInactivite = (typeof DUREES_INACTIVITE)[number]['valeur']

/** Une vente close se garde 5 ans avant de pouvoir anonymiser ses clients. */
export const ANNEES_CONSERVATION_VENTE = 5

/** Le tri revient chaque trimestre. */
export const JOURS_ENTRE_TRIS = 91

/** Au plus, le nombre de fiches lues d'un coup. */
export const LIMITE_FICHES_INACTIVES = 200

/** Une fiche inactive, telle que la renvoie la fonction de la base `fiches_inactives`. */
export type FicheInactive = Pick<
  Contact,
  | 'id'
  | 'type'
  | 'civilite'
  | 'prenom'
  | 'nom'
  | 'raison_sociale'
  | 'roles'
  | 'source'
  | 'dernier_contact_le'
  | 'prochaine_action_le'
  | 'archived_at'
> & {
  /** Ventes non annulées auxquelles la personne a pris part. */
  ventes: number
  vente_en_cours: boolean
  /** Date de la dernière vente (acte, encaissement ou dernière étape). */
  derniere_vente_le: string | null
}

/** Ramène une durée enregistrée à l'une des durées proposées (36 mois sinon). */
export function dureeLisible(mois: number | null | undefined): DureeInactivite {
  const trouvee = DUREES_INACTIVITE.find((duree) => Number(duree.valeur) === mois)
  return trouvee?.valeur ?? '36'
}

/** Le premier jour qui n'est plus « inactif » : une fiche est listée si son dernier échange est avant. */
export function dateLimite(aujourdhui: string, mois: number): string {
  return ajouterMois(aujourdhui, -mois)
}

/** Fin de la conservation d'une fiche ayant une vente close ; `null` sans vente close. */
export function finConservation(fiche: Pick<FicheInactive, 'ventes' | 'derniere_vente_le'>) {
  if (fiche.ventes === 0 || fiche.derniere_vente_le === null) return null
  return ajouterMois(fiche.derniere_vente_le, ANNEES_CONSERVATION_VENTE * 12)
}

/** Ce que l'on peut faire d'une fiche inactive. */
export type ActionsPermises = {
  relancer: boolean
  anonymiser: boolean
  supprimer: boolean
  /** Pourquoi l'anonymisation n'est pas encore permise ; `null` si elle l'est. */
  raison: string | null
}

export function actionsPermises(
  fiche: Pick<
    FicheInactive,
    'ventes' | 'vente_en_cours' | 'derniere_vente_le' | 'prochaine_action_le'
  >,
  aujourdhui: string,
): ActionsPermises {
  // Une relance déjà prévue : inutile d'en créer une autre.
  const relancer = fiche.prochaine_action_le === null
  if (fiche.ventes === 0) return { relancer, anonymiser: true, supprimer: true, raison: null }
  if (fiche.vente_en_cours) {
    return {
      relancer,
      anonymiser: false,
      supprimer: false,
      raison: 'Une vente est en cours : la fiche se garde.',
    }
  }
  const fin = finConservation(fiche)
  if (fin !== null && fin > aujourdhui) {
    return {
      relancer,
      anonymiser: false,
      supprimer: false,
      raison: `Vente de moins de ${ANNEES_CONSERVATION_VENTE} ans : à garder jusqu'au ${formaterDate(fin)}.`,
    }
  }
  return { relancer, anonymiser: true, supprimer: false, raison: null }
}

/** Sépare les prospects (aucune vente) des clients ayant une vente, traités à part. */
export function separer(fiches: readonly FicheInactive[]): {
  prospects: FicheInactive[]
  clients: FicheInactive[]
} {
  return {
    prospects: fiches.filter((fiche) => fiche.ventes === 0),
    clients: fiches.filter((fiche) => fiche.ventes > 0),
  }
}

/** Le tri est à faire : jamais fait, ou fait il y a un trimestre ou plus. */
export function triAFaire(triLe: string | null, aujourdhui: string): boolean {
  return triLe === null || ecartJours(triLe, aujourdhui) >= JOURS_ENTRE_TRIS
}

/** Le jour où le tri reviendra dans les alertes. */
export function prochainTri(triLe: string | null, aujourdhui: string): string {
  return triLe === null ? aujourdhui : ajouterJours(triLe, JOURS_ENTRE_TRIS)
}

/** Ancienneté du dernier échange, en mots : « il y a 3 ans et 2 mois ». */
export function anciennete(depuis: string, aujourdhui: string): string {
  const [a1, m1, j1] = depuis.split('-').map(Number)
  const [a2, m2, j2] = aujourdhui.split('-').map(Number)
  if ([a1, m1, j1, a2, m2, j2].some((n) => n === undefined || Number.isNaN(n))) return ''
  let mois = ((a2 ?? 0) - (a1 ?? 0)) * 12 + ((m2 ?? 0) - (m1 ?? 0))
  if ((j2 ?? 0) < (j1 ?? 0)) mois -= 1
  mois = Math.max(0, mois)
  const ans = Math.floor(mois / 12)
  const reste = mois % 12
  const morceaux: string[] = []
  if (ans > 0) morceaux.push(`${ans} an${ans > 1 ? 's' : ''}`)
  if (reste > 0) morceaux.push(`${reste} mois`)
  return morceaux.length === 0 ? 'il y a moins d’un mois' : `il y a ${morceaux.join(' et ')}`
}

// ---------------------------------------------------------------------------
// Accès aux données
// ---------------------------------------------------------------------------

/** Les fiches sans échange depuis `mois` mois, les plus anciennes d'abord, et leur nombre. */
export async function listerFichesInactives(
  client: SupabaseClient,
  aujourdhui: string,
  mois: number,
  limite: number = LIMITE_FICHES_INACTIVES,
): Promise<Resultat<{ fiches: FicheInactive[]; total: number }>> {
  const resultat = await appeler(client, 'fiches_inactives', {
    p_avant: dateLimite(aujourdhui, mois),
    p_limite: limite,
  })
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: {
      fiches: resultat.donnees.map((ligne) => {
        const fiche: FicheInactive & { total?: number } = { ...ligne }
        delete fiche.total
        return fiche
      }),
      total: Number(resultat.donnees[0]?.total ?? 0),
    },
  }
}

/** Les réglages du tri : la durée choisie et la date du dernier tri. */
export type ReglagesTri = { mois: number; triLe: string | null }

export async function lireReglagesTri(client: SupabaseClient): Promise<Resultat<ReglagesTri>> {
  const resultat = await lister(client, 'reglages', { limite: 1 })
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  return {
    ok: true,
    donnees: {
      mois: ligne?.inactives_mois ?? MOIS_INACTIVITE_PAR_DEFAUT,
      triLe: ligne?.tri_inactives_le ?? null,
    },
  }
}

/** Enregistre la durée d'inactivité choisie (la ligne des réglages est créée au besoin). */
export async function enregistrerDureeInactivite(
  client: SupabaseClient,
  mois: number,
): Promise<Resultat<ReglagesTri>> {
  const resultat = await enregistrerUnique(client, 'reglages', { inactives_mois: mois }, 'user_id')
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: { mois: resultat.donnees.inactives_mois, triLe: resultat.donnees.tri_inactives_le },
  }
}

/** Note que le tri est fait aujourd'hui : l'alerte revient dans un trimestre. */
export async function noterTriFait(
  client: SupabaseClient,
  aujourdhui: string,
): Promise<Resultat<ReglagesTri>> {
  const resultat = await enregistrerUnique(
    client,
    'reglages',
    { tri_inactives_le: aujourdhui },
    'user_id',
  )
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: { mois: resultat.donnees.inactives_mois, triLe: resultat.donnees.tri_inactives_le },
  }
}

/** Anonymise une fiche : identité, coordonnées et textes libres effacés, statistiques gardées. */
export function anonymiserContact(client: SupabaseClient, id: string): Promise<Resultat<Contact>> {
  return appeler(client, 'anonymiser_contact', { p_id: id })
}

/** Les ventes (non annulées) auxquelles une personne a pris part. */
export async function lireVentesDuContact(
  client: SupabaseClient,
  id: string,
): Promise<Resultat<Pick<FicheInactive, 'ventes' | 'vente_en_cours' | 'derniere_vente_le'>>> {
  const resultat = await appeler(client, 'contact_ventes', { p_id: id })
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  return {
    ok: true,
    donnees: {
      ventes: ligne?.nombre ?? 0,
      vente_en_cours: ligne?.en_cours ?? false,
      derniere_vente_le: ligne?.derniere_le ?? null,
    },
  }
}

/** Relancer une fiche inactive : une relance pour aujourd'hui, qui part dans « À rappeler ». */
export function relancerFiche(
  client: SupabaseClient,
  fiche: Pick<FicheInactive, 'id'>,
  nom: string,
  aujourdhui: string,
): Promise<Resultat<Tache>> {
  return creerTache(client, {
    titre: `Reprendre contact avec ${nom}`.slice(0, 200),
    motif:
      'Fiche sans échange depuis longtemps (tri des fiches inactives) : relancer ou anonymiser.',
    categorie: 'relance',
    echeance: aujourdhui,
    contact_id: fiche.id,
  })
}

/** Fiches montrées à la fois dans un onglet de la page, puis « Afficher les 10 suivantes ». */
export const FICHES_PAR_PAGE = 10

/**
 * La ligne sous le nom d'une fiche inactive (maquette m03) : « Prospect · dernier échange le
 * 2 oct. 2023 · boitage » ; « aucun échange noté » sans échange. Le dernier mot est la source.
 */
export function resumeFicheInactive(
  fiche: Pick<FicheInactive, 'roles' | 'dernier_contact_le' | 'source'>,
  aujourdhui: string,
): string {
  const roles = fiche.roles.length === 0 ? 'Prospect' : fiche.roles.map(libelleRole).join(', ')
  const echange =
    fiche.dernier_contact_le === null
      ? 'aucun échange noté'
      : `dernier échange le ${formaterDateCourte(fiche.dernier_contact_le, aujourdhui)}`
  const source = libelleSource(fiche.source)
  return [roles, echange, source === null ? null : source.toLocaleLowerCase('fr')]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}
