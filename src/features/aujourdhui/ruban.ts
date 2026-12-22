import { bornesRendezVous } from './maintenant'
import type { Tache } from '../taches/taches'

/**
 * Le ruban de la journée (écran Aujourd'hui) : les rendez-vous placés sur une frise
 * horizontale. Fonctions pures ; tout est compté en minutes depuis minuit.
 */

/** La frise couvre au moins 9 h – 19 h, et s'élargit pour un rendez-vous plus tôt ou plus tard. */
const DEBUT_HABITUEL = 9 * 60
const FIN_HABITUELLE = 19 * 60

/** Place réservée à un bloc, au minimum : un rendez-vous très court reste lisible et touchable. */
export const DUREE_MINIMALE_AFFICHEE = 30

export type BlocRuban = { id: string; debut: number; fin: number; rang: number }

export type Ruban = {
  debut: number
  fin: number
  /** Les heures pleines à graduer. */
  heures: number[]
  blocs: BlocRuban[]
  /** Nombre de lignes : plus d'une quand des rendez-vous se chevauchent. */
  rangs: number
}

export function construireRuban(
  agenda: readonly { id: string; tache: Pick<Tache, 'heure' | 'duree'> }[],
): Ruban {
  const bornes = agenda.flatMap(({ id, tache }) => {
    const lues = bornesRendezVous(tache)
    if (lues === null) return []
    const fin = Math.min(24 * 60, Math.max(lues.fin, lues.debut + DUREE_MINIMALE_AFFICHEE))
    return [{ id, debut: lues.debut, fin }]
  })
  bornes.sort((a, b) => a.debut - b.debut || a.fin - b.fin)

  // Chaque rendez-vous prend la première ligne libre à son heure de début.
  const finsDesRangs: number[] = []
  const blocs = bornes.map((bloc) => {
    const libre = finsDesRangs.findIndex((fin) => fin <= bloc.debut)
    const rang = libre === -1 ? finsDesRangs.length : libre
    finsDesRangs[rang] = bloc.fin
    return { ...bloc, rang }
  })

  const debut = Math.floor(Math.min(DEBUT_HABITUEL, ...blocs.map((b) => b.debut)) / 60) * 60
  const fin = Math.ceil(Math.max(FIN_HABITUELLE, ...blocs.map((b) => b.fin)) / 60) * 60
  const heures = Array.from({ length: (fin - debut) / 60 }, (_, i) => debut / 60 + i)
  return { debut, fin, heures, blocs, rangs: Math.max(1, finsDesRangs.length) }
}

/** La place d'un instant sur la frise, en pourcentage de sa largeur. */
export function placeSurLeRuban(minutes: number, ruban: Pick<Ruban, 'debut' | 'fin'>): number {
  return ((minutes - ruban.debut) / (ruban.fin - ruban.debut)) * 100
}
