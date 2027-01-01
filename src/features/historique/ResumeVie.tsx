import FriseVie from '../../components/FriseVie'
import ResumeHistorique from '../../components/ResumeHistorique'
import SuiteChangements from '../../components/SuiteChangements'
import { periodesFrise } from './couleurs-vie'
import { DEBUT_HISTORIQUE } from './lecture'
import type { ChangementDate } from './suites'
import type { Vie } from './vie'

type Props = {
  vie: Vie
  aujourdhui: string
  /** La bande est déjà montrée au-dessus : le détail n'en donne que la liste. */
  sansBande?: boolean
  /** Sous la frise : les mises de côté et les reprises d'un projet d'achat. */
  suite?: readonly ChangementDate[]
}

/** La phrase qui résume une vie (bien ou projet) et, au toucher, chaque période et sa durée. */
export default function ResumeVie({ vie, aujourdhui, sansBande = false, suite = [] }: Props) {
  return (
    <ResumeHistorique phrase={vie.resume}>
      <div className="flex flex-col gap-2 py-2">
        <FriseVie
          periodes={periodesFrise(vie.periodes)}
          aujourdhui={aujourdhui}
          debutHistorique={DEBUT_HISTORIQUE}
          montrer={sansBande ? 'liste' : 'tout'}
        />
        {vie.mention !== null && <p className="text-sm text-encre-douce">{vie.mention}</p>}
        {suite.length > 0 && (
          <div className="border-t border-bord">
            <SuiteChangements lignes={suite} aujourdhui={aujourdhui} />
          </div>
        )}
      </div>
    </ResumeHistorique>
  )
}
