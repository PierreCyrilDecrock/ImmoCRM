import { flushSync } from 'react-dom'
import { mouvementReduit } from '../../lib/mouvement'

const DUREE_MS = 500

/**
 * Change le mode ou le thème en révélant les nouvelles couleurs en cercle depuis l'élément
 * touché (View Transitions). Sans prise en charge, ou avec moins de mouvement, le changement
 * est immédiat.
 */
export function avecRevelation(depuis: Element | null, changer: () => void): void {
  if (mouvementReduit() || typeof document.startViewTransition !== 'function') {
    changer()
    return
  }
  const rect = depuis?.getBoundingClientRect()
  const x = rect === undefined ? window.innerWidth / 2 : rect.left + rect.width / 2
  const y = rect === undefined ? window.innerHeight / 2 : rect.top + rect.height / 2
  const rayon = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const racine = document.documentElement
  racine.classList.add('revelation')
  const transition = document.startViewTransition(() => flushSync(changer))
  transition.ready
    .then(() => {
      racine.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rayon}px at ${x}px ${y}px)`] },
        { duration: DUREE_MS, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
  void transition.finished.finally(() => racine.classList.remove('revelation'))
}
