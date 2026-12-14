import type { ReactNode } from 'react'

/**
 * `fort` : en encre pleine, pour un état final qui doit se voir (un bien vendu). Couleurs qui
 * portent un sens (étape H.1) : `vendeur` (bleu nuit), `acquereur` (orange brûlé), `nouveau`
 * (bleu de l'action) ; `danger` est réservé aux retards, `alerte` à ce qui est à surveiller,
 * `succes` à ce qui est fait ou acquis.
 */
export type GenreEtiquette =
  'neutre' | 'info' | 'succes' | 'alerte' | 'danger' | 'fort' | 'vendeur' | 'acquereur' | 'nouveau'

type Props = { genre?: GenreEtiquette; children: ReactNode }

const COULEURS: Record<GenreEtiquette, string> = {
  neutre: 'bg-creux text-encre-douce',
  info: 'bg-accent-doux text-accent-fort',
  succes: 'bg-succes-doux text-succes',
  alerte: 'bg-alerte-doux text-alerte',
  danger: 'bg-danger-doux text-danger',
  fort: 'bg-encre text-surface',
  vendeur: 'bg-vendeur-doux text-vendeur',
  acquereur: 'bg-acquereur-doux text-acquereur',
  nouveau: 'bg-nouveau-doux text-nouveau',
}

/** Petite pastille de texte qui qualifie un élément : un état, une catégorie, un environnement. */
export default function Etiquette({ genre = 'neutre', children }: Props) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-petit font-semibold ${COULEURS[genre]}`}
    >
      {children}
    </span>
  )
}
