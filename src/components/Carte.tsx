import type { ReactNode } from 'react'

type Props = {
  titre?: string
  /** À droite du titre : un lien discret (« Modifier », « Tout voir », étape H.8). */
  action?: ReactNode
  children: ReactNode
}

/** Bloc de contenu sur fond clair, aux coins arrondis, avec un titre facultatif. */
export default function Carte({ titre, action, children }: Props) {
  return (
    <section className="rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5">
      {titre !== undefined &&
        (action === undefined ? (
          <h2 className="mb-3 text-lg font-bold tracking-tight text-encre">{titre}</h2>
        ) : (
          <div className="-mt-2 mb-1 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
            <h2 className="text-lg font-bold tracking-tight text-encre">{titre}</h2>
            {action}
          </div>
        ))}
      {children}
    </section>
  )
}
