import HistoriqueIllisible from './HistoriqueIllisible'
import ResumeVie from './ResumeVie'
import type { ChangementDate } from './suites'
import type { EtatHistorique } from './use-historique'
import type { VieProjet } from './vie'

type Props = {
  etat: EtatHistorique
  /** `null` : le projet n'a jamais changé d'étape, rien ne s'affiche. */
  vie: VieProjet | null
  aujourdhui: string
  suite?: readonly ChangementDate[]
}

/** Sous la frise des étapes d'un projet, ou dans la carte « Hors du pipeline » : sa vie. */
export default function EtapesVecues({ etat, vie, aujourdhui, suite }: Props) {
  if (etat.phase === 'erreur') return <HistoriqueIllisible reessayer={etat.reessayer} />
  return vie === null ? null : <ResumeVie vie={vie} aujourdhui={aujourdhui} suite={suite} />
}
