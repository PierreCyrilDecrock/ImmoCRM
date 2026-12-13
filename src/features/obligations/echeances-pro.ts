import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, ecartJours, estDateValide, formaterDate } from '../../lib/dates'
import { archiver, creer, listerPage, modifier, type Ligne, type Resultat } from '../../lib/donnees'

/**
 * Les échéances professionnelles (étape 4.5) : l'attestation d'habilitation, l'assurance de
 * responsabilité civile professionnelle (RCP) et toute autre échéance réglable, avec leur
 * date de fin. Elles entrent dans le bloc Alertes de l'écran Aujourd'hui 60 jours avant la fin,
 * puis reviennent à 30 jours (même reportées) et le jour où elles sont dépassées.
 */

export type EcheancePro = Ligne<'echeances_pro'>

export type NatureEcheance = 'habilitation' | 'rcp' | 'autre'

/** Les natures, dans l'ordre des pastilles, avec l'intitulé proposé à la création. */
export const NATURES_ECHEANCE: readonly {
  valeur: NatureEcheance
  libelle: string
  intitule: string
}[] = [
  {
    valeur: 'habilitation',
    libelle: 'Attestation d’habilitation',
    intitule: 'Attestation d’habilitation',
  },
  { valeur: 'rcp', libelle: 'Assurance RCP', intitule: 'Assurance responsabilité civile pro' },
  { valeur: 'autre', libelle: 'Autre', intitule: '' },
]

export function libelleNature(nature: string): string {
  return NATURES_ECHEANCE.find((option) => option.valeur === nature)?.libelle ?? 'Autre'
}

function estNature(valeur: string): valeur is NatureEcheance {
  return NATURES_ECHEANCE.some((option) => option.valeur === valeur)
}

/** Les deux rappels, en jours avant la fin (cadrage : 60 et 30 jours). */
export const RAPPELS_ECHEANCE = [60, 30] as const

/** Longueurs maximales (la base les vérifie aussi). */
export const LIBELLE_MAX = 200
export const NOTE_ECHEANCE_MAX = 500

/**
 * Le palier atteint par une échéance : `60` (premier rappel), `30` (second), `0` (dépassée,
 * c'est-à-dire le lendemain de la fin), `null` (plus de 60 jours : rien à signaler).
 */
export type PalierEcheance = 60 | 30 | 0

export function palierEcheance(finLe: string, aujourdhui: string): PalierEcheance | null {
  const jours = ecartJours(aujourdhui, finLe)
  if (jours < 0) return 0
  if (jours <= RAPPELS_ECHEANCE[1]) return 30
  if (jours <= RAPPELS_ECHEANCE[0]) return 60
  return null
}

/** Le dernier jour à lire pour trouver les échéances à signaler (60 jours devant). */
export function limiteRappels(aujourdhui: string): string {
  return ajouterJours(aujourdhui, RAPPELS_ECHEANCE[0])
}

/** « Fin dans 45 jours, le 27/01/2027 », « Fin aujourd'hui », « Dépassée depuis 3 jours ». */
export function phraseEcheancePro(finLe: string, aujourdhui: string): string {
  const jours = ecartJours(aujourdhui, finLe)
  if (jours < 0) {
    const depuis = -jours
    return `Dépassée depuis ${depuis === 1 ? 'hier' : `${depuis} jours`} (fin le ${formaterDate(finLe)})`
  }
  if (jours === 0) return 'Fin aujourd’hui'
  if (jours === 1) return 'Fin demain'
  return `Fin dans ${jours} jours, le ${formaterDate(finLe)}`
}

// ---------------------------------------------------------------------------
// Saisie
// ---------------------------------------------------------------------------

export type BrouillonEcheance = {
  nature: NatureEcheance
  libelle: string
  fin: string
  note: string
}

export type ErreursEcheance = Partial<Record<keyof BrouillonEcheance, string>>

export type ValeursEcheance = {
  nature: NatureEcheance
  libelle: string
  fin_le: string
  note: string
}

export function brouillonEcheance(echeance?: EcheancePro): BrouillonEcheance {
  if (echeance === undefined) {
    return { nature: 'habilitation', libelle: 'Attestation d’habilitation', fin: '', note: '' }
  }
  return {
    nature: estNature(echeance.nature) ? echeance.nature : 'autre',
    libelle: echeance.libelle,
    fin: echeance.fin_le,
    note: echeance.note,
  }
}

/**
 * Change la nature d'un brouillon : l'intitulé suit, tant qu'il est vide ou encore celui
 * proposé pour l'ancienne nature.
 */
export function changerNature(
  brouillon: BrouillonEcheance,
  nature: NatureEcheance,
): BrouillonEcheance {
  const proposes = NATURES_ECHEANCE.map((option) => option.intitule)
  const libre = brouillon.libelle.trim() === '' || proposes.includes(brouillon.libelle)
  const intitule = NATURES_ECHEANCE.find((option) => option.valeur === nature)?.intitule ?? ''
  return { ...brouillon, nature, libelle: libre ? intitule : brouillon.libelle }
}

export function preparerEcheance(
  saisie: BrouillonEcheance,
): { ok: true; valeurs: ValeursEcheance } | { ok: false; erreurs: ErreursEcheance } {
  const erreurs: ErreursEcheance = {}
  const libelle = saisie.libelle.trim()
  if (libelle === '') erreurs.libelle = 'Indiquez l’intitulé.'
  else if (libelle.length > LIBELLE_MAX) erreurs.libelle = `${LIBELLE_MAX} caractères au plus.`
  if (!estDateValide(saisie.fin)) erreurs.fin = 'Indiquez la date de fin.'
  else if (saisie.fin < '2000-01-01') erreurs.fin = 'Date trop ancienne.'
  const note = saisie.note.trim()
  if (note.length > NOTE_ECHEANCE_MAX) erreurs.note = `${NOTE_ECHEANCE_MAX} caractères au plus.`
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return { ok: true, valeurs: { nature: saisie.nature, libelle, fin_le: saisie.fin, note } }
}

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

/** Au plus, le nombre d'échéances lues : une poignée suffit à un mandataire. */
export const ECHEANCES_MAX = 100

/**
 * Les échéances (non retirées), de la plus proche à la plus lointaine. `jusquAu` : seulement
 * celles qui finissent ce jour-là ou avant (les alertes).
 */
export async function listerEcheances(
  client: SupabaseClient,
  jusquAu?: string,
): Promise<Resultat<{ lignes: EcheancePro[]; total: number }>> {
  const page = await listerPage(client, 'echeances_pro', {
    filtres: jusquAu === undefined ? [] : [{ colonne: 'fin_le', genre: 'max', valeur: jusquAu }],
    tri: [{ colonne: 'fin_le' }, { colonne: 'id' }],
    debut: 0,
    taille: ECHEANCES_MAX,
    compter: true,
  })
  if (!page.ok) return page
  return {
    ok: true,
    donnees: {
      lignes: page.donnees.lignes,
      total: page.donnees.total ?? page.donnees.lignes.length,
    },
  }
}

export function creerEcheance(
  client: SupabaseClient,
  valeurs: ValeursEcheance,
): Promise<Resultat<EcheancePro>> {
  return creer(client, 'echeances_pro', valeurs)
}

export function modifierEcheance(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursEcheance,
): Promise<Resultat<EcheancePro>> {
  return modifier(client, 'echeances_pro', id, valeurs)
}

/** Retire une échéance de la liste et des alertes (elle reste dans l'export complet). */
export function retirerEcheance(client: SupabaseClient, id: string): Promise<Resultat<unknown>> {
  return archiver(client, 'echeances_pro', id)
}
