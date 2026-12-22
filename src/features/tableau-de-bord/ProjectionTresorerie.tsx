import { useState } from 'react'
import { formaterPrix, montantCourt } from '../../lib/nombres'
import { hautDeLAxe } from './effort'
import type { MoisProjection } from './revenu'

type Props = { mois: readonly MoisProjection[] }

const NOM_MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' })
const NOM_MOIS_LONG = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** « déc. », « janv. » */
function moisCourt(mois: string): string {
  return NOM_MOIS.format(new Date(`${mois}-01T00:00:00Z`))
}

/** « décembre 2026 » */
function moisLong(mois: string): string {
  return NOM_MOIS_LONG.format(new Date(`${mois}-01T00:00:00Z`))
}

/**
 * Les encaissements attendus mois par mois (étape 3.3) : une colonne par mois civil, le signé
 * en bleu plein à la base, le potentiel (mandats pondérés) en bleu adouci au-dessus, séparés
 * d'un filet. Toucher ou survoler une colonne affiche son mois au-dessus du graphique. Le
 * dessin est caché aux lecteurs d'écran : le tableau « Voir les chiffres » dit la même chose.
 */
export default function ProjectionTresorerie({ mois }: Props) {
  const [choisi, setChoisi] = useState(0)
  const haut = hautDeLAxe(Math.max(0, ...mois.map((m) => m.signe + m.potentiel)))
  const courant = mois[choisi] ?? mois[0]
  const hauteur = (n: number) => `${haut === 0 ? 0 : (n / haut) * 100}%`

  return (
    <div className="flex flex-col gap-3">
      <div aria-hidden="true" className="flex flex-col gap-1.5">
        <div className="flex min-h-5 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-encre-douce">
          <p className="min-w-0">
            {courant !== undefined && (
              <>
                <span className="font-semibold text-encre">{moisLong(courant.mois)}</span> :{' '}
                {formaterPrix(courant.signe)} signés
                {courant.potentiel > 0 && `, ${formaterPrix(courant.potentiel)} potentiels`}
              </>
            )}
          </p>
          <p className="flex shrink-0 items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-accent" /> Signé
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-accent/40" /> Potentiel
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex h-28 w-10 shrink-0 flex-col justify-between text-right text-mini text-encre-douce tabular-nums">
            <span className="-translate-y-1/2">{montantCourt(haut)}</span>
            <span className="translate-y-1/2">0</span>
          </div>
          <div className="relative h-28 min-w-0 flex-1">
            <div className="absolute inset-x-0 top-0 border-t border-bord" />
            <div className="absolute inset-x-0 bottom-0 border-t border-bord-fort/60" />
            <div className="absolute inset-0 flex items-end justify-between gap-1">
              {mois.map((m, rang) => (
                <div
                  key={m.mois}
                  onPointerEnter={() => setChoisi(rang)}
                  onClick={() => setChoisi(rang)}
                  className="flex h-full min-w-0 flex-1 cursor-default flex-col items-center justify-end gap-0.5"
                >
                  {m.signe + m.potentiel === 0 ? (
                    <div className="h-0.5 w-full max-w-8 rounded-full bg-encre-douce/40" />
                  ) : (
                    <>
                      {m.potentiel > 0 && (
                        <div
                          className="colonne-pousse w-full max-w-8 rounded-t bg-accent/40"
                          style={{ height: hauteur(m.potentiel) }}
                        />
                      )}
                      {m.signe > 0 && (
                        <div
                          className={`colonne-pousse w-full max-w-8 bg-accent ${m.potentiel > 0 ? '' : 'rounded-t'}`}
                          style={{ height: hauteur(m.signe) }}
                        />
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <div className="w-10 shrink-0" />
          <div className="flex min-w-0 flex-1 justify-between gap-1">
            {mois.map((m, rang) => (
              <span
                key={m.mois}
                onPointerEnter={() => setChoisi(rang)}
                onClick={() => setChoisi(rang)}
                className={`min-w-0 flex-1 text-center text-micro ${rang === choisi ? 'font-semibold text-encre' : 'text-encre-douce'}`}
              >
                {moisCourt(m.mois)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="group rounded-xl bg-creux/60 ring-1 ring-bord">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-encre focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte">
          Voir les chiffres mois par mois
        </summary>
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-bord text-encre-douce">
                <th scope="col" className="py-2 pr-2 font-medium">
                  Mois
                </th>
                <th scope="col" className="px-1 py-2 text-right font-medium">
                  Signé
                </th>
                <th scope="col" className="px-1 py-2 text-right font-medium">
                  Potentiel
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {mois.map((m) => (
                <tr key={m.mois}>
                  <th scope="row" className="py-2 pr-2 font-medium whitespace-nowrap text-encre">
                    {moisLong(m.mois)}
                  </th>
                  <td className="px-1 py-2 text-right text-encre tabular-nums">
                    {formaterPrix(m.signe)}
                  </td>
                  <td className="px-1 py-2 text-right text-encre tabular-nums">
                    {formaterPrix(m.potentiel)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
