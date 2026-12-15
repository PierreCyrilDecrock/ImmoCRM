import type { SupabaseClient } from '@supabase/supabase-js'
import { enregistrerUnique, lister, type Ligne, type Resultat } from '../../lib/donnees'
import { lireApparenceCompte, versColonne, type ApparenceCompte } from '../apparence/themes'
import {
  AUTOMATISATIONS_PAR_DEFAUT,
  lireAutomatisations,
  versColonneAutomatisations,
  type ReglagesAutomatisations,
} from '../automatisations/regles'
import { MOIS_INACTIVITE_PAR_DEFAUT } from '../hygiene/fiches-inactives'
import { OBJECTIF_FORMATION_PAR_DEFAUT } from '../obligations/formations'
import { DELAIS_PAR_DEFAUT, delaisLisibles, type DelaisRelance } from '../relances/delais'

/** Les réglages modifiables par l'utilisateur. */
export type Reglages = {
  /** Nom du mandataire, tel qu'il apparaît dans l'application. */
  nom_affiche: string
  /** Délai de relance par défaut de chaque température (« 1s », « 1m »…). */
  delais_relance: DelaisRelance
  /**
   * Mention du statut d'agent commercial, obligatoire dans les annonces (immatriculation au
   * RSAC, réseau). Vide : aucune annonce ne peut être dite « prête ».
   */
  mention_agent_commercial: string
  /** Réglages Automatisations : chaque règle active ou non, et ses délais. */
  automatisations: ReglagesAutomatisations
  /** Heures de formation continue visées par année civile (14 par défaut, à faire valider). */
  formation_objectif: number
  /** Une fiche est dite inactive après autant de mois sans échange (36 par défaut). */
  inactives_mois: number
}

/** Dates des sauvegardes, en lecture seule ici (voir `noterExport`). */
export type DatesSauvegarde = {
  /** Dernier export complet fait depuis Réglages. */
  dernier_export_le: string | null
  /** Dernière sauvegarde automatique chiffrée (inscrite par le workflow GitHub). */
  derniere_sauvegarde_le: string | null
}

/** Valeurs utilisées tant que rien n'a été enregistré. */
export const REGLAGES_PAR_DEFAUT: Reglages = {
  nom_affiche: '',
  delais_relance: DELAIS_PAR_DEFAUT,
  mention_agent_commercial: '',
  automatisations: AUTOMATISATIONS_PAR_DEFAUT,
  formation_objectif: OBJECTIF_FORMATION_PAR_DEFAUT,
  inactives_mois: MOIS_INACTIVITE_PAR_DEFAUT,
}

export const LONGUEUR_MAX_NOM_AFFICHE = 80

export const LONGUEUR_MAX_MENTION_AGENT = 500

/**
 * L'adresse qui ouvre Réglages sur le champ de la mention du statut d'agent commercial
 * (« L'ajouter », depuis la checklist de mise en vente) : la page y place le curseur.
 */
export const CHAMP_MENTION_AGENT = 'mention'
export const LIEN_MENTION_AGENT = `/reglages?champ=${CHAMP_MENTION_AGENT}`

/** Vérifie la mention d'agent commercial. Renvoie un message, ou `null` si tout va bien. */
export function validerMentionAgent(mention: string): string | null {
  if (mention.trim().length > LONGUEUR_MAX_MENTION_AGENT) {
    return `La mention ne peut pas dépasser ${LONGUEUR_MAX_MENTION_AGENT} caractères.`
  }
  return null
}

/** Vérifie le nom saisi. Renvoie un message, ou `null` si tout va bien. */
export function validerNomAffiche(nom: string): string | null {
  if (nom.trim().length > LONGUEUR_MAX_NOM_AFFICHE) {
    return `Le nom ne peut pas dépasser ${LONGUEUR_MAX_NOM_AFFICHE} caractères.`
  }
  return null
}

/** Les réglages tels que l'application les utilise, depuis la ligne de la base. */
function depuisLigne(ligne: Partial<Ligne<'reglages'>>): Reglages {
  return {
    nom_affiche: ligne.nom_affiche ?? '',
    delais_relance: delaisLisibles({
      chaud: ligne.relance_chaud,
      tiede: ligne.relance_tiede,
      froid: ligne.relance_froid,
      veille: ligne.relance_veille,
    }),
    mention_agent_commercial: ligne.mention_agent_commercial ?? '',
    automatisations: lireAutomatisations(ligne.automatisations),
    formation_objectif: Number(ligne.formation_heures_objectif ?? OBJECTIF_FORMATION_PAR_DEFAUT),
    inactives_mois: ligne.inactives_mois ?? MOIS_INACTIVITE_PAR_DEFAUT,
  }
}

/**
 * Lit, en une seule requête, les réglages et les dates des sauvegardes du compte connecté
 * (l'écran Aujourd'hui a besoin des deux : le nom affiché et le rappel d'export).
 */
export async function lireReglagesEtSauvegardes(client: SupabaseClient): Promise<
  Resultat<{
    reglages: Reglages
    sauvegardes: DatesSauvegarde
    /** Tri des fiches inactives (étape 4.6) : durée choisie en mois, jour du dernier tri. */
    tri: { mois: number; triLe: string | null }
  }>
> {
  const resultat = await lister(client, 'reglages', { limite: 1 })
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  return {
    ok: true,
    donnees: {
      reglages: ligne === undefined ? REGLAGES_PAR_DEFAUT : depuisLigne(ligne),
      sauvegardes: {
        dernier_export_le: ligne?.dernier_export_le ?? null,
        derniere_sauvegarde_le: ligne?.derniere_sauvegarde_le ?? null,
      },
      tri: { mois: ligne?.inactives_mois ?? 36, triLe: ligne?.tri_inactives_le ?? null },
    },
  }
}

/** Lit les dates des sauvegardes du compte connecté ; aucune si rien n'est enregistré. */
export async function lireDatesSauvegarde(
  client: SupabaseClient,
): Promise<Resultat<DatesSauvegarde>> {
  const resultat = await lireReglagesEtSauvegardes(client)
  return resultat.ok ? { ok: true, donnees: resultat.donnees.sauvegardes } : resultat
}

/** Inscrit le moment d'un export complet réussi (la ligne est créée au besoin). */
export async function noterExport(
  client: SupabaseClient,
  quand: Date,
): Promise<Resultat<DatesSauvegarde>> {
  const resultat = await enregistrerUnique(
    client,
    'reglages',
    { dernier_export_le: quand.toISOString() },
    'user_id',
  )
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: {
      dernier_export_le: resultat.donnees.dernier_export_le,
      derniere_sauvegarde_le: resultat.donnees.derniere_sauvegarde_le,
    },
  }
}

/** Lit les réglages du compte connecté ; les valeurs par défaut si rien n'est enregistré. */
export async function lireReglages(client: SupabaseClient): Promise<Resultat<Reglages>> {
  const resultat = await lister(client, 'reglages', { limite: 1 })
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  return { ok: true, donnees: ligne === undefined ? REGLAGES_PAR_DEFAUT : depuisLigne(ligne) }
}

/**
 * Enregistre les réglages du compte connecté (la ligne est créée au premier
 * enregistrement). Seuls les réglages fournis sont changés.
 */
export async function enregistrerReglages(
  client: SupabaseClient,
  reglages: Partial<Reglages>,
): Promise<Resultat<Reglages>> {
  const {
    nom_affiche,
    delais_relance,
    mention_agent_commercial,
    automatisations,
    formation_objectif,
    inactives_mois,
  } = reglages
  const valeurs = {
    ...(inactives_mois === undefined ? {} : { inactives_mois }),
    ...(formation_objectif === undefined ? {} : { formation_heures_objectif: formation_objectif }),
    ...(automatisations === undefined
      ? {}
      : { automatisations: versColonneAutomatisations(automatisations) }),
    ...(nom_affiche === undefined ? {} : { nom_affiche: nom_affiche.trim() }),
    ...(mention_agent_commercial === undefined
      ? {}
      : { mention_agent_commercial: mention_agent_commercial.trim() }),
    ...(delais_relance === undefined
      ? {}
      : {
          relance_chaud: delais_relance.chaud,
          relance_tiede: delais_relance.tiede,
          relance_froid: delais_relance.froid,
          relance_veille: delais_relance.veille,
        }),
  }
  const resultat = await enregistrerUnique(client, 'reglages', valeurs, 'user_id')
  if (!resultat.ok) return resultat
  return { ok: true, donnees: depuisLigne(resultat.donnees) }
}

/**
 * Lit les thèmes du compte (page Apparence, colonne `apparence`) ; aucun thème créé si rien
 * n'est enregistré.
 */
export async function lireApparence(client: SupabaseClient): Promise<Resultat<ApparenceCompte>> {
  const resultat = await lister(client, 'reglages', { limite: 1 })
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  return { ok: true, donnees: lireApparenceCompte(ligne?.apparence) }
}

/** Enregistre les thèmes du compte (la ligne des réglages est créée au besoin). */
export async function enregistrerApparence(
  client: SupabaseClient,
  apparence: ApparenceCompte,
): Promise<Resultat<ApparenceCompte>> {
  const resultat = await enregistrerUnique(
    client,
    'reglages',
    { apparence: versColonne(apparence) },
    'user_id',
  )
  if (!resultat.ok) return resultat
  return { ok: true, donnees: lireApparenceCompte(resultat.donnees.apparence) }
}
