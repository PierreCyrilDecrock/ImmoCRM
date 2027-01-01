import ResumeHistorique from '../../components/ResumeHistorique'
import { formaterJourMois } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { evolutionPrix } from '../biens/biens'
import { libelleAuteur, type TourOffre } from './tours-offre'

type Props = {
  /** « 4 tours en 4 jours : … » (`resumeTours`) ; `null` pour un seul tour. */
  resume: string | null
  /** Du plus récent au plus ancien. */
  tours: readonly TourOffre[]
  /** Le prix affiché du bien ; `null` s'il n'en a pas. */
  prixAffiche: number | null
  corrigeable: (tour: TourOffre) => boolean
  onCorriger: (tour: TourOffre) => void
}

/**
 * Les tours de négociation d'une offre : une phrase, et au toucher chaque tour, du plus récent
 * au plus ancien (étape J.9, maquette J.7). Le dernier tour est déjà en évidence au-dessus :
 * ses conditions, ses précisions et « Corriger » restent visibles sans ouvrir le détail.
 */
export default function ListeTours({ resume, tours, prixAffiche, corrigeable, onCorriger }: Props) {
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
  const dernier = tours[0]
  if (dernier === undefined) return null
  return (
    <div className="flex flex-col">
      {textes(dernier)}
      {corriger(dernier)}
      {resume !== null && (
        <ResumeHistorique phrase={resume}>
          <ol
            aria-label="Tours de négociation, du plus récent au plus ancien"
            className="divide-y divide-bord"
          >
            {tours.map((tour) => {
              const ecart = prixAffiche === null ? '' : evolutionPrix(tour.montant, prixAffiche)
              return (
                <li key={tour.id} className="flex flex-col py-2 text-sm">
                  <div className="flex items-baseline gap-3">
                    <span className="min-w-0 flex-1 text-encre">
                      {tour.rang}. {libelleAuteur(tour.auteur)}, {formaterJourMois(tour.tour_le)}
                    </span>
                    <span className="text-right font-semibold whitespace-nowrap text-encre tabular-nums">
                      {formaterPrix(tour.montant)}
                      {ecart !== '' && (
                        <span className="block font-normal text-encre-douce">{ecart}</span>
                      )}
                    </span>
                  </div>
                  {tour.id !== dernier.id && (
                    <>
                      {textes(tour)}
                      {corriger(tour)}
                    </>
                  )}
                </li>
              )
            })}
          </ol>
          {prixAffiche !== null && (
            <p className="pb-2 text-sm text-encre-douce">
              Écarts comptés depuis le prix affiché, {formaterPrix(prixAffiche)}.
            </p>
          )}
        </ResumeHistorique>
      )}
    </div>
  )
}
