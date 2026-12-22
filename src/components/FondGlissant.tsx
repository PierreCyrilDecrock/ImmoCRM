import { useLayoutEffect, useRef } from 'react'
import { animer, COURBES, deDepart, type Rectangle } from '../lib/mouvement'

/** La dernière place connue du fond de chaque groupe (onglets, navigation). */
const places = new Map<string, Rectangle>()

type Props = {
  /** Les éléments d'un même groupe se passent le fond. */
  groupe: string
  className: string
  duree?: number
}

/**
 * Le fond (ou le trait) de l'élément actif d'un ensemble : posé dans le nouvel élément actif,
 * il part de la place de l'ancien et glisse jusqu'à la sienne.
 */
export default function FondGlissant({ groupe, className, duree = 260 }: Props) {
  const fond = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const element = fond.current
    if (element === null) return
    const avant = places.get(groupe)
    const apres = element.getBoundingClientRect()
    if (avant !== undefined && apres.width > 0 && avant.width > 0) {
      animer(element, [{ transform: deDepart(avant, apres) }, { transform: 'none' }], {
        duration: duree,
        easing: duree > 300 ? COURBES.ressort : COURBES.sortie,
      })
    }
    places.set(groupe, apres)
    return () => {
      // Encore dans la page : c'est la place que le prochain fond quittera.
      const derniere = element.getBoundingClientRect()
      if (derniere.width > 0) places.set(groupe, derniere)
    }
  }, [groupe, duree])

  return (
    <span
      ref={fond}
      aria-hidden="true"
      className={`pointer-events-none absolute origin-top-left ${className}`}
    />
  )
}
