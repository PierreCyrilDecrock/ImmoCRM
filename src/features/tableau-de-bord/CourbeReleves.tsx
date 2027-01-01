import type { ReactNode } from 'react'
import { hautDeLAxe } from './effort'
import { morceaux, type Serie } from './courbes-hygiene'

type Props = {
  titre: ReactNode
  serie: Serie
  /** La semaine lue, commune aux courbes voisines. */
  choisie: number
  onChoisir: (rang: number) => void
}

/**
 * Une petite courbe de relevés (étape J.10). Une semaine sans relevé coupe la ligne ; un relevé
 * seul entre deux trous est un point. Le dessin est caché aux lecteurs d'écran : le tableau des
 * trois courbes dit la même chose.
 */
export default function CourbeReleves({ titre, serie, choisie, onChoisir }: Props) {
  const haut = hautDeLAxe(Math.max(0, ...serie.map((valeur) => valeur ?? 0)))
  // Chaque semaine occupe une tranche de même largeur : le point est en son milieu.
  const x = (rang: number) => ((rang + 0.5) / serie.length) * 100
  const y = (valeur: number) => 100 - (valeur / haut) * 100
  const valeur = serie[choisie] ?? null
  const bouts = morceaux(serie)

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="text-sm">{titre}</h4>
        <span
          aria-hidden="true"
          className="font-titre text-xl font-extrabold text-encre tabular-nums"
        >
          {valeur ?? '–'}
        </span>
      </div>
      <div aria-hidden="true" className="flex gap-2">
        <div className="flex h-20 w-6 shrink-0 flex-col justify-between text-right text-mini text-encre-douce tabular-nums">
          <span className="-translate-y-1/2">{haut}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="relative h-20 min-w-0 flex-1 border-t border-b border-bord border-b-bord-fort/60">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible text-accent"
          >
            {bouts
              .filter((rangs) => rangs.length > 1)
              .map((rangs) => (
                <polyline
                  key={rangs[0]}
                  points={rangs.map((rang) => `${x(rang)},${y(serie[rang] ?? 0)}`).join(' ')}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          </svg>
          {bouts
            .filter((rangs) => rangs.length === 1)
            .flat()
            .map((rang) => (
              <span
                key={rang}
                className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
                style={{ left: `${x(rang)}%`, top: `${y(serie[rang] ?? 0)}%` }}
              />
            ))}
          {valeur !== null && (
            <span
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-surface"
              style={{ left: `${x(choisie)}%`, top: `${y(valeur)}%` }}
            />
          )}
          <div className="absolute inset-0 flex">
            {serie.map((_, rang) => (
              <div
                key={rang}
                onPointerEnter={() => onChoisir(rang)}
                onClick={() => onChoisir(rang)}
                className="h-full min-w-0 flex-1"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
