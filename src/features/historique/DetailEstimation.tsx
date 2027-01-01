import { formaterDateCourte } from '../../lib/dates'
import { formaterPrix, montantCourt } from '../../lib/nombres'
import { bornesEstimation, texteEstimation, type PointEstimation } from './estimation'
import { DEBUT_HISTORIQUE } from './lecture'

type Props = {
  /** Du plus ancien au plus récent (`pointsEstimation`). */
  points: readonly PointEstimation[]
  /** Le prix de l'offre acceptée, repère en pointillé ; `null` s'il n'y en a pas. */
  offre: number | null
  /** « Avis de valeur remis le 6 février, puis le 10 avril. » */
  avis: string | null
  aujourdhui: string
}

/**
 * L'estimation et le prix espéré, date par date (maquette J.7) : la barre va de l'estimation
 * basse à la haute, le point est le prix espéré, le trait vert l'offre acceptée. Le tableau
 * « Voir les chiffres » donne les mêmes montants en toutes lettres.
 */
export default function DetailEstimation({ points, offre, avis, aujourdhui }: Props) {
  const { min, max } = bornesEstimation(points, offre)
  const place = (montant: number) => `${((montant - min) / (max - min)) * 100}%`
  const date = ({ jour }: PointEstimation) =>
    jour === null
      ? `avant le ${formaterDateCourte(DEBUT_HISTORIQUE, aujourdhui)}`
      : formaterDateCourte(jour, aujourdhui)

  return (
    <div className="flex flex-col gap-3 py-3">
      <div className="flex flex-col gap-1">
        <div
          aria-hidden="true"
          className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-encre-douce"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-5 rounded-full bg-accent/45" />
            Votre estimation
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-encre" />
            Prix espéré
          </span>
          {offre !== null && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 border-l-2 border-dashed border-succes" />
              Offre acceptée
            </span>
          )}
        </div>
        {points.map((point, rang) => {
          const bas = point.basse ?? point.haute
          const haut = point.haute ?? point.basse
          return (
            <div key={rang} className="flex items-center gap-3">
              <span className="w-14 shrink-0 text-sm leading-tight text-encre-douce tabular-nums">
                {date(point)}
              </span>
              <div
                role="img"
                aria-label={[
                  bas === null || haut === null
                    ? 'Pas encore d’estimation'
                    : `Estimation de ${formaterPrix(bas)} à ${formaterPrix(haut)}`,
                  point.espere === null ? null : `prix espéré ${formaterPrix(point.espere)}`,
                ]
                  .filter((morceau) => morceau !== null)
                  .join(', ')}
                className="relative h-9 min-w-0 flex-1"
              >
                <span className="absolute inset-x-0 top-1/2 border-t border-bord" />
                {offre !== null && (
                  <span
                    className="absolute inset-y-0 border-l-2 border-dashed border-succes"
                    style={{ left: place(offre) }}
                  />
                )}
                {bas !== null && haut !== null && (
                  <span
                    className="absolute top-1/2 h-2.5 min-w-1 -translate-y-1/2 rounded-full bg-accent/45"
                    style={{ left: place(bas), width: `${((haut - bas) / (max - min)) * 100}%` }}
                  />
                )}
                {point.espere !== null && (
                  <span
                    className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-encre ring-2 ring-surface"
                    style={{ left: place(point.espere) }}
                  />
                )}
              </div>
            </div>
          )
        })}
        <div
          aria-hidden="true"
          className="ml-17 flex justify-between text-mini text-encre-douce tabular-nums"
        >
          <span>{montantCourt(min)}</span>
          <span>{montantCourt((min + max) / 2)}</span>
          <span>{montantCourt(max)}</span>
        </div>
      </div>

      <details className="rounded-xl bg-surface ring-1 ring-bord">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-encre focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte">
          Voir les chiffres
        </summary>
        <div className="px-3 pb-3">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-bord text-encre-douce">
                <th scope="col" className="py-2 pr-1 font-medium">
                  Date
                </th>
                <th scope="col" className="px-1 py-2 text-right font-medium">
                  Estimation
                </th>
                <th scope="col" className="py-2 pl-1 text-right font-medium">
                  Prix espéré
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {[...points].reverse().map((point, rang) => (
                <tr key={rang} className="text-encre tabular-nums">
                  <td className="py-2 pr-1 font-medium">{date(point)}</td>
                  <td className="px-1 py-2 text-right">{texteEstimation(point)}</td>
                  <td className="py-2 pl-1 text-right">
                    {point.espere === null ? 'pas encore' : montantCourt(point.espere)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {offre !== null && (
        <p className="text-sm text-encre-douce">Offre acceptée à {formaterPrix(offre)}.</p>
      )}
      {avis !== null && <p className="text-sm text-encre-douce">{avis}</p>}
    </div>
  )
}
