import { useRef, type ReactNode } from 'react'
import { useListeAnimee } from './liste-animee'

type Props = {
  /** Ce qui distingue cette liste des autres de la page. */
  nom: string
  className: string
  children: ReactNode
}

/** Une liste (`ul`) dont les lignes arrivent en cascade au premier affichage. */
export default function ListeCascade({ nom, className, children }: Props) {
  const liste = useRef<HTMLUListElement>(null)
  useListeAnimee(liste, nom)
  return (
    <ul ref={liste} className={className}>
      {children}
    </ul>
  )
}
