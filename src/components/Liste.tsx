import { useRef, type ReactNode } from 'react'
import { useListeAnimee } from './liste-animee'

type Props = { children: ReactNode }

/** Liste de lignes séparées par un filet. À remplir avec des `LigneListe`. */
export default function Liste({ children }: Props) {
  const liste = useRef<HTMLUListElement>(null)
  useListeAnimee(liste, 'liste')
  return (
    <ul
      ref={liste}
      className="divide-y divide-bord overflow-hidden rounded-2xl bg-surface ring-1 ring-bord"
    >
      {children}
    </ul>
  )
}
