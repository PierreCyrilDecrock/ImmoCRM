import { useLayoutEffect, type RefObject } from 'react'
import { animer, deDepart, mouvementReduit, type Rectangle } from '../lib/mouvement'

/**
 * « La ligne devient la fiche » : au toucher d'une ligne, la place de ses initiales (ou de sa
 * photo) et de son nom est notée ; le titre de la fiche qui s'ouvre part de là.
 */
export type Partie = 'image' | 'nom'

const DUREE_VOL_MS = 320
/** La fiche se lit d'abord : passé ce délai, la place notée ne sert plus. */
const ATTENTE_MS = 1500

const departs = new Map<Partie, { rect: Rectangle; quand: number }>()

export function volEnAttente(): boolean {
  const nom = departs.get('nom')
  return nom !== undefined && Date.now() - nom.quand < 200
}

/** Note la place des éléments marqués `data-vol` dans la ligne touchée. */
export function noterDepart(ligne: Element): void {
  departs.clear()
  if (mouvementReduit()) return
  for (const element of ligne.querySelectorAll<HTMLElement>('[data-vol]')) {
    const rect = element.getBoundingClientRect()
    if (rect.width > 0) {
      departs.set(element.dataset.vol as Partie, { rect, quand: Date.now() })
    }
  }
}

/** À poser sur le titre ou l'image d'une fiche : il arrive de la place notée. */
export function useArrivee(ref: RefObject<HTMLElement | null>, partie: Partie): void {
  useLayoutEffect(() => {
    // Une image plus tard : la page est alors remontée en haut.
    const image = window.requestAnimationFrame(() => {
      const depart = departs.get(partie)
      const element = ref.current
      if (depart === undefined || element === null) return
      const apres = element.getBoundingClientRect()
      if (apres.width === 0 || Date.now() - depart.quand > ATTENTE_MS) return
      departs.delete(partie)
      animer(
        element,
        [
          {
            transformOrigin: 'top left',
            transform: deDepart(depart.rect, apres, partie === 'nom' ? 'hauteur' : 'libre'),
          },
          { transformOrigin: 'top left', transform: 'none' },
        ],
        { duration: DUREE_VOL_MS },
      )
    })
    return () => window.cancelAnimationFrame(image)
  }, [ref, partie])
}
