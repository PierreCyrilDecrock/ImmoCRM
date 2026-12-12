import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'

type Props = {
  /** La liste des dossiers qui composent le chiffre. */
  vers: string
  libelle: string
  valeur: string
  /** Une ligne sous le chiffre : « 3 exclusifs sur 7 mandats ». */
  detail?: ReactNode
  /** Le chiffre n'a pas assez de dossiers pour avoir un sens : dit pourquoi. */
  avertissement?: string | null
  /** Un contenu en plus (jauge, petite liste), sous le détail. */
  children?: ReactNode
}

/**
 * Une tuile du tableau de bord (étape 3.3) : un libellé, un grand chiffre et une ligne
 * d'explication. Toute la tuile est un lien vers la liste des dossiers qui composent le
 * chiffre. Quand il y a trop peu de dossiers, la tuile le dit en toutes lettres, sur fond
 * ambré, au lieu d'afficher un pourcentage trompeur.
 */
export default function TuileIndicateur({
  vers,
  libelle,
  valeur,
  detail,
  avertissement = null,
  children,
}: Props) {
  return (
    <li className="flex">
      <Link
        to={vers}
        className="flex w-full flex-col gap-1.5 rounded-2xl bg-surface p-4 ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="text-sm font-medium text-encre-douce">{libelle}</span>
          <Icone nom="chevron" className="size-5 shrink-0 text-encre-douce" />
        </span>
        <span
          className={`font-semibold tracking-tight text-encre tabular-nums ${avertissement === null ? 'text-3xl' : 'text-2xl'}`}
        >
          {valeur}
        </span>
        {detail !== undefined && <span className="text-sm text-encre-douce">{detail}</span>}
        {avertissement !== null && (
          <span className="rounded-lg bg-alerte-doux px-2.5 py-1.5 text-xs font-medium text-alerte">
            {avertissement}
          </span>
        )}
        {children}
      </Link>
    </li>
  )
}
