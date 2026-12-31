import BandeauHorsLigne from './components/BandeauHorsLigne'
import FournisseurNotifications from './components/FournisseurNotifications'
import MiseEnPage from './components/MiseEnPage'
import { useEffect, useState } from 'react'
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
import ColonneApp from './features/navigation/ColonneApp'
import SaisieRapide from './features/saisie/SaisieRapide'
import { pastilleAlertes } from './features/aujourdhui/alertes'
import { useAlertesEnRetard } from './features/aujourdhui/reports-alertes'
import { prendrePhotosDuJour, suivreOuvertures } from './features/photos-chiffres/ouvertures'
import { pastilleRetards } from './features/taches/retards'
import { useTachesEnRetard } from './features/taches/suivi-retards'
import { adresseRedirigee } from './lib/redirections'
import { erreurConfigSupabase, supabase } from './lib/supabase'
import { libelleVersion, VERSION } from './lib/version'
import { aLaDemande, PAGES, prechargerPages } from './pages-a-la-demande'
import PageIndisponible from './pages/PageIndisponible'
import Aujourdhui from './pages/Aujourdhui'
import Chargement from './pages/Chargement'
import ConfigurationManquante from './pages/ConfigurationManquante'
import Connexion from './pages/Connexion'
import MotDePasseOublie from './pages/MotDePasseOublie'
import NouveauMotDePasse from './pages/NouveauMotDePasse'

/**
 * La coquille une fois connecté : la recherche des contacts (`FournisseurRecherche`), la
 * navigation en cinq familles et ce qu'elle porte (recherche, « Consigner » et « + Créer »,
 * fiches récentes, l'utilisateur et l'état des enregistrements, pastilles des alertes et des
 * tâches en retard), la page en cours et la saisie rapide.
 */
function Coquille() {
  // Une fois l'écran ouvert, les autres pages se chargent en coulisse : elles restent
  // disponibles si le réseau faiblit (mode terrain) ou si une nouvelle version est publiée.
  useEffect(() => prechargerPages(), [])
  // Les photos régulières des chiffres (étape J.6) : en coulisse, une fois l'écran ouvert.
  useEffect(() => suivreOuvertures(prendrePhotosDuJour), [])
  const retards = pastilleRetards(useTachesEnRetard())
  // Seconde pastille (étape 2.10) : les alertes en retard, sur l'entrée Aujourd'hui.
  const alertes = pastilleAlertes(useAlertesEnRetard())
  const pastilles = {
    ...(alertes === null ? {} : { '/': alertes }),
    ...(retards === null ? {} : { '/taches': retards }),
  }
  return (
    // La recherche des contacts : barre de l'accueil, loupe des autres pages (étape F.3).
    <FournisseurRecherche>
      <MiseEnPage
        enTete={<BarreRecherche />}
        colonne={<ColonneApp pastilles={pastilles} />}
        piedMenu={<p className="text-center text-xs text-encre-douce">{libelleVersion(VERSION)}</p>}
        pastilles={pastilles}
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
    <Route element={<Coquille />} HydrateFallback={Chargement}>
      <Route errorElement={<PageIndisponible />}>
        <Route path="/" element={<Aujourdhui />} />
        <Route path="/contacts" lazy={aLaDemande(PAGES.Contacts)} />
        <Route path="/contacts/:id" lazy={aLaDemande(PAGES.FicheContact)} />
        <Route path="/contacts/:id/modifier" lazy={aLaDemande(PAGES.ModifierContact)} />
        <Route path="/contacts/:id/fusionner/:autreId" lazy={aLaDemande(PAGES.FusionContacts)} />
        <Route path="/biens" lazy={aLaDemande(PAGES.Biens)} />
        <Route path="/biens/:id" lazy={aLaDemande(PAGES.FicheBien)} />
        <Route path="/biens/:id/modifier" lazy={aLaDemande(PAGES.ModifierBien)} />
        <Route path="/projets" lazy={aLaDemande(PAGES.Projets)} />
        <Route path="/projets/vendeurs/:id" lazy={aLaDemande(PAGES.FicheProjetVendeur)} />
        <Route path="/projets/acquereurs/:id" lazy={aLaDemande(PAGES.FicheProjetAcquereur)} />
        <Route path="/ventes" lazy={aLaDemande(PAGES.Ventes)} />
        <Route path="/ventes/:id" lazy={aLaDemande(PAGES.FicheTransaction)} />
        <Route path="/taches" lazy={aLaDemande(PAGES.Taches)} />
        <Route path="/carte" lazy={aLaDemande(PAGES.CarteProspection)} />
        <Route path="/zones" lazy={aLaDemande(PAGES.Zones)} />
        <Route path="/zones/reprise" element={<Navigate to="/zones" replace />} />
        <Route path="/zones/:id" lazy={aLaDemande(PAGES.FicheZone)} />
        <Route path="/campagnes" lazy={aLaDemande(PAGES.Campagnes)} />
        <Route path="/campagnes/:id" lazy={aLaDemande(PAGES.FicheCampagne)} />
        <Route path="/campagnes/:id/terrain" lazy={aLaDemande(PAGES.Terrain)} />
        <Route path="/pige" lazy={aLaDemande(PAGES.Pige)} />
        <Route path="/pige/:id" lazy={aLaDemande(PAGES.FicheAnnonce)} />
        <Route path="/tableau-de-bord" lazy={aLaDemande(PAGES.TableauDeBord)} />
        <Route
          path="/tableau-de-bord/vendeurs-sans-compte-rendu"
          lazy={aLaDemande(PAGES.VendeursSansCompteRendu)}
        />
        <Route path="/tableau-de-bord/:cle" lazy={aLaDemande(PAGES.DossiersIndicateur)} />
        <Route path="/revue" lazy={aLaDemande(PAGES.Revue)} />
        <Route path="/revue/passees" lazy={aLaDemande(PAGES.RevuesPassees)} />
        <Route path="/objectifs" lazy={aLaDemande(PAGES.Objectifs)} />
        <Route path="/journal" lazy={aLaDemande(PAGES.Journal)} />
        <Route path="/finances" lazy={aLaDemande(PAGES.Finances)} />
        <Route path="/formation" lazy={aLaDemande(PAGES.FormationEcheances)} />
        <Route path="/fiches-inactives" lazy={aLaDemande(PAGES.FichesInactives)} />
        <Route path="/mandats/:id" lazy={aLaDemande(PAGES.FicheMandat)} />
        <Route path="/mandats/:id/compte-rendu" lazy={aLaDemande(PAGES.CompteRenduVendeur)} />
        <Route path="/reglages" lazy={aLaDemande(PAGES.Reglages)} />
        <Route path="/reglages/:onglet" lazy={aLaDemande(PAGES.Reglages)} />
        <Route path="/reglages/apparence/themes/nouveau" lazy={aLaDemande(PAGES.ModifierTheme)} />
        <Route path="/reglages/apparence/themes/:id" lazy={aLaDemande(PAGES.ModifierTheme)} />
        {/* Hors navigation, trouvée à son adresse (et par la recherche, étape H.3). */}
        <Route path="/composants" lazy={aLaDemande(PAGES.Composants)} />
      </Route>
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
