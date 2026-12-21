import type { ReactNode } from 'react'

/** Une rubrique d'un panneau de la carte : un petit titre en capitales, puis son contenu. */
export default function RubriqueCarte({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="text-[11px] font-semibold tracking-[0.05em] text-encre-douce uppercase">
        {titre}
      </h2>
      {children}
    </section>
  )
}
