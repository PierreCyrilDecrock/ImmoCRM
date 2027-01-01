import ListeCascade from '../../components/ListeCascade'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import ActionsLigneTache from './ActionsLigneTache'
import type { Vue } from './echeances'
import { useGestesTache } from './gestes-tache'
import { jourDeLaVue } from './ligne-tache'
import LigneTache from './LigneTache'
import type { TacheAffichee } from './taches'
import { useReportsTaches } from './use-reports-taches'

type Props = {
  taches: readonly TacheAffichee[]
  aujourdhui: string
  /** Lien à ne pas répéter sur chaque ligne, et à ne pas changer (fiche Contact ou Bien). */
  masquer?: 'contact' | 'bien'
  /**
   * L'onglet affiché (page Tâches) : son jour ne se répète pas sur chaque ligne ; dans « À
   * faire », un retard se dit en durée (« Depuis 6 j »).
   */
  vue?: Vue
  /** Le jour que dit déjà le titre au-dessus de la liste (vue Semaine au téléphone). */
  jour?: string
  /**
   * Les gestes de chaque ligne à côté de « Reporter », sur tablette et ordinateur (Tâches et
   * agenda, étape H.6) : écrire, compte rendu, agenda.
   */
  actionsVisibles?: boolean
  /** Appelé après chaque geste : la liste doit se relire. */
  onChangement: () => void
}

/**
 * Liste de tâches avec leurs gestes : cocher, reporter, ouvrir pour modifier, rouvrir.
 * Sert à la page Tâches et aux rubriques Tâches des fiches. Cocher une tâche liée à un
 * contact ouvre la boucle de relance (résultat, compte rendu, prochaine action) ; une tâche
 * sans contact est faite en un geste. Chaque ligne se reporte en un geste (le bouton
 * « Reporter » montre les dates) et se glisse au doigt.
 */
export default function ListeTaches({
  taches,
  aujourdhui,
  masquer,
  vue,
  jour,
  actionsVisibles = false,
  onChangement,
}: Props) {
  const gestes = useGestesTache({ aujourdhui, verrouiller: masquer, onChangement })
  const { reports, reessayer } = useReportsTaches(taches)
  const jourMasque = jour ?? jourDeLaVue(vue, aujourdhui)

  return (
    <>
      <ListeCascade nom={`taches ${vue ?? ''} ${jour ?? ''}`} className="divide-y divide-bord">
        {taches.map((affichee) => (
          <LigneTache
            key={affichee.id}
            affichee={affichee}
            aujourdhui={aujourdhui}
            masquer={masquer}
            jourMasque={jourMasque}
            retardEnDuree={vue === 'a_faire'}
            occupee={gestes.occupee === affichee.id}
            onCocher={() => gestes.cocher(affichee)}
            onReporter={() => gestes.reporter(affichee)}
            onOuvrir={() => gestes.ouvrir(affichee)}
            onRouvrir={() => gestes.rouvrir(affichee)}
            onReporterA={(echeance) => gestes.reporterA(affichee, echeance)}
            reports={reports.get(affichee.id)}
            actions={
              actionsVisibles ? (
                <ActionsLigneTache
                  affichee={affichee}
                  occupee={gestes.occupee === affichee.id}
                  onEcrire={() => gestes.ecrire(affichee)}
                  onOuvrir={() => gestes.ouvrir(affichee)}
                />
              ) : undefined
            }
          />
        ))}
      </ListeCascade>
      {reessayer !== null && (
        <div className="px-4 md:px-5">
          <HistoriqueIllisible reessayer={reessayer} />
        </div>
      )}
      {gestes.fenetres}
    </>
  )
}
