import { formaterDate } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { evolutionPrix } from '../biens/biens'
import { libelleAuteur, type TourOffre } from './tours-offre'

type Props = {
  /** Du plus récent au plus ancien. */
  tours: readonly TourOffre[]
  /** Le prix affiché du bien ; `null` s'il n'en a pas. */
  prixAffiche: number | null
  corrigeable: (tour: TourOffre) => boolean
  onCorriger: (tour: TourOffre) => void
}

/**
 * Les tours de négociation d'une offre, du plus récent au plus ancien : qui, quand, combien, et
 * l'écart au prix affiché. Une offre sans réponse n'a qu'un tour, déjà en évidence au-dessus :
 * seuls ses conditions, ses précisions et « Corriger » s'écrivent.
 */
export default function ListeTours({ tours, prixAffiche, corrigeable, onCorriger }: Props) {
  const textes = (tour: TourOffre) => (
    <>
      {tour.conditions !== '' && (
        <p className="text-sm break-words whitespace-pre-wrap text-encre-douce">
          Conditions : {tour.conditions}
        </p>
      )}
      {tour.details !== '' && (
        <p className="text-sm break-words whitespace-pre-wrap text-encre-douce">{tour.details}</p>
      )}
    </>
  )
  const corriger = (tour: TourOffre) =>
    corrigeable(tour) && (
      <button
        type="button"
        aria-label={`Corriger le tour ${tour.rang}`}
        onClick={() => onCorriger(tour)}
        className="inline-flex min-h-11 items-center self-start text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
      >
        Corriger
      </button>
    )
  const premier = tours[0]
  if (premier === undefined) return null
  if (tours.length === 1) {
    return (
      <div className="flex flex-col">
        {textes(premier)}
        {corriger(premier)}
      </div>
    )
  }
  return (
    <ol
      aria-label="Tours de négociation, du plus récent au plus ancien"
      className="mt-1 divide-y divide-bord border-l-2 border-bord pl-3"
    >
      {tours.map((tour) => {
        const ecart = prixAffiche === null ? '' : evolutionPrix(tour.montant, prixAffiche)
        return (
          <li key={tour.id} className="flex flex-col py-2">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-sm text-encre-douce">
                {tour.rang}. {libelleAuteur(tour.auteur)}, {formaterDate(tour.tour_le)}
              </span>
              <span className="ml-auto text-base font-semibold text-encre tabular-nums">
                {formaterPrix(tour.montant)}
              </span>
            </div>
            <div className="flex items-center gap-x-3">
              {corriger(tour)}
              {ecart !== '' && (
                <span className="ml-auto text-sm text-encre-douce tabular-nums">{ecart}</span>
              )}
            </div>
            {textes(tour)}
          </li>
        )
      })}
    </ol>
  )
}
