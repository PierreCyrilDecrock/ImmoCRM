import BandeauHorsLigne from './components/BandeauHorsLigne'
import FournisseurNotifications from './components/FournisseurNotifications'
import MiseEnPage from './components/MiseEnPage'
import { useState } from 'react'
import {
  createHashRouter,
  createRoutesFromElements,
  Navigate,
  Route,
  RouterProvider,
  useLocation,
} from 'react-router-dom'
import FournisseurApparence from './features/apparence/FournisseurApparence'
import FournisseurSession from './features/connexion/FournisseurSession'
import { useSession } from './features/connexion/session-contexte'
import BarreRecherche from './features/recherche/BarreRecherche'
import FournisseurRecherche from './features/recherche/FournisseurRecherche'
import BoutonCreer from './features/saisie/BoutonCreer'
import RecentesColonne from './features/saisie/RecentesColonne'
import SaisieRapide from './features/saisie/SaisieRapide'
import { pastilleAlertes } from './features/aujourdhui/alertes'
import { useAlertesEnRetard } from './features/aujourdhui/reports-alertes'
import { pastilleRetards } from './features/taches/retards'
import { useTachesEnRetard } from './features/taches/suivi-retards'
import CompteColonne from './features/reglages/CompteColonne'
import { adresseRedirigee } from './lib/redirections'
import { erreurConfigSupabase, supabase } from './lib/supabase'
import { libelleVersion, VERSION } from './lib/version'
import Apparence from './pages/Apparence'
import Aujourdhui from './pages/Aujourdhui'
import Biens from './pages/Biens'
import Chargement from './pages/Chargement'
import Composants from './pages/Composants'
import ConfigurationManquante from './pages/ConfigurationManquante'
import Connexion from './pages/Connexion'
import Contacts from './pages/Contacts'
import FicheBien from './pages/FicheBien'
import FicheContact from './pages/FicheContact'
import CompteRenduVendeur from './pages/CompteRenduVendeur'
import FicheMandat from './pages/FicheMandat'
import FicheTransaction from './pages/FicheTransaction'
import FicheProjetVendeur from './pages/FicheProjetVendeur'
import FicheProjetAcquereur from './pages/FicheProjetAcquereur'
import Journal from './pages/Journal'
import FusionContacts from './pages/FusionContacts'
import ModifierBien from './pages/ModifierBien'
import ModifierContact from './pages/ModifierContact'
import ModifierTheme from './pages/ModifierTheme'
import MotDePasseOublie from './pages/MotDePasseOublie'
import Objectifs from './pages/Objectifs'
import Finances from './pages/Finances'
import FormationEcheances from './pages/FormationEcheances'
import FichesInactives from './pages/FichesInactives'
import NouveauMotDePasse from './pages/NouveauMotDePasse'
import Projets from './pages/Projets'
import Ventes from './pages/Ventes'
import Zones from './pages/Zones'
import FicheZone from './pages/FicheZone'
import Campagnes from './pages/Campagnes'
import CarteProspection from './pages/CarteProspection'
import FicheCampagne from './pages/FicheCampagne'
import Terrain from './pages/Terrain'
import Pige from './pages/Pige'
import FicheAnnonce from './pages/FicheAnnonce'
import Reglages from './pages/Reglages'
import Automatisations from './pages/Automatisations'
import ModelesMessages from './pages/ModelesMessages'
import DossiersIndicateur from './pages/DossiersIndicateur'
import Revue from './pages/Revue'
import RevuesPassees from './pages/RevuesPassees'
import VendeursSansCompteRendu from './pages/VendeursSansCompteRendu'
import TableauDeBord from './pages/TableauDeBord'
import Taches from './pages/Taches'

/**
 * La coquille une fois connecté : la recherche des contacts (`FournisseurRecherche`), la
 * navigation en cinq familles et ce qu'elle porte (recherche, « Consigner » et « + Créer »,
 * fiches récentes, l'utilisateur et l'état des enregistrements, pastilles des alertes et des
 * tâches en retard), la page en cours et la saisie rapide.
 */
function Coquille() {
  const retards = pastilleRetards(useTachesEnRetard())
  // Seconde pastille (étape 2.10) : les alertes en retard, sur l'entrée Aujourd'hui.
  const alertes = pastilleAlertes(useAlertesEnRetard())
  return (
    // La recherche des contacts : barre de l'accueil, loupe des autres pages (étape F.3).
    <FournisseurRecherche>
      <MiseEnPage
        enTete={<BarreRecherche />}
        colonne={{
          haut: (
            <>
              <BarreRecherche disposition="colonne" />
              <BoutonCreer />
            </>
          ),
          suite: <RecentesColonne />,
          pied: <CompteColonne />,
        }}
        piedMenu={<p className="text-center text-xs text-encre-douce">{libelleVersion(VERSION)}</p>}
        pastilles={{
          ...(alertes === null ? {} : { '/': alertes }),
          ...(retards === null ? {} : { '/taches': retards }),
        }}
        flottant={(rafraichir) => <SaisieRapide rafraichir={rafraichir} />}
      />
    </FournisseurRecherche>
  )
}

/**
 * Les adresses sans session : la connexion, et le mot de passe oublié. Toute autre adresse
 * montre la connexion ; l'adresse demandée est gardée pour après.
 */
const ROUTES_ANONYMES = createRoutesFromElements(
  <>
    <Route path="/mot-de-passe-oublie" element={<MotDePasseOublie />} />
    <Route path="*" element={<Connexion />} />
  </>,
)

/**
 * Toute adresse sans page : une ancienne adresse (favori, agenda, lien copié) mène à sa
 * nouvelle page, avec ses paramètres, sans laisser l'ancienne dans l'historique (`replace`) ;
 * une adresse inconnue mène à Aujourd'hui (étape H.2, `adresseRedirigee`). Une adresse
 * gardée pendant la connexion passe aussi par ici une fois connecté.
 */
function AncienneAdresse() {
  const { pathname, search } = useLocation()
  return <Navigate to={adresseRedirigee(pathname, search) ?? '/'} replace />
}

/** Les adresses de l'application, une fois connecté. */
const ROUTES_CONNECTE = createRoutesFromElements(
  <>
    <Route element={<Coquille />}>
      <Route path="/" element={<Aujourdhui />} />
      <Route path="/contacts" element={<Contacts />} />
      <Route path="/contacts/:id" element={<FicheContact />} />
      <Route path="/contacts/:id/modifier" element={<ModifierContact />} />
      <Route path="/contacts/:id/fusionner/:autreId" element={<FusionContacts />} />
      <Route path="/biens" element={<Biens />} />
      <Route path="/biens/:id" element={<FicheBien />} />
      <Route path="/biens/:id/modifier" element={<ModifierBien />} />
      <Route path="/projets" element={<Projets />} />
      <Route path="/projets/vendeurs/:id" element={<FicheProjetVendeur />} />
      <Route path="/projets/acquereurs/:id" element={<FicheProjetAcquereur />} />
      <Route path="/ventes" element={<Ventes />} />
      <Route path="/ventes/:id" element={<FicheTransaction />} />
      <Route path="/taches" element={<Taches />} />
      <Route path="/carte" element={<CarteProspection />} />
      <Route path="/zones" element={<Zones />} />
      <Route path="/zones/:id" element={<FicheZone />} />
      <Route path="/campagnes" element={<Campagnes />} />
      <Route path="/campagnes/:id" element={<FicheCampagne />} />
      <Route path="/campagnes/:id/terrain" element={<Terrain />} />
      <Route path="/pige" element={<Pige />} />
      <Route path="/pige/:id" element={<FicheAnnonce />} />
      <Route path="/tableau-de-bord" element={<TableauDeBord />} />
      <Route
        path="/tableau-de-bord/vendeurs-sans-compte-rendu"
        element={<VendeursSansCompteRendu />}
      />
      <Route path="/tableau-de-bord/:cle" element={<DossiersIndicateur />} />
      <Route path="/revue" element={<Revue />} />
      <Route path="/revue/passees" element={<RevuesPassees />} />
      <Route path="/objectifs" element={<Objectifs />} />
      <Route path="/journal" element={<Journal />} />
      <Route path="/finances" element={<Finances />} />
      <Route path="/formation" element={<FormationEcheances />} />
      <Route path="/fiches-inactives" element={<FichesInactives />} />
      <Route path="/mandats/:id" element={<FicheMandat />} />
      <Route path="/mandats/:id/compte-rendu" element={<CompteRenduVendeur />} />
      <Route path="/reglages" element={<Reglages />} />
      <Route path="/reglages/agenda" element={<Reglages section="agenda" />} />
      <Route path="/reglages/donnees" element={<Reglages section="donnees" />} />
      <Route path="/reglages/automatisations" element={<Automatisations />} />
      <Route path="/reglages/modeles" element={<ModelesMessages />} />
      <Route path="/reglages/apparence" element={<Apparence />} />
      <Route path="/reglages/apparence/themes/nouveau" element={<ModifierTheme />} />
      <Route path="/reglages/apparence/themes/:id" element={<ModifierTheme />} />
      {/* Hors navigation, trouvée à son adresse (et par la recherche, étape H.3). */}
      <Route path="/composants" element={<Composants />} />
    </Route>
    {/* Anciennes adresses (`/plus/…`, `/pipelines/…`, `/mandats`) et adresses inconnues. */}
    <Route path="*" element={<AncienneAdresse />} />
  </>,
)

/**
 * Routage par ancre (#/...), créé une fois par état de la session : il lit l'adresse au moment
 * où il naît. Un routeur « de données » (`createHashRouter`) plutôt que `HashRouter`, pour
 * qu'une page puisse retenir un départ (`useBlocker`) : quitter Automatisations avec une
 * modification non enregistrée demande confirmation (étape G.5).
 */
function RoutageAnonyme() {
  const [routeur] = useState(() => createHashRouter(ROUTES_ANONYMES))
  return <RouterProvider router={routeur} />
}

function RoutageConnecte() {
  const [routeur] = useState(() => createHashRouter(ROUTES_CONNECTE))
  return <RouterProvider router={routeur} />
}

/**
 * Choisit ce qui s'affiche selon la session. Sans session, seuls les écrans de connexion
 * existent : aucune page de l'application n'est même chargée dans la navigation.
 */
function Pages() {
  const { chargement, session, recuperation } = useSession()

  // Tant que la session n'est pas connue, on n'affiche pas la navigation : Supabase peut
  // encore avoir besoin de lire l'adresse (lien reçu par courriel).
  if (chargement) return <Chargement />

  if (session === null) return <RoutageAnonyme />

  if (recuperation) return <NouveauMotDePasse />

  return <RoutageConnecte />
}

/**
 * Routage par ancre (#/...) : fonctionne sur GitHub Pages sans configuration serveur.
 * L'application occupe tout l'écran : le bandeau « Connexion perdue » en haut si besoin,
 * puis l'écran en cours.
 */
export default function App() {
  return (
    // « relative overflow-hidden » : rien de ce qui est placé en absolu dans l'application ne
    // peut plus dépasser de l'écran et faire défiler le document entier (double défilement,
    // vide sous l'application). Seules les zones prévues défilent : la page, le milieu de la
    // colonne. Les fenêtres et les menus posés sur <body> ne sont pas concernés.
    <div className="relative flex h-dvh flex-col overflow-hidden bg-fond text-encre">
      <BandeauHorsLigne />
      {supabase === null ? (
        <ConfigurationManquante message={erreurConfigSupabase ?? 'Configuration absente.'} />
      ) : (
        <FournisseurSession client={supabase}>
          <FournisseurNotifications>
            <FournisseurApparence>
              <Pages />
            </FournisseurApparence>
          </FournisseurNotifications>
        </FournisseurSession>
      )}
    </div>
  )
}
