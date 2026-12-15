import { useSyncExternalStore } from 'react'
import { lireReplis, ouvrirRepli, replierZone } from '../lib/navigation-repli'

/**
 * Mémoire des zones repliées de la colonne de navigation, gardée sur l'appareil : chaque
 * ordinateur garde sa propre colonne. Partagée par la colonne et « Consultés récemment ».
 */
const CLE = 'immocrm.navigation-replis'

const abonnes = new Set<() => void>()
let enMemoire: readonly string[] | null = null

function lireMemoire(): readonly string[] {
  if (enMemoire === null) {
    try {
      enMemoire = lireReplis(window.localStorage.getItem(CLE))
    } catch {
      // Stockage refusé (navigation privée) : les replis vivent le temps de la page.
      enMemoire = lireReplis(null)
    }
  }
  return enMemoire
}

function ecrireMemoire(replis: readonly string[]) {
  if (replis === enMemoire) return
  enMemoire = replis
  try {
    window.localStorage.setItem(CLE, JSON.stringify(replis))
  } catch {
    // Sans stockage, les replis restent en mémoire : rien de grave.
  }
  abonnes.forEach((prevenir) => prevenir())
}

function sAbonner(prevenir: () => void) {
  abonnes.add(prevenir)
  return () => {
    abonnes.delete(prevenir)
  }
}

/** Les zones repliées de la colonne ; se met à jour toute seule. */
export function useReplisNavigation(): readonly string[] {
  return useSyncExternalStore(sAbonner, lireMemoire, lireMemoire)
}

/** Replie la zone, ou l'ouvre. */
export function choisirRepli(nom: string, repliee: boolean) {
  const replis = lireMemoire()
  ecrireMemoire(repliee ? replierZone(replis, nom) : ouvrirRepli(replis, nom))
}
