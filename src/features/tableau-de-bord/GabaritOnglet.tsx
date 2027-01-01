import type { ReactNode } from 'react'
import CarteOnglet, { type Bloc } from './CarteOnglet'

type Props = {
  /** L'identifiant du titre de l'onglet (unique dans la page). */
  id: string
  /** La question de l'onglet, en gras (« Est-ce que je travaille assez ? »). */
  question: string
  /** Ce qui suit la question, en gris : la période, ce que comptent les chiffres. */
  aide?: ReactNode
  /** Un message entre la question et les tuiles (trop peu de dossiers, objectif absent…). */
  avertissement?: ReactNode
  /** Les quatre tuiles (`Tuile`), chacune ouvrant ses dossiers. */
  tuiles: ReactNode
  graphique: Bloc
  liste: Bloc
  /** Sous les deux cartes, sur toute la largeur : ce que raconte l'historique (étape J.10). */
  suite?: ReactNode
  /** Une note en bas de l'onglet (d'où viennent les chiffres). */
  pied?: ReactNode
}

/**
 * Le gabarit commun des onglets du tableau de bord (étape H.15, maquettes t01 et t01b) : une
 * question en titre, quatre tuiles qui ouvrent chacune la liste de leurs dossiers, puis un
 * graphique et une liste côte à côte sur ordinateur (la liste dans une colonne de 380 px),
 * l'un sous l'autre ailleurs.
 */
export default function GabaritOnglet({
  id,
  question,
  aide,
  avertissement,
  tuiles,
  graphique,
  liste,
  suite,
  pied,
}: Props) {
  return (
    <section aria-labelledby={`${id}-question`} className="flex min-w-0 flex-col gap-4">
      <p className="text-base text-encre-douce">
        <strong id={`${id}-question`} className="font-semibold text-encre">
          {question}
        </strong>{' '}
        {aide}
      </p>
      {avertissement}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{tuiles}</div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <CarteOnglet id={`${id}-graphique`} bloc={graphique} />
        <CarteOnglet id={`${id}-liste`} bloc={liste} />
      </div>
      {suite}
      {pied !== undefined && <div className="text-xs text-encre-douce">{pied}</div>}
    </section>
  )
}
