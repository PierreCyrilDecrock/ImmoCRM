import { formaterDate, formaterDateCourte } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'

type Props = {
  etat: { phase: 'chargement' } | { phase: 'erreur'; reessayer: () => void } | { phase: 'pret' }
  /** Les dates proposées ; la dernière est aujourd'hui. */
  dates: readonly string[]
  /** La date montrée ; `null` : aujourd'hui. */
  jour: string | null
  onJour: (jour: string | null) => void
  nombreBiens: number
  /** Dit quels contours ont changé depuis cette date ; `null` : aucun. */
  contours: string | null
}

/**
 * Le choix de la date, sous la carte (étape J.11, maquette K1) : hors de la carte, le doigt qui
 * glisse sur le curseur ne la déplace pas. À une date passée, il devient le bandeau qui le dit.
 * Le curseur reste tout en bas : il ne bouge pas quand le texte au-dessus change.
 *
 * `data-lecture-seule` : tant qu'il est là, on ne crée rien (`src/components/lecture-seule.ts`).
 */
export default function BandeauDate({ etat, dates, jour, onJour, nombreBiens, contours }: Props) {
  const dernier = dates.length - 1
  const rang = jour === null ? dernier : dates.indexOf(jour)
  const passe = jour !== null
  return (
    <section
      aria-label="Date de la carte"
      data-masque-plus
      data-lecture-seule={passe ? '' : undefined}
      className={`flex flex-col gap-1 border-t px-4 pt-2.5 pb-2 ${
        passe ? 'border-accent-texte/20 bg-accent-doux' : 'border-bord bg-surface'
      }`}
    >
      <p
        aria-live="polite"
        className={`font-semibold ${passe ? 'text-accent-fort' : 'flex min-h-11 items-center text-encre'}`}
      >
        {passe ? `Le secteur au ${formaterDate(jour)}` : 'Le secteur aujourd’hui'}
      </p>
      {passe && (
        <div className="-my-2 flex items-center justify-between gap-x-3 text-sm text-accent-fort">
          <span>{accorder(nombreBiens, 'bien')} · consultation</span>
          <button
            type="button"
            onClick={() => onJour(null)}
            className="inline-flex min-h-11 items-center font-semibold whitespace-nowrap underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-accent-texte"
          >
            Revenir à aujourd’hui
          </button>
        </div>
      )}
      {passe && contours !== null && <p className="text-sm text-accent-fort">{contours}</p>}
      {etat.phase === 'erreur' ? (
        <HistoriqueIllisible reessayer={etat.reessayer} />
      ) : (
        <>
          <input
            type="range"
            min={0}
            max={dernier}
            step={1}
            value={rang === -1 ? dernier : rang}
            disabled={etat.phase === 'chargement'}
            onChange={(evenement) => {
              const choisi = Number(evenement.target.value)
              onJour(choisi >= dernier ? null : (dates[choisi] ?? null))
            }}
            aria-label="Date de la carte"
            aria-valuetext={passe ? formaterDate(jour) : 'Aujourd’hui'}
            className="h-11 w-full touch-none rounded-lg accent-accent focus-visible:outline-2 focus-visible:outline-accent-texte disabled:opacity-50"
          />
          <div
            className={`flex justify-between text-xs ${passe ? 'text-accent-fort' : 'text-encre-douce'}`}
          >
            <span>{formaterDateCourte(dates[0] ?? '')}</span>
            <span>{etat.phase === 'chargement' ? 'Lecture de l’historique…' : 'Aujourd’hui'}</span>
          </div>
        </>
      )}
    </section>
  )
}
