import { useSyncExternalStore } from 'react'
import {
  basculerFavori,
  lireMemoireColonne,
  tailleSuivante,
  type MemoireColonne,
} from '../lib/navigation-colonne'

/**
 * Mémoire de la colonne de navigation (ordinateur) : sa taille et ses favoris, gardés sur
 * l'appareil, pas dans la base. Chaque ordinateur garde sa propre colonne.
 */
const CLE = 'immocrm.navigation-colonne'

const abonnes = new Set<() => void>()
let enMemoire: MemoireColonne | null = null

function lire(): MemoireColonne {
  if (enMemoire === null) {
    try {
      enMemoire = lireMemoireColonne(window.localStorage.getItem(CLE))
    } catch {
      // Stockage refusé (navigation privée) : la colonne vit le temps de la page.
      enMemoire = lireMemoireColonne(null)
    }
  }
  return enMemoire
}

function ecrire(memoire: MemoireColonne) {
  enMemoire = memoire
  try {
    window.localStorage.setItem(CLE, JSON.stringify(memoire))
  } catch {
    // Sans stockage, le choix reste en mémoire : rien de grave.
  }
  abonnes.forEach((prevenir) => prevenir())
}

function sAbonner(prevenir: () => void) {
  abonnes.add(prevenir)
  return () => {
    abonnes.delete(prevenir)
  }
}

/** La taille et les favoris de la colonne ; se met à jour tout seul. */
export function useMemoireColonne(): MemoireColonne {
  return useSyncExternalStore(sAbonner, lire, lire)
}

/** Fait passer la colonne à la taille suivante. */
export function changerTailleColonne() {
  const memoire = lire()
  ecrire({ ...memoire, taille: tailleSuivante(memoire.taille) })
}

/** Épingle la page aux favoris, ou l'en retire. */
export function basculerFavoriColonne(chemin: string) {
  const memoire = lire()
  ecrire({ ...memoire, favoris: basculerFavori(memoire.favoris, chemin) })
}
