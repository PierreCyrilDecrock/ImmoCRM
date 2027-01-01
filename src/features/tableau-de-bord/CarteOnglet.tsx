import type { ReactNode } from 'react'

export type Bloc = {
  titre: string
  /** À droite du titre : un repère gris (« objectif 40 par semaine ») ou un lien. */
  meta?: ReactNode
  contenu: ReactNode
}

/** Un bloc blanc titré du tableau de bord, comme une carte de la maquette (`card`, `ch`). */
export default function CarteOnglet({ id, bloc }: { id: string; bloc: Bloc }) {
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id={id} className="font-titre text-base font-bold text-encre">
          {bloc.titre}
        </h3>
        {bloc.meta !== undefined && <div className="text-sm text-encre-douce">{bloc.meta}</div>}
      </div>
      {bloc.contenu}
    </section>
  )
}
