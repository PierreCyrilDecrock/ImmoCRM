import type { SupabaseClient } from '@supabase/supabase-js'
import { estDateValide } from '../../lib/dates'
import { archiver, creer, listerPage, modifier, type Ligne, type Resultat } from '../../lib/donnees'
import { compresserPhoto } from '../../lib/image'
import { formaterDecimal, lireNombre } from '../../lib/nombres'
import { envoyerFichier, supprimerFichiers } from '../../lib/stockage'
import { cheminJustificatif, ESPACE_JUSTIFICATIFS } from '../finances/depenses'

/**
 * La formation continue (étape 4.5) : les formations suivies (date, intitulé, organisme,
 * heures, photo de l'attestation) et le compteur de l'année civile face à l'objectif réglable
 * (14 heures par an par défaut, chiffre à faire valider). En fin d'année, une alerte rappelle
 * les heures qui manquent. Voir docs/donnees.md, « Obligations personnelles ».
 */

export type Formation = Ligne<'formations'>

/** L'objectif par défaut, en heures par année civile (cadrage, section Conformité). */
export const OBJECTIF_FORMATION_PAR_DEFAUT = 14

/** Bornes de l'objectif et des heures d'une formation (la base les vérifie aussi). */
export const HEURES_MAX = 200

/** Longueur maximale de l'intitulé et de l'organisme. */
export const TEXTE_MAX = 200

/**
 * Le mois (1 à 12) à partir duquel l'alerte de fin d'année paraît si l'objectif n'est pas
 * atteint : le 1er novembre, deux mois avant la fin de l'année.
 */
export const MOIS_ALERTE_FORMATION = 11

/** « 7 h », « 3,5 h ». */
export function formaterHeures(heures: number): string {
  return `${formaterDecimal(Math.round(heures * 10) / 10)}\u00a0h`
}

/** Additionne des heures au dixième, sans les erreurs d'arrondi des nombres à virgule. */
export function sommeHeures(heures: readonly number[]): number {
  return heures.reduce((total, h) => total + Math.round(h * 10), 0) / 10
}

/** Lit un nombre d'heures (« 7 », « 3,5 », « 7 h ») ; `null` si rien n'est saisi. */
export function lireHeures(saisie: string): number | null | 'invalide' {
  const heures = lireNombre(saisie.trim().replace(/\s*h$/i, ''), 1)
  if (heures === null || heures === 'invalide') return heures
  return heures <= 0 || heures > HEURES_MAX ? 'invalide' : heures
}

// ---------------------------------------------------------------------------
// Compteur de l'année
// ---------------------------------------------------------------------------

export type CompteurFormation = {
  annee: number
  heures: number
  objectif: number
  /** Heures qui manquent (0 si l'objectif est atteint). */
  reste: number
  atteint: boolean
  /** Part de l'objectif, de 0 à 1. */
  part: number
}

/** Les heures suivies pendant l'année civile, face à l'objectif. */
export function compteurFormation(
  formations: readonly Pick<Formation, 'suivie_le' | 'heures'>[],
  annee: number,
  objectif: number,
): CompteurFormation {
  const debut = `${annee}-`
  const heures = sommeHeures(
    formations.filter((f) => f.suivie_le.startsWith(debut)).map((f) => f.heures),
  )
  const reste = Math.max(0, sommeHeures([objectif, -heures]))
  return {
    annee,
    heures,
    objectif,
    reste,
    atteint: reste === 0,
    part: objectif <= 0 ? 1 : Math.min(1, heures / objectif),
  }
}

/**
 * L'alerte de fin d'année : à partir du 1er novembre, tant que l'objectif de l'année en
 * cours n'est pas atteint. Elle porte sur l'année du jour.
 */
export function formationEnRetard(compteur: CompteurFormation, aujourdhui: string): boolean {
  const annee = Number(aujourdhui.slice(0, 4))
  const mois = Number(aujourdhui.slice(5, 7))
  return compteur.annee === annee && mois >= MOIS_ALERTE_FORMATION && !compteur.atteint
}

/** « 7 h sur 14 h » ; « 15 h sur 14 h, objectif atteint ». */
export function phraseCompteur(compteur: CompteurFormation): string {
  const base = `${formaterHeures(compteur.heures)} sur ${formaterHeures(compteur.objectif)}`
  return compteur.atteint ? `${base}, objectif atteint` : base
}

/** « Encore 7 h avant le 31 décembre » ; l'année passée : « Il a manqué 7 h ». */
export function phraseReste(compteur: CompteurFormation, aujourdhui: string): string {
  if (compteur.atteint) return 'Objectif atteint'
  const anneeDuJour = Number(aujourdhui.slice(0, 4))
  if (compteur.annee < anneeDuJour) return `Il a manqué ${formaterHeures(compteur.reste)}`
  return `Encore ${formaterHeures(compteur.reste)} avant le 31 décembre`
}

/** Vérifie l'objectif saisi ; renvoie les heures, ou un message. */
export function lireObjectif(
  saisie: string,
): { ok: true; heures: number } | { ok: false; message: string } {
  const heures = lireHeures(saisie)
  if (heures === null) return { ok: false, message: 'Indiquez un nombre d’heures.' }
  if (heures === 'invalide') {
    return { ok: false, message: `Un nombre d’heures entre 0,1 et ${HEURES_MAX}.` }
  }
  return { ok: true, heures }
}

// ---------------------------------------------------------------------------
// Saisie
// ---------------------------------------------------------------------------

export type BrouillonFormation = {
  le: string
  intitule: string
  organisme: string
  heures: string
}

export type ErreursFormation = Partial<Record<keyof BrouillonFormation, string>>

export type ValeursFormation = {
  suivie_le: string
  intitule: string
  organisme: string
  heures: number
}

export function brouillonFormation(aujourdhui: string, formation?: Formation): BrouillonFormation {
  if (formation === undefined) return { le: aujourdhui, intitule: '', organisme: '', heures: '' }
  return {
    le: formation.suivie_le,
    intitule: formation.intitule,
    organisme: formation.organisme,
    heures: formaterDecimal(formation.heures),
  }
}

/** Vérifie la saisie d'une formation : date (pas dans le futur), intitulé, heures. */
export function preparerFormation(
  saisie: BrouillonFormation,
  aujourdhui: string,
): { ok: true; valeurs: ValeursFormation } | { ok: false; erreurs: ErreursFormation } {
  const erreurs: ErreursFormation = {}
  if (!estDateValide(saisie.le)) erreurs.le = 'Indiquez la date de la formation.'
  else if (saisie.le > aujourdhui) erreurs.le = 'Notez une formation une fois suivie.'
  else if (saisie.le < '2000-01-01') erreurs.le = 'Date trop ancienne.'
  const intitule = saisie.intitule.trim()
  if (intitule === '') erreurs.intitule = 'Indiquez l’intitulé.'
  else if (intitule.length > TEXTE_MAX) erreurs.intitule = `${TEXTE_MAX} caractères au plus.`
  const organisme = saisie.organisme.trim()
  if (organisme.length > TEXTE_MAX) erreurs.organisme = `${TEXTE_MAX} caractères au plus.`
  const heures = lireHeures(saisie.heures)
  if (heures === null) erreurs.heures = 'Indiquez le nombre d’heures.'
  else if (heures === 'invalide') {
    erreurs.heures = `Un nombre d’heures entre 0,1 et ${HEURES_MAX} (exemple : 3,5).`
  }
  if (Object.keys(erreurs).length > 0 || typeof heures !== 'number') return { ok: false, erreurs }
  return { ok: true, valeurs: { suivie_le: saisie.le, intitule, organisme, heures } }
}

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

/** Lignes lues par requête ; une année en compte bien moins. */
const PAR_PAGE = 1000

/**
 * Les formations d'une année civile (non retirées), des plus récentes aux plus anciennes.
 * `taille` : au plus, le nombre de lignes lues (l'écran Aujourd'hui en lit 100, bien assez
 * pour une année).
 */
export async function listerFormations(
  client: SupabaseClient,
  annee: number,
  taille = PAR_PAGE,
): Promise<Resultat<Formation[]>> {
  const page = await listerPage(client, 'formations', {
    filtres: [
      { colonne: 'suivie_le', genre: 'min', valeur: `${annee}-01-01` },
      { colonne: 'suivie_le', genre: 'max', valeur: `${annee}-12-31` },
    ],
    tri: [{ colonne: 'suivie_le', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Le jour de la plus ancienne formation (non archivée) ; `null` s'il n'y en a pas. */
export async function premiereFormation(client: SupabaseClient): Promise<Resultat<string | null>> {
  const page = await listerPage(client, 'formations', {
    tri: [{ colonne: 'suivie_le' }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  if (!page.ok) return page
  return { ok: true, donnees: page.donnees.lignes[0]?.suivie_le ?? null }
}

export function creerFormation(
  client: SupabaseClient,
  valeurs: ValeursFormation,
): Promise<Resultat<Formation>> {
  return creer(client, 'formations', valeurs)
}

export function modifierFormation(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursFormation,
): Promise<Resultat<Formation>> {
  return modifier(client, 'formations', id, valeurs)
}

/** Retire une formation du compteur (elle reste dans l'export complet). */
export function retirerFormation(client: SupabaseClient, id: string): Promise<Resultat<unknown>> {
  return archiver(client, 'formations', id)
}

/**
 * Joint la photo de l'attestation : compressée dans l'appareil, envoyée dans l'espace privé
 * « justificatifs » (dossier du compte et de la formation), puis notée sur la formation.
 * L'ancienne photo, s'il y en avait une, est retirée après coup.
 */
export async function joindreAttestation(
  client: SupabaseClient,
  valeurs: { userId: string; formation: Pick<Formation, 'id' | 'justificatif'>; fichier: Blob },
): Promise<Resultat<Formation>> {
  const image = await compresserPhoto(valeurs.fichier)
  if (image === null) {
    return {
      ok: false,
      erreur: { genre: 'invalide', message: 'Cette image ne peut pas être lue par l’appareil.' },
    }
  }
  const nom = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const chemin = cheminJustificatif(valeurs.userId, valeurs.formation.id, nom)
  const envoi = await envoyerFichier(client, ESPACE_JUSTIFICATIFS, chemin, image.photo)
  if (!envoi.ok) return envoi
  const inscription = await modifier(client, 'formations', valeurs.formation.id, {
    justificatif: chemin,
    justificatif_taille: image.photo.size,
  })
  if (!inscription.ok) {
    await supprimerFichiers(client, ESPACE_JUSTIFICATIFS, [chemin])
    return inscription
  }
  const ancien = valeurs.formation.justificatif
  if (ancien !== null) await supprimerFichiers(client, ESPACE_JUSTIFICATIFS, [ancien])
  return inscription
}

/** Retire la photo de l'attestation : le fichier d'abord, puis la mention sur la formation. */
export async function retirerAttestation(
  client: SupabaseClient,
  formation: Pick<Formation, 'id' | 'justificatif'>,
): Promise<Resultat<Formation>> {
  if (formation.justificatif !== null) {
    const fichier = await supprimerFichiers(client, ESPACE_JUSTIFICATIFS, [formation.justificatif])
    if (!fichier.ok) return fichier
  }
  return modifier(client, 'formations', formation.id, {
    justificatif: null,
    justificatif_taille: null,
  })
}

/** Toutes les attestations du compte, retirées comprises (pour vider le projet de test). */
export async function cheminsAttestations(client: SupabaseClient): Promise<Resultat<string[]>> {
  const chemins: string[] = []
  for (let debut = 0; ; debut += PAR_PAGE) {
    const page = await listerPage(client, 'formations', {
      archives: 'avec',
      filtres: [{ colonne: 'justificatif', genre: 'nonVide' }],
      tri: [{ colonne: 'id' }],
      debut,
      taille: PAR_PAGE,
    })
    if (!page.ok) return page
    for (const formation of page.donnees.lignes) {
      if (formation.justificatif !== null) chemins.push(formation.justificatif)
    }
    if (page.donnees.lignes.length < PAR_PAGE) return { ok: true, donnees: chemins }
  }
}
