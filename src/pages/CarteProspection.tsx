import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import FenetreModale from '../components/FenetreModale'
import Icone from '../components/Icone'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import { TYPES_BIEN } from '../features/biens/biens'
import {
  ANCIENNETES_ECHANGE,
  CATEGORIES_CARTE,
  compterParCategorie,
  FILTRES_CARTE_VIDES,
  filtrerPoints,
  lireCarte,
  nombreFiltres,
  resumePlacement,
  toucherCategorie,
  zonesContenues,
  type CategorieCarte,
  type DonneesCarte,
  type FiltresCarte,
} from '../features/carte/carte'
import BarreTrace from '../features/carte/BarreTrace'
import {
  chargerIndex,
  choixEffectif,
  choixGarde,
  garderChoix,
  useCoucheDecoupage,
} from '../features/carte/chargement-decoupages'
import {
  compterBiensParUnite,
  type ChoixDecoupage,
  type IndexTerritoire,
} from '../features/carte/decoupages'
import FiltresSecteur from '../features/carte/FiltresSecteur'
import SelecteurDecoupage from '../features/carte/SelecteurDecoupage'
import MessagePlacement from '../features/carte/MessagePlacement'
import PanneauTrace from '../features/carte/PanneauTrace'
import { libellePlacer, usePlacementBiens } from '../features/carte/placement-biens'
import ResumePoint from '../features/carte/ResumePoint'
import { useTracerZone } from '../features/carte/tracer-zone'
import { lireCampagnes, type Campagne } from '../features/campagnes/campagnes'
import { pointDansContour, zonesDessinees } from '../features/zones/contour'
import { planDeReprise } from '../features/zones/reprise'
import { demandeNouveauTrace, demandeRetourCampagne } from '../features/zones/trace'
import {
  construireArbre,
  lireZones,
  nomAvecType,
  type NoeudZone,
  type Zone,
} from '../features/zones/zones'
import { dateDuJour } from '../lib/dates'
import { useSurvolPossible, useTailleEcran } from '../lib/ecran'
import { exigerSupabase } from '../lib/supabase'

// Leaflet (environ 150 Ko) n'est chargé qu'à l'ouverture de la carte.
const CarteSecteur = lazy(() => import('../features/carte/CarteSecteur'))

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; donnees: DonneesCarte; zones: Zone[] }

type MaPosition = { latitude: number; longitude: number; precision: number; tour: number }

/** Les filtres gardés pendant la session, pour retrouver la carte telle qu'on l'a laissée. */
const CLE_FILTRES = 'immocrm.carte-secteur.filtres'

function filtresGardes(): FiltresCarte {
  try {
    const brut = window.sessionStorage.getItem(CLE_FILTRES)
    if (brut === null) return FILTRES_CARTE_VIDES
    const lu = JSON.parse(brut) as Partial<FiltresCarte>
    const categories = CATEGORIES_CARTE.map((c) => c.valeur)
    const types = TYPES_BIEN.map((t) => t.valeur as string)
    return {
      categories: Array.isArray(lu.categories)
        ? lu.categories.filter((c): c is CategorieCarte => categories.includes(c))
        : [],
      types: Array.isArray(lu.types) ? lu.types.filter((t) => types.includes(t)) : [],
      zoneId: typeof lu.zoneId === 'string' ? lu.zoneId : null,
      anciennete: ANCIENNETES_ECHANGE.find((a) => a.valeur === lu.anciennete)?.valeur ?? 'toutes',
    }
  } catch {
    return FILTRES_CARTE_VIDES
  }
}

function garderFiltres(filtres: FiltresCarte) {
  try {
    window.sessionStorage.setItem(CLE_FILTRES, JSON.stringify(filtres))
  } catch {
    // Stockage refusé : les filtres seront oubliés au départ de la page, sans gêne.
  }
}

/** Les zones en liste, dans l'ordre de l'arbre, décalées selon leur profondeur. */
function optionsZones(zones: readonly Zone[]): { valeur: string; libelle: string }[] {
  const options: { valeur: string; libelle: string }[] = []
  const parcourir = (noeuds: readonly NoeudZone[], profondeur: number) => {
    for (const noeud of noeuds) {
      const commune =
        noeud.zone.type === 'rue' && noeud.zone.commune !== '' ? ` (${noeud.zone.commune})` : ''
      options.push({
        valeur: noeud.zone.id,
        libelle: `${'   '.repeat(profondeur)}${nomAvecType(noeud.zone)}${commune}`,
      })
      parcourir(noeud.enfants, profondeur + 1)
    }
  }
  parcourir(construireArbre(zones, new Map()), 0)
  return options
}

/** Place gardée sous la carte : la barre de navigation sur téléphone, une marge ailleurs. */
const MARGE_BAS_TELEPHONE = 88
const MARGE_BAS = 24
/** Sur ordinateur, la marge du bas de la page (40 px). */
const MARGE_BAS_ORDINATEUR = 40
const HAUTEUR_MIN = 320

/**
 * La carte occupe la hauteur qui reste à l'écran sous l'en-tête, les bandeaux et les filtres,
 * recalculée quand la fenêtre change ou que les filtres s'ouvrent.
 */
function useHauteurRestante(
  cadre: React.RefObject<HTMLDivElement | null>,
  ecran: 'telephone' | 'tablette' | 'ordinateur',
  declencheurs: readonly unknown[],
): number {
  const [hauteur, setHauteur] = useState(480)
  useLayoutEffect(() => {
    const element = cadre.current
    if (element === null) return
    const mesurer = () => {
      // Position dans la page, défilement compris : la carte se mesure depuis le haut.
      const zone = element.closest('main')
      const haut = element.getBoundingClientRect().top + (zone?.scrollTop ?? 0)
      const marge =
        ecran === 'telephone'
          ? MARGE_BAS_TELEPHONE
          : ecran === 'ordinateur'
            ? MARGE_BAS_ORDINATEUR
            : MARGE_BAS
      const reste = window.innerHeight - haut - marge
      setHauteur(Math.max(HAUTEUR_MIN, Math.round(reste)))
    }
    mesurer()
    window.addEventListener('resize', mesurer)
    return () => window.removeEventListener('resize', mesurer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cadre, ecran, ...declencheurs])
  return hauteur
}

/** Message clair quand la position de l'appareil n'a pas pu être lue. */
function messagePosition(erreur: GeolocationPositionError): string {
  if (erreur.code === erreur.PERMISSION_DENIED) {
    return 'La position est refusée : autorisez-la pour ce site dans les réglages du navigateur.'
  }
  if (erreur.code === erreur.TIMEOUT) return "La position n'a pas été trouvée à temps. Réessayez."
  return "La position de l'appareil n'est pas disponible."
}

/**
 * Carte du secteur (Prospection, étape 3.7 ; mise en page de l'étape H.14, maquette r01) :
 * chaque bien connu, coloré selon sa situation (jamais contacté, déjà contacté, en veille, en
 * estimation, en mandat, vendu, retiré). En tête, « 64 biens placés · 3 sans position »,
 * « Placer les 3 biens » et « Autour de moi ». Sur ordinateur, les filtres à gauche (situation
 * à toucher pour l'isoler, type, zone, dernier échange) et la carte sur le reste de la hauteur,
 * sans second défilement ; au téléphone et à la tablette, la carte sur toute la largeur, les
 * filtres dans une feuille, la légende sur la carte et « Autour de moi » en bouton flottant.
 * Toucher un point ouvre son résumé (Ouvrir la fiche, Itinéraire).
 */
export default function CarteProspection() {
  const { notifier } = useNotifications()
  const [parametres, setParametres] = useSearchParams()
  const navigate = useNavigate()
  const { state: etatNavigation } = useLocation()
  const tactile = !useSurvolPossible()
  const ecran = useTailleEcran()
  const ordinateur = ecran === 'ordinateur'
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [tour, setTour] = useState(0)
  const [filtres, setFiltres] = useState<FiltresCarte>(filtresGardes)
  const [feuilleFiltres, setFeuilleFiltres] = useState(false)
  const [legendeOuverte, setLegendeOuverte] = useState(!tactile)
  const [touches, setTouches] = useState<string[]>([])
  const [choisi, setChoisi] = useState<string | null>(null)
  const [maPosition, setMaPosition] = useState<MaPosition | null>(null)
  const [recherchePosition, setRecherchePosition] = useState(false)
  const [feuilleTrace, setFeuilleTrace] = useState(false)
  const cadreCarte = useRef<HTMLDivElement>(null)
  // La couche des découpages (étape I.6) : le choix est gardé sur l'appareil ; au premier
  // lancement, les quartiers, ou les communes faute de quartiers.
  const [indexTerritoire, setIndexTerritoire] = useState<IndexTerritoire | null | undefined>(
    undefined,
  )
  const [choixDecoupage, setChoixDecoupage] = useState<ChoixDecoupage | null>(choixGarde)
  const placement = usePlacementBiens(() => setTour((t) => t + 1))

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireCarte(client), lireZones(client)]).then(([carte, zones]) => {
      if (!actif) return
      if (!carte.ok) setLecture({ phase: 'erreur', message: carte.erreur.message })
      else
        setLecture({
          phase: 'pret',
          donnees: carte.donnees,
          zones: zones.ok ? zones.donnees : [],
        })
    })
    return () => {
      actif = false
    }
  }, [tour])

  useEffect(() => {
    let actif = true
    void chargerIndex().then((lu) => {
      if (actif) setIndexTerritoire(lu)
    })
    return () => {
      actif = false
    }
  }, [])
  const couchesDisponibles = useMemo(
    () => indexTerritoire?.couches ?? (['communes', 'iris'] as const),
    [indexTerritoire],
  )
  const decoupage = choixEffectif(choixDecoupage, couchesDisponibles)
  const coucheDecoupage = useCoucheDecoupage(decoupage)
  const choisirDecoupage = useCallback((choix: ChoixDecoupage) => {
    setChoixDecoupage(choix)
    garderChoix(choix)
  }, [])

  const changerFiltres = useCallback((nouveaux: FiltresCarte) => {
    setFiltres(nouveaux)
    garderFiltres(nouveaux)
    setTouches([])
    setChoisi(null)
  }, [])

  const zones = useMemo(() => (lecture.phase === 'pret' ? lecture.zones : []), [lecture])
  const listeZones = useMemo(() => optionsZones(zones), [zones])
  // Une zone gardée qui n'existe plus est oubliée.
  const zoneConnue = filtres.zoneId !== null && zones.some((z) => z.id === filtres.zoneId)
  const zoneId = zoneConnue ? filtres.zoneId : null
  const filtresEffectifs = useMemo(() => ({ ...filtres, zoneId }), [filtres, zoneId])

  const tous = useMemo(() => (lecture.phase === 'pret' ? lecture.donnees.points : []), [lecture])
  const optionsCouche = useMemo(() => {
    if (decoupage === 'aucune' || coucheDecoupage.etat.phase !== 'pret') return null
    return {
      couche: decoupage,
      unites: coucheDecoupage.etat.unites,
      biens: compterBiensParUnite(coucheDecoupage.etat.unites, tous),
    }
  }, [decoupage, coucheDecoupage.etat, tous])
  const selecteurDecoupage = (
    <SelecteurDecoupage
      valeur={decoupage}
      couches={couchesDisponibles}
      etat={coucheDecoupage.etat}
      onChange={choisirDecoupage}
      onReessayer={coucheDecoupage.reessayer}
    />
  )
  // Une zone dessinée ne filtre pas les points : sa surface est surlignée et les biens hors
  // de son contour sont estompés. Un secteur ou un quartier garde l'ancien filtre.
  const zoneFiltre = useMemo(
    () => (zoneId === null ? null : (zones.find((z) => z.id === zoneId) ?? null)),
    [zones, zoneId],
  )
  const contourFiltre = useMemo(
    () =>
      zoneFiltre !== null && zoneFiltre.type === 'zone' && !zoneFiltre.contour_a_valider
        ? zoneFiltre.contour
        : null,
    [zoneFiltre],
  )
  const zonesRetenues = useMemo(
    () => (zoneId === null || zoneFiltre?.type === 'zone' ? null : zonesContenues(zones, zoneId)),
    [zones, zoneId, zoneFiltre],
  )
  // Les nombres de la situation suivent tous les filtres sauf celui des situations.
  const horsCouleurs = useMemo(
    () =>
      filtrerPoints(
        tous,
        { ...FILTRES_CARTE_VIDES, types: filtres.types, zoneId, anciennete: filtres.anciennete },
        { aujourdhui: dateDuJour(), zonesRetenues },
      ),
    [tous, filtres.types, filtres.anciennete, zoneId, zonesRetenues],
  )
  const affiches = useMemo(() => {
    if (filtres.categories.length === 0) return horsCouleurs
    const retenues = new Set(filtres.categories)
    return horsCouleurs.filter((p) => retenues.has(p.categorie))
  }, [horsCouleurs, filtres.categories])
  const estompes = useMemo(() => {
    if (contourFiltre === null) return new Set<string>()
    return new Set(
      horsCouleurs
        .filter((p) => p.approximative || !pointDansContour(p.latitude, p.longitude, contourFiltre))
        .map((p) => p.id),
    )
  }, [horsCouleurs, contourFiltre])
  // Les nombres de la légende suivent la zone dessinée choisie : seuls les biens dedans comptent.
  const comptes = useMemo(
    () =>
      compterParCategorie(
        estompes.size === 0 ? horsCouleurs : horsCouleurs.filter((p) => !estompes.has(p.id)),
      ),
    [horsCouleurs, estompes],
  )
  const pointsTouches = useMemo(() => {
    const ids = new Set(touches)
    return tous.filter((p) => ids.has(p.id))
  }, [tous, touches])

  const choisir = useCallback((ids: string[]) => {
    setTouches(ids)
    setChoisi(ids.length === 1 ? (ids[0] ?? null) : null)
  }, [])

  // /carte?couche=iris&zone=<id> (« Voir la zone sur les IRIS », fiche d'une zone, étape I.6) :
  // la couche des IRIS s'affiche et la carte se filtre sur la zone, une seule fois.
  const demandeZoneIris = parametres.get('zone')
  const demandeCouche = parametres.get('couche')
  const demandeIrisFaite = useRef(false)
  useEffect(() => {
    if (demandeCouche !== 'iris' || demandeZoneIris === null) {
      demandeIrisFaite.current = false
      return
    }
    if (lecture.phase !== 'pret' || demandeIrisFaite.current) return
    demandeIrisFaite.current = true
    garderChoix('iris')
    const zoneConnue = lecture.zones.some((z) => z.id === demandeZoneIris)
    // Le changement d'état vient d'une adresse (système extérieur) : il est posé hors de l'effet.
    queueMicrotask(() => {
      setChoixDecoupage('iris')
      if (zoneConnue) changerFiltres({ ...FILTRES_CARTE_VIDES, zoneId: demandeZoneIris })
    })
    setParametres(
      (avant) => {
        const suite = new URLSearchParams(avant)
        suite.delete('couche')
        suite.delete('zone')
        return suite
      },
      { replace: true },
    )
  }, [demandeCouche, demandeZoneIris, lecture, changerFiltres, setParametres])

  // Le tracé d'une zone (étape I.2) : à la fin, la carte et les zones sont relues.
  const retirerParametre = useCallback(() => {
    setParametres(
      (avant) => {
        const suite = new URLSearchParams(avant)
        suite.delete('tracer')
        suite.delete('reprendre')
        return suite
      },
      { replace: true },
    )
  }, [setParametres])
  const repriseDemandee = useRef(false)
  // Tracé ouvert depuis la fenêtre « Nouvelle campagne » (étape I.5) : enregistré ou abandonné, on
  // y revient, avec la zone enregistrée déjà choisie.
  const retourCampagne = useRef(false)
  const zoneEnregistree = useRef<string | null>(null)
  const tracer = useTracerZone({
    points: tous,
    zones,
    onEnregistree: (zone) => {
      zoneEnregistree.current = zone.id
      setTour((t) => t + 1)
    },
    onFerme: () => {
      setFeuilleTrace(false)
      if (retourCampagne.current) {
        const zoneInitiale = zoneEnregistree.current ?? undefined
        retourCampagne.current = false
        zoneEnregistree.current = null
        navigate('/campagnes', { state: { nouvelleCampagne: true, zoneInitiale } })
        return
      }
      // Une reprise se fait depuis « Zones à convertir » : enregistrée ou abandonnée, on y revient.
      if (repriseDemandee.current) {
        repriseDemandee.current = false
        navigate('/zones/reprise')
        return
      }
      retirerParametre()
    },
  })
  const enTrace = tracer.actif
  const { retoucher: ouvrirRetouche } = tracer
  const demandeRetouche = parametres.get('tracer')
  const retoucheOuverte = useRef<string | null>(null)

  // /carte?tracer=<id> : la zone s'ouvre en retouche, tracé fermé et nom prérempli.
  useEffect(() => {
    if (demandeRetouche === null || lecture.phase !== 'pret') return
    if (retoucheOuverte.current === demandeRetouche) return
    retoucheOuverte.current = demandeRetouche
    const zone = zonesDessinees(lecture.zones).find((z) => z.id === demandeRetouche)
    if (zone === undefined) {
      notifier('erreur', "Cette zone n'a pas de tracé à retoucher.")
      retirerParametre()
      return
    }
    ouvrirRetouche(zone)
  }, [demandeRetouche, lecture, notifier, retirerParametre, ouvrirRetouche])
  useEffect(() => {
    if (demandeRetouche === null) retoucheOuverte.current = null
  }, [demandeRetouche])

  // /carte?reprendre=<clé> (étape I.3) : le tracé s'ouvre sur la proposition de reprise de cette
  // zone (ou vide, si elle est « à tracer »), nom prérempli ; l'enregistrement la convertit.
  const demandeReprise = parametres.get('reprendre')
  const { reprendre: ouvrirReprise } = tracer
  const repriseOuverte = useRef<string | null>(null)
  const [campagnesReprise, setCampagnesReprise] = useState<Campagne[] | null>(null)
  useEffect(() => {
    if (demandeReprise === null) {
      repriseOuverte.current = null
      return
    }
    let actif = true
    void lireCampagnes(exigerSupabase()).then((resultat) => {
      if (actif) setCampagnesReprise(resultat.ok ? resultat.donnees : [])
    })
    return () => {
      actif = false
    }
  }, [demandeReprise])
  useEffect(() => {
    if (demandeReprise === null || lecture.phase !== 'pret' || campagnesReprise === null) return
    if (repriseOuverte.current === demandeReprise) return
    repriseOuverte.current = demandeReprise
    const plan = planDeReprise(lecture.zones, lecture.donnees.points, campagnesReprise)
    const element = plan.elements.find((e) => e.cle === demandeReprise)
    if (element === undefined) {
      notifier('erreur', "Cette zone n'est plus à convertir.")
      navigate('/zones/reprise', { replace: true })
      return
    }
    repriseDemandee.current = true
    ouvrirReprise(element)
  }, [demandeReprise, lecture, campagnesReprise, notifier, navigate, ouvrirReprise])

  // Au clavier : Entrée termine le tracé, Retour arrière annule un point, Échap abandonne.
  const { terminer, annuler, abandonner } = tracer
  useEffect(() => {
    if (!enTrace || feuilleTrace) return
    const auClavier = (evenement: KeyboardEvent) => {
      const cible = evenement.target
      if (
        cible instanceof HTMLElement &&
        (cible.closest('input, textarea, select, button, a, [contenteditable="true"]') !== null ||
          cible.closest('[role="dialog"]') !== null)
      ) {
        return
      }
      if (evenement.key === 'Enter') {
        evenement.preventDefault()
        terminer()
      } else if (evenement.key === 'Backspace') {
        evenement.preventDefault()
        annuler()
      } else if (evenement.key === 'Escape') {
        evenement.preventDefault()
        abandonner()
      }
    }
    window.addEventListener('keydown', auClavier)
    return () => window.removeEventListener('keydown', auClavier)
  }, [enTrace, feuilleTrace, terminer, annuler, abandonner])

  // Les zones dessinées montrées sur la carte (pas celle qu'on retouche, dessinée par le tracé).
  const zonesCarte = useMemo(
    () =>
      zonesDessinees(zones)
        .filter((z) => z.id !== tracer.retouche)
        .map((z) => ({ id: z.id, nom: z.nom, contour: z.contour })),
    [zones, tracer.retouche],
  )

  function lancerTrace() {
    choisir([])
    setFeuilleTrace(false)
    tracer.demarrer()
  }

  // « Nouvelle zone sur la carte » (page Zones) : la carte s'ouvre directement en mode tracé,
  // une seule fois ; la demande est retirée de l'historique pour qu'un retour ne la rejoue pas.
  const nouvelleZoneDemandee = demandeNouveauTrace(etatNavigation)
  const nouvelleZoneFaite = useRef(false)
  const { demarrer: demarrerTrace } = tracer
  useEffect(() => {
    if (!nouvelleZoneDemandee) {
      nouvelleZoneFaite.current = false
      return
    }
    if (lecture.phase !== 'pret' || nouvelleZoneFaite.current) return
    nouvelleZoneFaite.current = true
    retourCampagne.current = demandeRetourCampagne(etatNavigation)
    zoneEnregistree.current = null
    demarrerTrace()
    navigate({ pathname: '/carte', search: parametres.toString() }, { replace: true, state: null })
  }, [nouvelleZoneDemandee, etatNavigation, lecture.phase, demarrerTrace, navigate, parametres])

  function autourDeMoi() {
    if (!('geolocation' in navigator)) {
      notifier('erreur', 'Cet appareil ne donne pas sa position.')
      return
    }
    setRecherchePosition(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setRecherchePosition(false)
        setMaPosition((avant) => ({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          precision: position.coords.accuracy,
          tour: (avant?.tour ?? 0) + 1,
        }))
      },
      (erreur) => {
        setRecherchePosition(false)
        notifier('erreur', messagePosition(erreur))
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    )
  }

  function toucher(categorie: CategorieCarte) {
    changerFiltres({
      ...filtresEffectifs,
      categories: toucherCategorie(filtresEffectifs.categories, categorie),
    })
  }

  const nbFiltres = nombreFiltres(filtresEffectifs)
  const aPlacer = lecture.phase === 'pret' ? lecture.donnees.aPlacer : 0
  const hauteurCarte = useHauteurRestante(cadreCarte, ecran, [
    lecture.phase,
    aPlacer,
    placement.etat.phase,
    enTrace,
  ])

  const enTeteSimple = <EnTetePage titre="Carte du secteur" />
  if (lecture.phase === 'chargement') {
    return (
      <Page titre="Carte du secteur" large enTete={enTeteSimple}>
        <EtatChargement />
      </Page>
    )
  }
  if (lecture.phase === 'erreur') {
    return (
      <Page titre="Carte du secteur" large enTete={enTeteSimple}>
        <Message genre="erreur">La carte n'a pas pu être lue. {lecture.message}</Message>
      </Page>
    )
  }

  const total = tous.length
  const resume =
    affiches.length === total
      ? null
      : `${affiches.length.toLocaleString('fr-FR')} sur ${total.toLocaleString('fr-FR')} biens montrés`
  const placementEnCours = placement.etat.phase === 'en_cours'

  return (
    <Page
      titre="Carte du secteur"
      large
      enTete={
        <EnTetePage
          titre="Carte du secteur"
          sousTitre={resumePlacement(total, aPlacer)}
          autresActions={
            <>
              {aPlacer > 0 && (
                <Bouton
                  variante="secondaire"
                  icone="lieu"
                  disabled={placementEnCours}
                  onClick={placement.placer}
                >
                  {libellePlacer(aPlacer)}
                </Bouton>
              )}
              {ordinateur && (
                <Bouton
                  variante="secondaire"
                  icone="itineraire"
                  onClick={autourDeMoi}
                  disabled={recherchePosition}
                >
                  {recherchePosition ? 'Recherche…' : 'Autour de moi'}
                </Bouton>
              )}
            </>
          }
          action={
            enTrace ? undefined : (
              <Bouton icone="modifier" onClick={lancerTrace}>
                Dessiner une zone
              </Bouton>
            )
          }
        />
      }
    >
      <MessagePlacement placement={placement} aPlacer={aPlacer} />

      <div className="flex min-w-0 flex-col gap-3 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        {ordinateur && enTrace && (
          <aside aria-label="Tracé d'une zone" className="flex flex-col gap-3">
            <PanneauTrace t={tracer} />
          </aside>
        )}
        {ordinateur && !enTrace && (
          <aside aria-label="Filtres de la carte" className="flex flex-col gap-3">
            <FiltresSecteur
              filtres={filtresEffectifs}
              onChange={changerFiltres}
              comptes={comptes}
              zones={listeZones}
              decoupages={selecteurDecoupage}
            />
            {resume !== null && (
              <p className="text-sm text-encre-douce" aria-live="polite">
                {resume}
              </p>
            )}
          </aside>
        )}

        {!ordinateur && !enTrace && (
          <div className="flex flex-wrap items-center gap-2">
            <Bouton
              variante="secondaire"
              icone="filtrer"
              aria-haspopup="dialog"
              onClick={() => setFeuilleFiltres(true)}
            >
              {nbFiltres > 0 ? `Filtres (${nbFiltres})` : 'Filtres'}
            </Bouton>
            {nbFiltres > 0 && (
              <Bouton variante="discret" onClick={() => changerFiltres(FILTRES_CARTE_VIDES)}>
                Tout afficher
              </Bouton>
            )}
            {resume !== null && (
              <p className="ml-auto text-sm text-encre-douce" aria-live="polite">
                {resume}
              </p>
            )}
          </div>
        )}

        <div
          ref={cadreCarte}
          style={{ height: hauteurCarte }}
          className="relative -mx-4 overflow-hidden ring-1 ring-bord md:mx-0 md:rounded-2xl"
        >
          <Suspense fallback={<EtatChargement libelle="Chargement de la carte…" />}>
            <CarteSecteur
              points={affiches}
              selection={choisi}
              onChoisir={choisir}
              maPosition={maPosition}
              tactile={tactile}
              zones={zonesCarte}
              zoneSurlignee={contourFiltre === null ? null : zoneId}
              estompes={estompes}
              couche={optionsCouche}
              mentionCouche={indexTerritoire?.mention ?? ''}
              trace={enTrace ? tracer.trace : null}
              onPoser={tracer.poser}
              onFermer={() => {
                if (tracer.terminer() && !ordinateur) setFeuilleTrace(true)
              }}
              onDeplacer={tracer.deplacer}
              cadrage={tracer.cadrage}
            />
          </Suspense>

          {/* « Autour de moi » : sur téléphone et tablette, en bouton flottant sur la carte. */}
          {!ordinateur && (
            <button
              type="button"
              onClick={autourDeMoi}
              disabled={recherchePosition}
              className="absolute top-3 right-3 z-[900] inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-medium text-encre shadow-md ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte disabled:opacity-60"
            >
              <Icone nom="itineraire" className="size-5 text-accent-texte" />
              {recherchePosition ? 'Recherche…' : 'Autour de moi'}
            </button>
          )}

          {/* Légende, au téléphone et à la tablette : chaque ligne isole sa couleur. */}
          {!ordinateur && !enTrace && (
            <div className="absolute bottom-6 left-2 z-[900] max-w-[calc(100%-1rem)] rounded-2xl bg-surface/95 shadow-md ring-1 ring-bord">
              <button
                type="button"
                aria-expanded={legendeOuverte}
                onClick={() => setLegendeOuverte((o) => !o)}
                className="flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 text-sm font-semibold text-encre hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
              >
                <span className="flex -space-x-1" aria-hidden>
                  {CATEGORIES_CARTE.slice(0, 5).map((c) => (
                    <span
                      key={c.valeur}
                      className={`size-3 rounded-full ring-2 ring-surface ${c.classe}`}
                    />
                  ))}
                </span>
                Légende
                <Icone
                  nom="chevron"
                  className={`ml-auto size-4 text-encre-douce transition-transform ${legendeOuverte ? '-rotate-90' : 'rotate-90'}`}
                />
              </button>
              {legendeOuverte && (
                <ul className="flex flex-col px-1 pb-1">
                  {CATEGORIES_CARTE.map((categorie) => {
                    const masquee =
                      filtresEffectifs.categories.length > 0 &&
                      !filtresEffectifs.categories.includes(categorie.valeur)
                    return (
                      <li key={categorie.valeur}>
                        <button
                          type="button"
                          aria-pressed={filtresEffectifs.categories.includes(categorie.valeur)}
                          onClick={() => toucher(categorie.valeur)}
                          title={categorie.detail}
                          className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left text-sm hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte ${masquee ? 'text-encre-douce line-through' : 'text-encre'}`}
                        >
                          <span
                            aria-hidden
                            className={`size-3.5 shrink-0 rounded-full ring-2 ring-carte-contour ${categorie.classe} ${masquee ? 'opacity-30' : ''}`}
                          />
                          <span className="flex-1">{categorie.libelle}</span>
                          <span className="pl-3 text-encre-douce tabular-nums">
                            {comptes[categorie.valeur].toLocaleString('fr-FR')}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}

          {!ordinateur && enTrace && (
            <BarreTrace t={tracer} feuille={feuilleTrace} onFeuille={setFeuilleTrace} />
          )}

          {pointsTouches.length > 0 && !enTrace && (
            <ResumePoint
              points={pointsTouches}
              choisi={choisi}
              onChoisir={setChoisi}
              onFermer={() => choisir([])}
            />
          )}
        </div>
      </div>

      {total === 0 && (
        <p className="text-encre-douce">
          Aucun bien n'est encore placé. Chaque bien enregistré avec une adresse reconnue apparaît
          ici ; sa position se corrige depuis sa fiche.
        </p>
      )}
      <p className="text-sm text-encre-douce">
        Fond de carte OpenStreetMap. Pour trouver la position d'un bien, seule son adresse (numéro,
        voie, code postal, ville) est envoyée au service public d'adresses (Base Adresse Nationale)
        : jamais un nom ni un téléphone.
      </p>

      <FenetreModale
        ouverte={feuilleFiltres}
        titre="Filtres de la carte"
        onFermer={() => setFeuilleFiltres(false)}
        feuille
        pied={
          <Bouton pleineLargeur onClick={() => setFeuilleFiltres(false)}>
            {`Voir ${affiches.length.toLocaleString('fr-FR')} bien${affiches.length > 1 ? 's' : ''}`}
          </Bouton>
        }
      >
        <FiltresSecteur
          filtres={filtresEffectifs}
          onChange={changerFiltres}
          comptes={comptes}
          zones={listeZones}
          decoupages={selecteurDecoupage}
        />
      </FenetreModale>
    </Page>
  )
}
