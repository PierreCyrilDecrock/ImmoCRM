import Carte from '../../components/Carte'
import { formaterDate } from '../../lib/dates'
import { chronologieDossier, type EcheanceVente, type MomentDossier } from './echeancier'
import type { Transaction } from './regles-transaction'

type Props = {
  transaction: Transaction
  echeances: readonly EcheanceVente[]
  aujourdhui: string
  /** Ouvre l'échéance d'un moment à venir ou en retard (vente en cours). */
  onOuvrir?: (echeanceId: string) => void
}

const PASTILLE: Record<MomentDossier['etat'], string> = {
  fait: 'bg-succes',
  en_retard: 'bg-danger',
  a_venir: 'bg-surface ring-2 ring-bord-fort ring-inset',
}

const MENTION: Record<MomentDossier['etat'], { texte: string; classes: string }> = {
  fait: { texte: 'Fait', classes: 'text-encre-douce' },
  en_retard: { texte: 'En retard', classes: 'font-semibold text-danger' },
  a_venir: { texte: 'À venir', classes: 'text-encre-douce' },
}

/**
 * Vue chronologique du dossier de vente (étape 2.4) : ce qui est fait, ce qui vient et ce qui
 * est en retard, sur une frise verticale, du plus ancien au plus lointain. Un trait marque
 * aujourd'hui.
 */
export default function ChronologieVente({ transaction, echeances, aujourdhui, onOuvrir }: Props) {
  const moments = chronologieDossier(transaction, echeances, aujourdhui)
  // Le trait « aujourd'hui » se place avant le premier moment à venir.
  const rangAujourdhui = moments.findIndex((moment) => moment.date > aujourdhui)
  return (
    <Carte titre="Chronologie du dossier">
      <ol className="flex flex-col">
        {moments.map((moment, rang) => {
          const mention = MENTION[moment.etat]
          const contenu = (
            <>
              <span
                aria-hidden="true"
                className={`mt-1.5 size-3 shrink-0 rounded-full ${PASTILLE[moment.etat]}`}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-base break-words text-encre">{moment.libelle}</span>
                <span className="block text-sm text-encre-douce">
                  {formaterDate(moment.date)} ·{' '}
                  <span className={mention.classes}>{mention.texte}</span>
                </span>
              </span>
            </>
          )
          const echeanceId = moment.echeanceId
          return (
            <li key={moment.cle} className="flex flex-col">
              {rang === rangAujourdhui && (
                <p className="my-1 flex items-center gap-2 text-xs font-semibold text-accent">
                  <span className="h-px flex-1 bg-accent" />
                  Aujourd’hui
                  <span className="h-px flex-1 bg-accent" />
                </p>
              )}
              {echeanceId !== null && onOuvrir !== undefined && moment.etat !== 'fait' ? (
                <button
                  type="button"
                  onClick={() => onOuvrir(echeanceId)}
                  className="flex min-h-11 items-start gap-3 rounded-lg py-1.5 pr-1 pl-1 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {contenu}
                </button>
              ) : (
                <div className="flex min-h-11 items-start gap-3 py-1.5 pl-1">{contenu}</div>
              )}
            </li>
          )
        })}
      </ol>
    </Carte>
  )
}
