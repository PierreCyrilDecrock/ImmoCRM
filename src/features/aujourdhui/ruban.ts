import { bornesRendezVous } from './maintenant'
import type { Tache } from '../taches/taches'

/**
 * Le ruban de la journée (écran Aujourd'hui) : les rendez-vous placés sur une frise
 * horizontale. Fonctions pures ; tout est compté en minutes depuis minuit.
 */

/** La frise couvre au moins 9 h – 19 h, et s'élargit pour un rendez-vous plus tôt ou plus tard. */
const DEBUT_HABITUEL = 9 * 60
const FIN_HABITUELLE = 19 * 60

/**
 * Place réservée à un bloc, au minimum : une part de la frise, pour que son heure se lise en
 * entier et qu'il reste touchable, et jamais moins d'une demi-heure.
 */
const PART_MINIMALE_D_UN_BLOC = 1 / 10
const DUREE_MINIMALE_AFFICHEE = 30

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

/** La frise qui contient ces blocs, à l'heure pleine. */
function etendue(blocs: readonly { debut: number; fin: number }[]): { debut: number; fin: number } {
  return {
    debut: Math.floor(Math.min(DEBUT_HABITUEL, ...blocs.map((b) => b.debut)) / 60) * 60,
    fin: Math.ceil(Math.max(FIN_HABITUELLE, ...blocs.map((b) => b.fin)) / 60) * 60,
  }
}

export function construireRuban(
  agenda: readonly { id: string; tache: Pick<Tache, 'heure' | 'duree'> }[],
): Ruban {
  const reels = agenda.flatMap(({ id, tache }) => {
    const lues = bornesRendezVous(tache)
    if (lues === null) return []
    return [{ id, debut: lues.debut, fin: Math.min(24 * 60, lues.fin) }]
  })
  const frise = etendue(reels)
  const minimum = Math.max(
    DUREE_MINIMALE_AFFICHEE,
    Math.round((frise.fin - frise.debut) * PART_MINIMALE_D_UN_BLOC),
  )
  const bornes = reels.map(({ id, debut, fin }) => {
    // En toute fin de journée, le bloc s'élargit vers la gauche : il ne sort pas de la frise.
    const depart = Math.min(debut, 24 * 60 - minimum)
    return { id, debut: depart, fin: Math.min(24 * 60, Math.max(fin, depart + minimum)) }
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

  const { debut, fin } = etendue(blocs)
  const heures = Array.from({ length: (fin - debut) / 60 }, (_, i) => debut / 60 + i)
  return { debut, fin, heures, blocs, rangs: Math.max(1, finsDesRangs.length) }
}

/** La place d'un instant sur la frise, en pourcentage de sa largeur. */
export function placeSurLeRuban(minutes: number, ruban: Pick<Ruban, 'debut' | 'fin'>): number {
  return ((minutes - ruban.debut) / (ruban.fin - ruban.debut)) * 100
}
