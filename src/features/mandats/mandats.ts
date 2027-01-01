import type { SupabaseClient } from '@supabase/supabase-js'
import {
  appeler,
  creer,
  lire,
  listerPage,
  modifier,
  type PageLignes,
  type Resultat,
} from '../../lib/donnees'
import { dateDuJour } from '../../lib/dates'
import type { Bien } from '../biens/biens'
import type { Contact } from '../contacts/contacts'
import { lireJoursEtape } from '../historique/jours-etape'
import type { Passage, ProjetVendeur } from '../projets/pipeline-vendeur'
import type { Avenant, EtatTermine, Mandat, ValeursAvenant, ValeursMandat } from './regles-mandat'

/**
 * Mandats : lecture et écriture. Les règles (dates, rétractation, honoraires, saisie) sont
 * dans `regles-mandat.ts`. La base tient le bien à jour (statut « en mandat », prix du mandat
 * et de ses avenants) et refuse les visites sans mandat actif (migration 0020).
 */

/** Un mandat avec son bien, son projet de vente et le vendeur, pour l'affichage. */
export type MandatAffiche = {
  id: string
  mandat: Mandat
  bien: Bien | null
  projet: ProjetVendeur | null
  /** Le vendeur : le contact principal du projet. */
  contact: Contact | null
  /** Les jours du projet dans son étape, pauses déduites, si elle a été coupée (`lireJoursEtape`). */
  joursEnCours: number | null
}

/** Au plus autant de mandats actifs sur la page Mandats (bien au-delà d'une activité seule). */
export const MAX_MANDATS_ACTIFS = 200

export const TAILLE_PAGE_MANDATS = 50

function distincts(valeurs: readonly (string | null)[]): string[] {
  return [...new Set(valeurs.filter((valeur): valeur is string => valeur !== null))]
}

/** Ajoute à chaque mandat son bien, son projet et le vendeur (trois lectures au plus). */
export async function completerMandats(
  client: SupabaseClient,
  mandats: readonly Mandat[],
): Promise<Resultat<MandatAffiche[]>> {
  const idsBiens = distincts(mandats.map((mandat) => mandat.bien_id))
  const idsProjets = distincts(mandats.map((mandat) => mandat.projet_vendeur_id))
  const [biens, projets] = await Promise.all([
    idsBiens.length === 0
      ? null
      : listerPage(client, 'biens', {
          archives: 'avec',
          filtres: [{ colonne: 'id', genre: 'parmi', valeur: idsBiens }],
          tri: [{ colonne: 'id' }],
          debut: 0,
          taille: idsBiens.length,
        }),
    idsProjets.length === 0
      ? null
      : listerPage(client, 'projets_vendeurs', {
          archives: 'avec',
          filtres: [{ colonne: 'id', genre: 'parmi', valeur: idsProjets }],
          tri: [{ colonne: 'id' }],
          debut: 0,
          taille: idsProjets.length,
        }),
  ])
  if (biens !== null && !biens.ok) return biens
  if (projets !== null && !projets.ok) return projets
  const lesProjets = projets?.donnees.lignes ?? []
  const idsContacts = distincts(lesProjets.map((projet) => projet.contact_id))
  const [contacts, joursEtape] = await Promise.all([
    idsContacts.length === 0
      ? null
      : listerPage(client, 'contacts', {
          archives: 'avec',
          filtres: [{ colonne: 'id', genre: 'parmi', valeur: idsContacts }],
          tri: [{ colonne: 'id' }],
          debut: 0,
          taille: idsContacts.length,
        }),
    lireJoursEtape(client, 'projets_vendeurs', lesProjets, dateDuJour()),
  ])
  if (contacts !== null && !contacts.ok) return contacts

  const parBien = new Map((biens?.donnees.lignes ?? []).map((bien) => [bien.id, bien]))
  const parProjet = new Map(lesProjets.map((projet) => [projet.id, projet]))
  const parContact = new Map(
    (contacts?.donnees.lignes ?? []).map((contact) => [contact.id, contact]),
  )
  return {
    ok: true,
    donnees: mandats.map((mandat) => {
      const projet =
        mandat.projet_vendeur_id === null ? null : (parProjet.get(mandat.projet_vendeur_id) ?? null)
      return {
        id: mandat.id,
        mandat,
        bien: parBien.get(mandat.bien_id) ?? null,
        projet,
        contact: projet === null ? null : (parContact.get(projet.contact_id) ?? null),
        joursEnCours: projet === null ? null : (joursEtape.get(projet.id) ?? null),
      }
    }),
  }
}

/**
 * Les mandats actifs, ceux qui finissent le plus tôt d'abord (page Mandats). `tronque` : il
 * y en a plus que `MAX_MANDATS_ACTIFS`.
 */
export async function lireMandatsActifs(
  client: SupabaseClient,
): Promise<Resultat<{ mandats: MandatAffiche[]; tronque: boolean }>> {
  const page = await listerPage(client, 'mandats', {
    filtres: [{ colonne: 'etat', genre: 'egal', valeur: 'actif' }],
    tri: [{ colonne: 'date_fin' }, { colonne: 'date_signature' }, { colonne: 'id' }],
    debut: 0,
    taille: MAX_MANDATS_ACTIFS,
    compter: true,
  })
  if (!page.ok) return page
  const mandats = await completerMandats(client, page.donnees.lignes)
  if (!mandats.ok) return mandats
  const total = page.donnees.total ?? page.donnees.lignes.length
  return { ok: true, donnees: { mandats: mandats.donnees, tronque: total > MAX_MANDATS_ACTIFS } }
}

/** Une page des mandats terminés (expirés, résiliés, vendus), les plus récents d'abord. */
export async function lirePageMandatsTermines(
  client: SupabaseClient,
  options: { debut: number; compter: boolean },
): Promise<Resultat<PageLignes<MandatAffiche>>> {
  const page = await listerPage(client, 'mandats', {
    filtres: [{ colonne: 'etat', genre: 'parmi', valeur: ['expire', 'resilie', 'vendu'] }],
    tri: [{ colonne: 'etat_le', croissant: false }, { colonne: 'id' }],
    debut: options.debut,
    taille: TAILLE_PAGE_MANDATS,
    compter: options.compter,
  })
  if (!page.ok) return page
  const lignes = await completerMandats(client, page.donnees.lignes)
  if (!lignes.ok) return lignes
  return { ok: true, donnees: { lignes: lignes.donnees, total: page.donnees.total } }
}

/** Un mandat, avec son bien, son projet et le vendeur. */
export async function lireMandatAffiche(
  client: SupabaseClient,
  id: string,
): Promise<Resultat<MandatAffiche>> {
  const lu = await lire(client, 'mandats', id)
  if (!lu.ok) return lu
  const complet = await completerMandats(client, [lu.donnees])
  if (!complet.ok) return complet
  const affiche = complet.donnees[0]
  return affiche === undefined
    ? { ok: false, erreur: { genre: 'introuvable', message: 'Mandat introuvable.' } }
    : { ok: true, donnees: affiche }
}

/** Les avenants d'un mandat, du plus récent au plus ancien. */
export async function listerAvenants(
  client: SupabaseClient,
  mandatId: string,
): Promise<Resultat<Avenant[]>> {
  const page = await listerPage(client, 'mandats_avenants', {
    archives: 'avec',
    filtres: [{ colonne: 'mandat_id', genre: 'egal', valeur: mandatId }],
    tri: [
      { colonne: 'date_avenant', croissant: false },
      { colonne: 'created_at', croissant: false },
      { colonne: 'id' },
    ],
    debut: 0,
    taille: 200,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/**
 * Les mandats d'un bien ou d'un projet de vente, le plus récent d'abord (l'actif s'il y en a
 * un, puis les anciens). `archives` : `'avec'` pour l'export d'un contact.
 */
export async function listerMandatsLies(
  client: SupabaseClient,
  lien: { bienId: string } | { projetIds: string[] },
  archives: 'sans' | 'avec' = 'sans',
): Promise<Resultat<Mandat[]>> {
  if ('projetIds' in lien && lien.projetIds.length === 0) return { ok: true, donnees: [] }
  const page = await listerPage(client, 'mandats', {
    archives,
    filtres: [
      'bienId' in lien
        ? { colonne: 'bien_id', genre: 'egal', valeur: lien.bienId }
        : { colonne: 'projet_vendeur_id', genre: 'parmi', valeur: lien.projetIds },
    ],
    tri: [{ colonne: 'date_signature', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: 200,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Le nombre de mandats en cours (compteur de l'onglet Mandats) : une lecture comptée. */
export async function compterMandatsActifs(client: SupabaseClient): Promise<Resultat<number>> {
  const page = await listerPage(client, 'mandats', {
    filtres: [{ colonne: 'etat', genre: 'egal', valeur: 'actif' }],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: 1,
    compter: true,
  })
  if (!page.ok) return page
  return { ok: true, donnees: page.donnees.total ?? page.donnees.lignes.length }
}

/**
 * Les mandats en cours d'une liste de biens (cartes de la vue Biens : « exclusif », « Mandat
 * échu ») : une lecture pour toute la page.
 */
export async function listerMandatsActifsDesBiens(
  client: SupabaseClient,
  bienIds: readonly string[],
): Promise<Resultat<Mandat[]>> {
  if (bienIds.length === 0) return { ok: true, donnees: [] }
  const page = await listerPage(client, 'mandats', {
    filtres: [
      { colonne: 'bien_id', genre: 'parmi', valeur: [...bienIds] },
      { colonne: 'etat', genre: 'egal', valeur: 'actif' },
    ],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: bienIds.length,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Le mandat actif d'un bien, s'il en a un. */
export async function mandatActifDuBien(
  client: SupabaseClient,
  bienId: string,
): Promise<Resultat<Mandat | null>> {
  const page = await listerPage(client, 'mandats', {
    filtres: [
      { colonne: 'bien_id', genre: 'egal', valeur: bienId },
      { colonne: 'etat', genre: 'egal', valeur: 'actif' },
    ],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  if (!page.ok) return page
  return { ok: true, donnees: page.donnees.lignes[0] ?? null }
}

// ---------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------

/**
 * Signe le mandat d'un projet de vente : le projet passe à « Mandat signé » et le mandat est
 * créé, en une seule opération ; le bien passe « En mandat » et prend le prix du mandat.
 */
export async function signerMandat(
  client: SupabaseClient,
  projetId: string,
  valeurs: ValeursMandat,
): Promise<Resultat<Mandat>> {
  const resultat = await appeler(client, 'signer_mandat', {
    p_projet: projetId,
    p_type: valeurs.type,
    p_numero: valeurs.numero,
    p_date_signature: valeurs.date_signature,
    p_date_debut: valeurs.date_debut,
    ...(valeurs.duree_mois === null ? {} : { p_duree_mois: valeurs.duree_mois }),
    p_date_fin: valeurs.date_fin,
    p_reconduction: valeurs.reconduction,
    p_prix_vente: valeurs.prix_vente,
    ...(valeurs.honoraires_montant === null
      ? {}
      : { p_honoraires_montant: valeurs.honoraires_montant }),
    ...(valeurs.honoraires_pourcentage === null
      ? {}
      : { p_honoraires_pourcentage: valeurs.honoraires_pourcentage }),
    p_honoraires_charge: valeurs.honoraires_charge,
    p_hors_etablissement: valeurs.hors_etablissement,
    p_demande_expresse: valeurs.demande_expresse,
    p_notes: valeurs.notes,
  })
  if (!resultat.ok) return resultat
  const mandat = resultat.donnees[0]
  return mandat === undefined
    ? { ok: false, erreur: { genre: 'inconnue', message: 'Le mandat n’a pas été créé.' } }
    : { ok: true, donnees: mandat }
}

/**
 * Enregistre le formulaire « Modifier le mandat ». La date de la demande expresse est notée
 * quand la case est cochée, effacée quand elle est décochée.
 */
export function modifierMandat(
  client: SupabaseClient,
  mandat: Mandat,
  valeurs: ValeursMandat,
  aujourdhui: string,
): Promise<Resultat<Mandat>> {
  return modifier(client, 'mandats', mandat.id, {
    ...valeurs,
    demande_expresse_le: valeurs.demande_expresse
      ? (mandat.demande_expresse_le ?? aujourdhui)
      : null,
  })
}

/** Le vendeur demande expressément que la diffusion commence avant la fin du délai. */
export function noterDemandeExpresse(
  client: SupabaseClient,
  id: string,
  aujourdhui: string,
): Promise<Resultat<Mandat>> {
  return modifier(client, 'mandats', id, {
    demande_expresse: true,
    demande_expresse_le: aujourdhui,
  })
}

/** Clôture un mandat : vendu, expiré ou résilié, à la date donnée. Le bien suit. */
export function cloturerMandat(
  client: SupabaseClient,
  id: string,
  etat: EtatTermine,
  le: string,
): Promise<Resultat<Mandat>> {
  return modifier(client, 'mandats', id, { etat, etat_le: le })
}

/** Ajoute un avenant ; la base met à jour le mandat, puis le bien (prix, historique). */
export function ajouterAvenant(
  client: SupabaseClient,
  valeurs: ValeursAvenant,
): Promise<Resultat<Avenant>> {
  return creer(client, 'mandats_avenants', valeurs)
}

/**
 * Passe un projet à « Mandat signé » depuis le pipeline ou sa fiche : les critères des étapes
 * franchies d'abord (source du contact, motif, estimation…), puis le mandat, signé en une
 * seule opération avec le changement d'étape.
 */
export async function signerMandatDuProjet(
  client: SupabaseClient,
  projet: ProjetVendeur,
  passage: Passage,
  valeurs: ValeursMandat,
): Promise<Resultat<Mandat>> {
  if (passage.source !== null) {
    const source = await modifier(client, 'contacts', projet.contact_id, passage.source)
    if (!source.ok) return source
  }
  // Le type et la date du mandat viennent du mandat lui-même ; l'étape change avec lui.
  const criteres = { ...passage.projet }
  delete (criteres as Partial<typeof criteres>).etape
  delete (criteres as Partial<typeof criteres>).etat
  delete criteres.mandat_type
  delete criteres.mandat_le
  if (Object.keys(criteres).length > 0) {
    const enregistres = await modifier(client, 'projets_vendeurs', projet.id, criteres)
    if (!enregistres.ok) return enregistres
  }
  return signerMandat(client, projet.id, valeurs)
}
