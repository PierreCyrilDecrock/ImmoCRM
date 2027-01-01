import type { ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import ResumeHistorique from '../../components/ResumeHistorique'
import SuiteChangements from '../../components/SuiteChangements'
import { formaterDateCourte, formaterJourCourt } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import PastilleRepere from '../mandats/PastilleRepere'
import type { MomentDossier } from './echeancier'
import type { ReportsMoment } from './reports-vente'

type Props = {
  /** L'échéancier du dossier, de part et d'autre d'aujourd'hui (`echeancierDossier`). */
  passe: readonly MomentDossier[]
  aVenir: readonly MomentDossier[]
  aujourdhui: string
  /** La vente est en cours : le trait « Aujourd’hui », les échéances se modifient et s'ajoutent. */
  modifiable: boolean
  /** Le compromis est signé : l'échéancier existe (ou devrait exister). */
  compromisSigne: boolean
  /** La vente a un échéancier généré par la base : ses délais sont des propositions. */
  delaisProposes: boolean
  onOuvrir: (echeanceId: string) => void
  onAjouter: () => void
  /**
   * Sous une échéance dépassée, le geste qui la rattrape (« Appeler l’acquéreur », étape
   * H.13) ; absent, rien.
   */
  actionRetard?: ReactNode
  /** Les dates repoussées, par ligne (`reportsVente`, étape J.9) ; lues après l'affichage. */
  reports?: ReadonlyMap<string, ReportsMoment>
}

const ROND: Record<MomentDossier['etat'], string> = {
  fait: 'bg-succes',
  en_retard: 'bg-surface ring-2 ring-danger ring-inset',
  a_venir: 'bg-surface ring-2 ring-bord-fort ring-inset',
}

/**
 * L'échéancier de la vente (étape G.3, revue n° 3, proposition 3) : la chronologie du dossier
 * et ses échéances réunies en un seul bloc, seul endroit de la fiche où s'écrivent ses dates
 * (règle 4). Les étapes faites (rond vert et date), le trait « Aujourd’hui », puis les
 * échéances à venir avec leur délai en pastille (ambre à 15 jours ou moins, gris au-delà,
 * rouge dépassée). Toucher une échéance l'ouvre ; « Ajouter une condition suspensive » en bas.
 */
export default function EcheancierVente({
  passe,
  aVenir,
  aujourdhui,
  modifiable,
  compromisSigne,
  delaisProposes,
  onOuvrir,
  onAjouter,
  actionRetard,
  reports,
}: Props) {
  const ligne = (moment: MomentDossier) => {
    const date =
      moment.etat === 'fait'
        ? formaterDateCourte(moment.date, aujourdhui)
        : formaterJourCourt(moment.date, aujourdhui)
    const report = reports?.get(moment.cle)
    const contenu = (
      <>
        <span
          aria-hidden="true"
          className={`mt-1.5 size-3 shrink-0 rounded-full ${ROND[moment.etat]}`}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-base break-words text-encre">
            {moment.libelle}
            {moment.etat === 'fait' && <span className="sr-only">, fait</span>}
          </span>
          <span className="block text-sm text-encre-douce">
            {date}
            {report !== undefined && report.retard > 0 && (
              <span className="ml-2 font-semibold whitespace-nowrap text-alerte tabular-nums">
                <span aria-hidden="true">+ {report.retard} j</span>
                <span className="sr-only">
                  , {accorder(report.retard, 'jour')} de retard sur la date prévue au départ
                </span>
              </span>
            )}
          </span>
          {moment.note !== '' && (
            <span className="block text-sm break-words text-encre-douce">{moment.note}</span>
          )}
        </span>
        {moment.delai !== null && (
          <span className="mt-0.5 shrink-0">
            <PastilleRepere repere={moment.delai} />
          </span>
        )}
      </>
    )
    const echeanceId = moment.echeanceId
    return (
      <li key={moment.cle}>
        {modifiable && echeanceId !== null ? (
          <button
            type="button"
            onClick={() => onOuvrir(echeanceId)}
            className="flex min-h-11 w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
          >
            {contenu}
          </button>
        ) : (
          <div className="flex min-h-11 items-start gap-3 px-2 py-1.5">{contenu}</div>
        )}
        {report !== undefined && (
          <div className="relative -mt-2.5 pr-2 pl-8">
            <ResumeHistorique phrase={report.resume}>
              <SuiteChangements lignes={report.suite} aujourdhui={aujourdhui} />
            </ResumeHistorique>
          </div>
        )}
        {moment.etat === 'en_retard' && modifiable && actionRetard !== undefined && (
          <div className="pb-1.5 pl-8">{actionRetard}</div>
        )}
      </li>
    )
  }

  return (
    <Carte titre="Échéancier">
      {compromisSigne && delaisProposes && (
        <p className="-mt-2 mb-2 text-sm text-encre-douce">
          Créé au compromis · une tâche par échéance · alerte 7 jours avant
        </p>
      )}
      <ol className="-mx-2 flex flex-col">
        {passe.map(ligne)}
        {modifiable && (
          <li className="px-2">
            <p className="my-1 flex items-center gap-2 text-xs font-semibold text-accent-texte">
              <span aria-hidden="true" className="h-px flex-1 bg-accent" />
              Aujourd’hui
              <span aria-hidden="true" className="h-px flex-1 bg-accent" />
            </p>
          </li>
        )}
        {aVenir.map(ligne)}
      </ol>
      {modifiable && !compromisSigne && (
        <p className="mt-2 text-sm text-encre-douce">
          L’échéancier se complète à la signature du compromis : rétractation, prêt, acte.
        </p>
      )}
      {modifiable && compromisSigne && (
        <div className="mt-3">
          <Bouton variante="secondaire" icone="ajouter" onClick={onAjouter}>
            Ajouter une condition suspensive
          </Bouton>
        </div>
      )}
      {delaisProposes && (
        <p className="mt-3 text-xs text-encre-douce">
          Délais proposés d’après les usages, à vérifier sur le compromis signé.
        </p>
      )}
    </Carte>
  )
}
