import Carte from '../../components/Carte'
import FriseVie from '../../components/FriseVie'
import { periodesFrise } from '../historique/couleurs-vie'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import { DEBUT_HISTORIQUE } from '../historique/lecture'
import ResumeVie from '../historique/ResumeVie'
import type { EtatHistorique } from '../historique/use-historique'
import { vieBien } from '../historique/vie'

type Props = { historique: EtatHistorique; aujourdhui: string }

/**
 * « Vie du bien » (étape J.8, ligne 6) : ses statuts en bandes, du repérage à la vente, une
 * phrase, et la durée de chacun au toucher. Un bien dont le statut n'a jamais changé n'a pas
 * cette carte.
 */
export default function VieDuBien({ historique, aujourdhui }: Props) {
  if (historique.phase === 'erreur') {
    return <HistoriqueIllisible reessayer={historique.reessayer} />
  }
  const vie = historique.phase === 'pret' ? vieBien(historique.lignes, aujourdhui) : null
  if (vie === null) return null
  return (
    <Carte titre="Vie du bien">
      <FriseVie
        periodes={periodesFrise(vie.periodes)}
        aujourdhui={aujourdhui}
        debutHistorique={DEBUT_HISTORIQUE}
        montrer="bande"
      />
      <div className="mt-2 -mb-2">
        <ResumeVie vie={vie} aujourdhui={aujourdhui} sansBande />
      </div>
    </Carte>
  )
}
