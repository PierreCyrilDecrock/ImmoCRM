import { useRef, type ReactNode } from 'react'
import { useListeAnimee } from './liste-animee'

type Props = {
  /** Plusieurs listes (les lettres de A à Z) qui bougent comme une seule. */
  children: ReactNode
  className?: string
}

export default function ZoneListe({ children, className }: Props) {
  const zone = useRef<HTMLDivElement>(null)
  useListeAnimee(zone, 'zone')
  return (
    <div ref={zone} data-liste-animee="" className={className}>
      {children}
    </div>
  )
}
