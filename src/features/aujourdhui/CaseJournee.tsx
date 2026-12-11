import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Hauteur d'une rangée de la grille, en pixels : chaque case en couvre autant qu'il faut. */
const PAS = 4

type Props = {
  cote: 'gauche' | 'droite'
  /** Rang dans l'affichage sur ordinateur (0 par défaut) ; l'ordre du code ne change pas. */
  rang?: 0 | 1 | 2
  /** Estompée pendant une relecture. */
  attenue?: boolean
  children: ReactNode
}

const RANGS = ['', 'min-[1200px]:order-1', 'min-[1200px]:order-2'] as const

/**
 * Une case de `ColonnesJournee` : un bloc, la carte « Maintenant », les trois actions. Sur
 * ordinateur, elle mesure sa hauteur et couvre autant de rangées de 4 px qu'il faut ; collée
 * en haut de sa zone, elle rétrécit quand on replie son bloc.
 */
export default function CaseJournee({ cote, rang = 0, attenue = false, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [rangees, setRangees] = useState<number | null>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (element === null || typeof ResizeObserver === 'undefined') return
    const mesurer = () => setRangees(Math.max(1, Math.ceil(element.offsetHeight / PAS)))
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(element)
    return () => observateur.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      // Sans effet en une colonne (la grille n'existe qu'à partir de 1200 px).
      style={rangees === null ? undefined : { gridRowEnd: `span ${rangees}` }}
      className={`min-w-0 min-[1200px]:self-start min-[1200px]:pb-4 ${
        cote === 'gauche' ? 'min-[1200px]:col-start-1' : 'min-[1200px]:col-start-2'
      } ${RANGS[rang]} ${attenue ? 'opacity-60' : ''}`}
    >
      {children}
    </div>
  )
}
