import type { SupabaseClient } from '@supabase/supabase-js'
import { estDateValide } from '../../lib/dates'
import { archiver, creer, listerPage, modifier, type Ligne, type Resultat } from '../../lib/donnees'
import { formaterDecimal } from '../../lib/nombres'
import { lireKilometres } from './montants'

/**
 * Les trajets professionnels (étape 4.4) : date, motif, kilomètres, et un lien facultatif
 * vers le rendez-vous qui les a motivés (une tâche avec une heure). Les kilomètres ne sont
 * pas convertis en euros : le barème est l'affaire du comptable.
 */

export type Trajet = Ligne<'trajets'>

/** Un rendez-vous proposé pour un trajet : une tâche avec une heure, ce jour-là. */
export type RendezVousTrajet = Pick<Ligne<'taches'>, 'id' | 'titre' | 'heure' | 'lieu' | 'echeance'>

/** Longueur maximale du motif (la base la vérifie aussi). */
export const MOTIF_MAX = 200

export type BrouillonTrajet = {
  le: string
  motif: string
  distance: string
  /** Aller et retour : la distance saisie est doublée. */
  allerRetour: boolean
  tacheId: string | null
}

export type ErreursTrajet = Partial<Record<'le' | 'motif' | 'distance', string>>

export type ValeursTrajet = {
  trajet_le: string
  motif: string
  distance: number
  tache_id: string | null
}

export function brouillonTrajet(aujourdhui: string, trajet?: Trajet): BrouillonTrajet {
  if (trajet === undefined) {
    return { le: aujourdhui, motif: '', distance: '', allerRetour: true, tacheId: null }
  }
  return {
    le: trajet.trajet_le,
    motif: trajet.motif,
    distance: formaterDecimal(trajet.distance),
    allerRetour: false,
    tacheId: trajet.tache_id,
  }
}

/** Le motif proposé par un rendez-vous : son titre, et son lieu s'il en a un. */
export function motifDuRendezVous(rendezVous: Pick<RendezVousTrajet, 'titre' | 'lieu'>): string {
  const lieu = rendezVous.lieu.trim()
  const motif = lieu === '' ? rendezVous.titre : `${rendezVous.titre} — ${lieu}`
  return motif.slice(0, MOTIF_MAX)
}

/** Vérifie un trajet : date (pas dans le futur), motif, distance (doublée pour un aller-retour). */
export function preparerTrajet(
  saisie: BrouillonTrajet,
  aujourdhui: string,
): { ok: true; valeurs: ValeursTrajet } | { ok: false; erreurs: ErreursTrajet } {
  const erreurs: ErreursTrajet = {}
  if (!estDateValide(saisie.le)) erreurs.le = 'Indiquez la date du trajet.'
  else if (saisie.le > aujourdhui) erreurs.le = 'Cette date ne peut pas être dans le futur.'
  else if (saisie.le < '2000-01-01') erreurs.le = 'Date trop ancienne.'
  const motif = saisie.motif.trim()
  if (motif === '') erreurs.motif = 'Indiquez le motif du trajet.'
  else if (motif.length > MOTIF_MAX) erreurs.motif = `${MOTIF_MAX} caractères au plus.`
  const lu = lireKilometres(saisie.distance)
  let distance: number | null = null
  if (lu === null) erreurs.distance = 'Indiquez la distance.'
  else if (lu === 'invalide') erreurs.distance = 'Distance illisible (exemple : 23,4).'
  else {
    distance = saisie.allerRetour ? Math.round(lu * 20) / 10 : lu
    if (distance > 5000) erreurs.distance = 'Distance trop grande.'
  }
  if (Object.keys(erreurs).length > 0 || distance === null) return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: { trajet_le: saisie.le, motif, distance, tache_id: saisie.tacheId },
  }
}

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

const PAR_PAGE = 1000

/** Les trajets d'une année civile (non archivés), des plus récents aux plus anciens. */
export async function listerTrajets(
  client: SupabaseClient,
  annee: number,
): Promise<Resultat<Trajet[]>> {
  const trajets: Trajet[] = []
  for (let debut = 0; ; debut += PAR_PAGE) {
    const page = await listerPage(client, 'trajets', {
      filtres: [
        { colonne: 'trajet_le', genre: 'min', valeur: `${annee}-01-01` },
        { colonne: 'trajet_le', genre: 'max', valeur: `${annee}-12-31` },
      ],
      tri: [{ colonne: 'trajet_le', croissant: false }, { colonne: 'id' }],
      debut,
      taille: PAR_PAGE,
    })
    if (!page.ok) return page
    // La base renvoie la distance en nombre (colonne numeric lue par l'API).
    trajets.push(...page.donnees.lignes.map((t) => ({ ...t, distance: Number(t.distance) })))
    if (page.donnees.lignes.length < PAR_PAGE) return { ok: true, donnees: trajets }
  }
}

/** Le jour du plus ancien trajet (non archivé) ; `null` s'il n'y en a pas. */
export async function premierTrajet(client: SupabaseClient): Promise<Resultat<string | null>> {
  const page = await listerPage(client, 'trajets', {
    tri: [{ colonne: 'trajet_le' }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  if (!page.ok) return page
  return { ok: true, donnees: page.donnees.lignes[0]?.trajet_le ?? null }
}

/** Les rendez-vous d'un jour (tâches avec une heure, non annulées), dans l'ordre des heures. */
export async function rendezVousDuJour(
  client: SupabaseClient,
  jour: string,
): Promise<Resultat<RendezVousTrajet[]>> {
  const page = await listerPage(client, 'taches', {
    filtres: [
      { colonne: 'echeance', genre: 'egal', valeur: jour },
      { colonne: 'heure', genre: 'nonVide' },
    ],
    tri: [{ colonne: 'heure' }, { colonne: 'id' }],
    debut: 0,
    taille: 30,
  })
  if (!page.ok) return page
  return {
    ok: true,
    donnees: page.donnees.lignes
      .filter((tache) => tache.etat !== 'annulee')
      .map(({ id, titre, heure, lieu, echeance }) => ({ id, titre, heure, lieu, echeance })),
  }
}

export function creerTrajet(
  client: SupabaseClient,
  valeurs: ValeursTrajet,
): Promise<Resultat<Trajet>> {
  return creer(client, 'trajets', valeurs)
}

export function modifierTrajet(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursTrajet,
): Promise<Resultat<Trajet>> {
  return modifier(client, 'trajets', id, valeurs)
}

export function retirerTrajet(client: SupabaseClient, id: string): Promise<Resultat<unknown>> {
  return archiver(client, 'trajets', id)
}
