import type { ReactNode } from 'react'

/** Le cadre blanc qui regroupe les outils flottants d'un coin de la carte. */
export default function CadreOutilsCarte({
  coin,
  rangee = 1,
  children,
}: {
  coin: 'gauche' | 'droite'
  /** 2 : sous le premier cadre (téléphone, où tout ne tient pas sur une ligne). */
  rangee?: 1 | 2
  children: ReactNode
}) {
  return (
    <div
      className={`absolute ${rangee === 1 ? 'top-3' : 'top-[4.5rem]'} ${coin === 'gauche' ? 'left-3' : 'right-3'} z-[900] flex items-center gap-1 rounded-xl border border-bord bg-surface p-1 shadow-md`}
    >
      {children}
    </div>
  )
}
