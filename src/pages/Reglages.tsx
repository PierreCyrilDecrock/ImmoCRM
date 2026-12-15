import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import OngletAgenda from '../features/agenda/CarteAgenda'
import OngletApparence from '../features/reglages/OngletApparence'
import OngletAutomatisations from '../features/reglages/OngletAutomatisations'
import OngletDonnees from '../features/reglages/OngletDonnees'
import OngletGeneral from '../features/reglages/OngletGeneral'
import OngletModeles from '../features/reglages/OngletModeles'
import { CHAMP_MENTION_AGENT } from '../features/reglages/reglages'
import {
  adresseOngletReglages,
  ONGLETS_REGLAGES,
  ongletDeReglages,
  type OngletReglages,
} from '../features/reglages/onglets-reglages'

function Contenu({ onglet, versMention }: { onglet: OngletReglages; versMention: boolean }) {
  switch (onglet) {
    case 'general':
      return <OngletGeneral versMention={versMention} />
    case 'automatisations':
      return <OngletAutomatisations />
    case 'modeles':
      return <OngletModeles />
    case 'agenda':
      return <OngletAgenda />
    case 'donnees':
      return <OngletDonnees />
    case 'apparence':
      return <OngletApparence />
  }
}

/**
 * Réglages (étape H.17) : une page à six onglets, l'onglet dans l'adresse (`/reglages`,
 * `/reglages/automatisations`, `/reglages/modeles`, `/reglages/agenda`, `/reglages/donnees`,
 * `/reglages/apparence`). Chaque onglet qui s'enregistre a sa propre barre d'enregistrement et
 * sa propre confirmation de départ : changer d'onglet avec une modification en attente pose la
 * même question que quitter la page.
 */
export default function Reglages() {
  const { onglet: segment } = useParams()
  const [parametres] = useSearchParams()
  const navigate = useNavigate()
  const onglet = ongletDeReglages(segment)
  if (onglet === null) return <Navigate to="/reglages" replace />
  // `/reglages/general` est l'adresse longue de Général.
  if (segment === 'general') return <Navigate to="/reglages" replace />
  const libelle = ONGLETS_REGLAGES.find((option) => option.valeur === onglet)?.libelle ?? ''
  const versMention = parametres.get('champ') === CHAMP_MENTION_AGENT

  return (
    <Page titre="Réglages" titreOnglet={`${libelle} · Réglages`}>
      <Onglets
        libelle="Rubriques des réglages"
        forme="soulignee"
        options={ONGLETS_REGLAGES}
        valeur={onglet}
        onChange={(valeur) => void navigate(adresseOngletReglages(valeur))}
        panneau="reglages"
      />
      <div
        id="reglages"
        role="tabpanel"
        aria-labelledby={`reglages-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        <Contenu onglet={onglet} versMention={versMention} />
      </div>
    </Page>
  )
}
