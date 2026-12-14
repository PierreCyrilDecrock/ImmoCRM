import CadreConnexion from '../components/CadreConnexion'
import EtatChargement from '../components/EtatChargement'

/**
 * Écran d'attente, le temps de savoir si une session existe : la même carte que la connexion
 * (maquette x01), pour que l'écran ne saute pas quand elle s'affiche.
 */
export default function Chargement() {
  return (
    <CadreConnexion>
      <EtatChargement />
    </CadreConnexion>
  )
}
