import type { ReactNode } from 'react'
import Icone from './Icone'

type Props = {
  /** Ce qui manque encore : « Premier relevé cette semaine ». */
  titre: string
  children: ReactNode
}

/** Dans une carte, un graphique qui n'a pas encore ses données dit ce qui viendra (étape J.10). */
export default function VientBientot({ titre, children }: Props) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-bord-fort/50 px-4 py-8 text-center">
      <Icone nom="horloge" className="size-8 text-encre-douce" />
      <p className="text-base font-semibold text-encre">{titre}</p>
      <p className="max-w-sm text-sm text-encre-douce">{children}</p>
    </div>
  )
}
