import BandeauHorsLigne from './components/BandeauHorsLigne'
import EtatEnregistrement from './components/EtatEnregistrement'
import FournisseurNotifications from './components/FournisseurNotifications'
import MiseEnPage from './components/MiseEnPage'
import { useState } from 'react'
import {
  createHashRouter,
  createRoutesFromElements,
  Navigate,
  Route,
  RouterProvider,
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
import { erreurConfigSupabase, supabase } from './lib/supabase'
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
import MonActivite from './pages/MonActivite'
import FichesInactives from './pages/FichesInactives'
import NouveauMotDePasse from './pages/NouveauMotDePasse'
import Pipelines from './pages/Pipelines'
import Plus from './pages/Plus'
import Prospection from './pages/Prospection'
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
 * navigation et ce qu'elle porte (recherche, fiches
 * récentes, « Créer », état des enregistrements, pastilles des alertes et des tâches en
 * retard), la page en
 * cours et la saisie rapide.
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
          recherche: <BarreRecherche disposition="colonne" />,
          suite: <RecentesColonne />,
          pied: (
            <>
              <BoutonCreer />
              <EtatEnregistrement />
            </>
          ),
        }}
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
      <Route path="/pipelines" element={<Pipelines />} />
      <Route path="/pipelines/vendeurs/:id" element={<FicheProjetVendeur />} />
      <Route path="/pipelines/acquereurs/:id" element={<FicheProjetAcquereur />} />
      <Route path="/pipelines/transactions/:id" element={<FicheTransaction />} />
      <Route path="/taches" element={<Taches />} />
      <Route path="/plus" element={<Plus />} />
      <Route path="/plus/journal" element={<Journal />} />
      <Route path="/plus/tableau-de-bord" element={<TableauDeBord />} />
      <Route
        path="/plus/tableau-de-bord/vendeurs-sans-compte-rendu"
        element={<VendeursSansCompteRendu />}
      />
      <Route path="/plus/tableau-de-bord/:cle" element={<DossiersIndicateur />} />
      <Route path="/plus/revue" element={<Revue />} />
      <Route path="/plus/revue/passees" element={<RevuesPassees />} />
      <Route path="/plus/objectifs" element={<Objectifs />} />
      <Route path="/plus/activite" element={<MonActivite />} />
      <Route path="/plus/fiches-inactives" element={<FichesInactives />} />
      <Route path="/plus/finances" element={<Finances />} />
      <Route path="/plus/prospection" element={<Prospection />} />
      <Route path="/plus/prospection/zones" element={<Zones />} />
      <Route path="/plus/prospection/zones/:id" element={<FicheZone />} />
      <Route path="/plus/prospection/campagnes" element={<Campagnes />} />
      <Route path="/plus/prospection/campagnes/:id" element={<FicheCampagne />} />
      <Route path="/plus/prospection/campagnes/:id/terrain" element={<Terrain />} />
      <Route path="/plus/prospection/pige" element={<Pige />} />
      <Route path="/plus/prospection/carte" element={<CarteProspection />} />
      <Route path="/plus/prospection/pige/:id" element={<FicheAnnonce />} />
      {/* Ancienne adresse de la liste des mandats : elle mène à la vue Mandats de Biens. */}
      <Route path="/plus/mandats" element={<Navigate to="/biens?vue=mandats" replace />} />
      <Route path="/plus/mandats/:id" element={<FicheMandat />} />
      <Route path="/plus/mandats/:id/compte-rendu" element={<CompteRenduVendeur />} />
      <Route path="/plus/reglages" element={<Reglages />} />
      <Route path="/plus/reglages/automatisations" element={<Automatisations />} />
      <Route path="/plus/reglages/modeles" element={<ModelesMessages />} />
      <Route path="/plus/apparence" element={<Apparence />} />
      <Route path="/plus/apparence/themes/nouveau" element={<ModifierTheme />} />
      <Route path="/plus/apparence/themes/:id" element={<ModifierTheme />} />
      <Route path="/plus/composants" element={<Composants />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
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
    <div className="flex h-dvh flex-col bg-fond text-encre">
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
