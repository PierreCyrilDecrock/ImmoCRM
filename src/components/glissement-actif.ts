import { useLayoutEffect, useRef, type RefObject } from 'react'
import { animer, COURBES, DUREES, deDepart, fini, type Rectangle } from '../lib/mouvement'

/**
 * Le fond de l'entrée active d'une navigation glisse vers la nouvelle entrée au lieu de sauter.
 * `selecteur` désigne, dans le conteneur, l'élément qui porte ce fond : le temps du trajet, son
 * fond est repris par un calque placé derrière son texte.
 */
export function useGlissementActif(
  conteneur: RefObject<HTMLElement | null>,
  cle: string,
  selecteur: string,
): void {
  const place = useRef<Rectangle | null>(null)

  useLayoutEffect(() => {
    const cible = conteneur.current?.querySelector<HTMLElement>(selecteur)
    const avant = place.current
    const apres = cible?.getBoundingClientRect()
    place.current = apres !== undefined && apres.width > 0 ? apres : null
    if (!cible || avant === null || apres === undefined || apres.width === 0) return
    if (avant.top === apres.top && avant.left === apres.left) return
    const style = window.getComputedStyle(cible)
    const calque = document.createElement('span')
    calque.setAttribute('aria-hidden', 'true')
    Object.assign(calque.style, {
      position: 'absolute',
      inset: '0',
      zIndex: '-1',
      transformOrigin: 'top left',
      background: style.backgroundColor,
      borderRadius: style.borderRadius,
      pointerEvents: 'none',
    })
    const animation = animer(
      calque,
      [{ transform: deDepart(avant, apres) }, { transform: 'none' }],
      { duration: DUREES.ample, easing: COURBES.ressort },
    )
    if (animation === null) return
    const ancien = {
      position: cible.style.position,
      isolation: cible.style.isolation,
      background: cible.style.background,
    }
    if (style.position === 'static') cible.style.position = 'relative'
    cible.style.isolation = 'isolate'
    cible.style.background = 'transparent'
    cible.append(calque)
    const remettre = () => {
      calque.remove()
      Object.assign(cible.style, ancien)
    }
    void fini(animation).then(remettre)
    return () => {
      animation.cancel()
      remettre()
    }
  }, [conteneur, cle, selecteur])
}
