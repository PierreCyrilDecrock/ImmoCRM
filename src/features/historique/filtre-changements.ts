import { useSyncExternalStore } from 'react'

/**
 * Le filtre « Changements » du Journal et de l'onglet Activité des fiches : éteint au départ,
 * puis gardé sur l'appareil, le même partout. Rien n'est écrit dans la base.
 */
const CLE = 'immocrm.changements'

const abonnes = new Set<() => void>()
let enMemoire: boolean | null = null

export function lireFiltreChangements(): boolean {
  if (enMemoire === null) {
    try {
      enMemoire = window.localStorage.getItem(CLE) === 'oui'
    } catch {
      // Stockage refusé (navigation privée) : le choix vit le temps de la page.
      enMemoire = false
    }
  }
  return enMemoire
}

function sAbonner(prevenir: () => void) {
  abonnes.add(prevenir)
  return () => {
    abonnes.delete(prevenir)
  }
}

export function useFiltreChangements(): [boolean, (allume: boolean) => void] {
  return [
    useSyncExternalStore(sAbonner, lireFiltreChangements, lireFiltreChangements),
    choisirFiltreChangements,
  ]
}

export function choisirFiltreChangements(allume: boolean) {
  enMemoire = allume
  try {
    if (allume) window.localStorage.setItem(CLE, 'oui')
    else window.localStorage.removeItem(CLE)
  } catch {
    // Sans stockage, le choix reste en mémoire : rien de grave.
  }
  abonnes.forEach((prevenir) => prevenir())
}
