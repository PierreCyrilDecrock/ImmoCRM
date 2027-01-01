import ConfirmationDepart from '../../components/ConfirmationDepart'
import Depliant from '../../components/Depliant'
import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import Icone from '../../components/Icone'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { PARAMETRE_ONGLET } from '../../components/onglets-page'
import { dateDuJour } from '../../lib/dates'
import { useSurvolPossible, useTailleEcran } from '../../lib/ecran'
import { TYPES_BIEN } from '../biens/biens'
import { DEBUT_HISTORIQUE } from '../historique/lecture'
import {
  contenuDuContour,
  pointDansContour,
  rangCouleurZone,
  zonesDessinees,
} from '../zones/contour'
import { demandeNouveauTrace, demandeRetourCampagne } from '../zones/trace'
import { comparerZones, type Zone } from '../zones/zones'
import BandeauDate from './BandeauDate'
import BarreTrace from './BarreTrace'
import BoutonOutilCarte from './BoutonOutilCarte'
import CadreOutilsCarte from './CadreOutilsCarte'
import {
  ANCIENNETES_ECHANGE,
  CATEGORIES_CARTE,
  compterParCategorie,
  FILTRES_CARTE_VIDES,
  filtrerPoints,
  nombreFiltres,
  toucherCategorie,
  type CategorieCarte,
  type DonneesCarte,
  type FiltresCarte,
} from './carte'
import { contoursChanges, datesCarte, phraseContours, pointsAuJour } from './carte-passee'
import type { DemandeContour } from './OngletDonnees'
import { useHauteurRestante } from './hauteur-restante'
import PanneauProspection, { type LigneZone } from './PanneauProspection'
import PanneauTrace from './PanneauTrace'
import ResumePoint from './ResumePoint'
import { useTracerZone } from './tracer-zone'
import { useCartePassee } from './use-carte-passee'

// Leaflet (environ 150 Ko) n'est chargé qu'à l'ouverture de la carte.
const CarteSecteur = lazy(() => import('./CarteSecteur'))

/** L'onglet de la carte d'après l'adresse (« Prospection » sans paramètre). */
const ongletDe = (recherche: string) =>
  new URLSearchParams(recherche).get(PARAMETRE_ONGLET) ?? 'prospection'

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

/** Message clair quand la position de l'appareil n'a pas pu être lue. */
function messagePosition(erreur: GeolocationPositionError): string {
  if (erreur.code === erreur.PERMISSION_DENIED) {
    return 'La position est refusée : autorisez-la pour ce site dans les réglages du navigateur.'
  }
  if (erreur.code === erreur.TIMEOUT) return "La position n'a pas été trouvée à temps. Réessayez."
  return "La position de l'appareil n'est pas disponible."
}

type Props = {
  donnees: DonneesCarte
  zones: readonly Zone[]
  /** Relit les biens et les zones (après un tracé enregistré). */
  onRelire: () => void
  /** Un contour venu de l'onglet « Données et statistiques », à ouvrir en tracé. */
  demandeContour: DemandeContour | null
  onDemandeTraitee: () => void
  onOuvrirDonnees: () => void
  /** La date passée montrée (étape J.11) ; `null` : aujourd'hui. Passée, rien ne se modifie. */
  jour: string | null
  onJour: (jour: string | null) => void
}

/** Les rues proposées par la recherche : au plus ce nombre. */
const RUES_MAX = 8

/**
 * L'onglet « Prospection » de la carte du secteur : créer et visualiser les zones et les biens.
 * À gauche (ordinateur) un panneau : nouvelle zone, recherche, affichage, filtres, liste des
 * zones ; la carte occupe toute la hauteur, avec ses outils flottants. Les contours des zones et
 * des découpages sont un fond sans clic ; seuls les biens se touchent, pour ouvrir leur résumé.
 * Les statistiques cliquables sont dans l'autre onglet.
 */
export default function OngletProspection({
  donnees,
  zones,
  onRelire,
  demandeContour,
  onDemandeTraitee,
  onOuvrirDonnees,
  jour,
  onJour,
}: Props) {
  const { notifier } = useNotifications()
  const [parametres, setParametres] = useSearchParams()
  const navigate = useNavigate()
  const { state: etatNavigation } = useLocation()
  const tactile = !useSurvolPossible()
  const ecran = useTailleEcran()
  const ordinateur = ecran === 'ordinateur'
  const [filtres, setFiltres] = useState<FiltresCarte>(filtresGardes)
  const [feuilleFiltres, setFeuilleFiltres] = useState(false)
  const [legendeOuverte, setLegendeOuverte] = useState(!tactile)
  const [touches, setTouches] = useState<string[]>([])
  const [choisi, setChoisi] = useState<string | null>(null)
  const [maPosition, setMaPosition] = useState<MaPosition | null>(null)
  const [recherchePosition, setRecherchePosition] = useState(false)
  const [feuilleTrace, setFeuilleTrace] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [afficherZones, setAfficherZones] = useState(true)
  const [afficherBiens, setAfficherBiens] = useState(true)
  const [noteContour, setNoteContour] = useState<string | null>(null)
  const cadreCarte = useRef<HTMLDivElement>(null)
  const changerFiltres = useCallback((nouveaux: FiltresCarte) => {
    setFiltres(nouveaux)
    garderFiltres(nouveaux)
    setTouches([])
    setChoisi(null)
  }, [])

  // « À une date » (étape J.11) : le passé est lu une fois, puis chaque pas du curseur se calcule.
  // Le curseur et le bandeau répondent aussitôt ; la carte suit dès qu'elle a fini de dessiner.
  const [choixDate, setChoixDate] = useState(false)
  const aujourdhui = dateDuJour()
  const dates = useMemo(() => datesCarte(DEBUT_HISTORIQUE, aujourdhui), [aujourdhui])
  const etatPasse = useCartePassee(choixDate, donnees)
  const passe = etatPasse.phase === 'pret' ? etatPasse.passe : null
  const jourDessine = useDeferredValue(jour)
  const tous = useMemo(
    () =>
      jourDessine === null
        ? donnees.points
        : passe === null
          ? []
          : pointsAuJour(passe, jourDessine),
    [donnees.points, passe, jourDessine],
  )
  const jourFiltres = jourDessine ?? aujourdhui

  // Une zone gardée qui n'existe plus est oubliée.
  const zoneConnue = filtres.zoneId !== null && zones.some((z) => z.id === filtres.zoneId)
  const zoneId = zoneConnue ? filtres.zoneId : null
  const filtresEffectifs = useMemo(() => ({ ...filtres, zoneId }), [filtres, zoneId])

  // Une zone dessinée ne filtre pas les points : sa surface est surlignée et les biens hors
  // de son contour sont estompés. Une rue garde l'ancien filtre : ses biens seulement.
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
    () => (zoneId === null || zoneFiltre?.type === 'zone' ? null : new Set([zoneId])),
    [zoneId, zoneFiltre],
  )
  // Les nombres de la situation suivent tous les filtres sauf celui des situations.
  const horsCouleurs = useMemo(
    () =>
      filtrerPoints(
        tous,
        { ...FILTRES_CARTE_VIDES, types: filtres.types, zoneId, anciennete: filtres.anciennete },
        { aujourdhui: jourFiltres, zonesRetenues },
      ),
    [tous, jourFiltres, filtres.types, filtres.anciennete, zoneId, zonesRetenues],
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
  // Les nombres de chaque type suivent tous les filtres sauf celui des types.
  const comptesTypes = useMemo(() => {
    const horsTypes = filtrerPoints(
      tous,
      { ...filtres, types: [], zoneId },
      { aujourdhui: jourFiltres, zonesRetenues },
    ).filter((p) => !estompes.has(p.id))
    const comptes: Record<string, number> = {}
    for (const p of horsTypes) comptes[p.type] = (comptes[p.type] ?? 0) + 1
    return comptes
  }, [tous, jourFiltres, filtres, zoneId, zonesRetenues, estompes])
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
  // « Biens » décoché : la carte ne montre plus aucun point.
  const pointsCarte = useMemo(() => (afficherBiens ? affiches : []), [afficherBiens, affiches])

  const choisir = useCallback((ids: string[]) => {
    setTouches(ids)
    setChoisi(ids.length === 1 ? (ids[0] ?? null) : null)
  }, [])

  // /carte?couche=iris&zone=<id> (« Voir la zone sur les IRIS », fiche d'une zone, étape I.6) :
  // la carte se filtre sur la zone, une seule fois. Les découpages INSEE ne sont plus dessinés
  // ici : ils sont dans l'onglet « Données et statistiques ».
  const demandeZoneIris = parametres.get('zone')
  const demandeCouche = parametres.get('couche')
  const demandeIrisFaite = useRef(false)
  useEffect(() => {
    if (demandeCouche !== 'iris' || demandeZoneIris === null) {
      demandeIrisFaite.current = false
      return
    }
    if (demandeIrisFaite.current) return
    demandeIrisFaite.current = true
    const zoneExiste = zones.some((z) => z.id === demandeZoneIris)
    // Le changement d'état vient d'une adresse (système extérieur) : il est posé hors de l'effet.
    queueMicrotask(() => {
      if (zoneExiste) changerFiltres({ ...FILTRES_CARTE_VIDES, zoneId: demandeZoneIris })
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
  }, [demandeCouche, demandeZoneIris, zones, changerFiltres, setParametres])

  // Le tracé d'une zone (étape I.2) : à la fin, la carte et les zones sont relues.
  const retirerParametre = useCallback(() => {
    setParametres(
      (avant) => {
        const suite = new URLSearchParams(avant)
        suite.delete('tracer')
        return suite
      },
      { replace: true },
    )
  }, [setParametres])
  // Tracé ouvert depuis la fenêtre « Nouvelle campagne » (étape I.5) : enregistré ou abandonné, on
  // y revient, avec la zone enregistrée déjà choisie.
  const retourCampagne = useRef(false)
  const zoneEnregistree = useRef<string | null>(null)
  // Vrai dès que le tracé est enregistré ou abandonné : le départ qui suit n'est pas retenu.
  const traceFerme = useRef(false)
  const tracer = useTracerZone({
    points: donnees.points,
    zones: zones as Zone[],
    onEnregistree: (zone) => {
      zoneEnregistree.current = zone.id
      onRelire()
    },
    onFerme: () => {
      traceFerme.current = true
      setFeuilleTrace(false)
      setNoteContour(null)
      if (retourCampagne.current) {
        const zoneInitiale = zoneEnregistree.current ?? undefined
        retourCampagne.current = false
        zoneEnregistree.current = null
        navigate('/campagnes', { state: { nouvelleCampagne: true, zoneInitiale } })
        return
      }
      retirerParametre()
    },
  })
  const enTrace = tracer.actif
  useEffect(() => {
    if (enTrace) traceFerme.current = false
  }, [enTrace])
  const enPasse = jour !== null
  // Un tracé se fait toujours sur la carte d'aujourd'hui, d'où que vienne sa demande.
  useEffect(() => {
    if (enTrace && enPasse) onJour(null)
  }, [enTrace, enPasse, onJour])
  // Ce qu'un départ ferait perdre : des points posés, ou une retouche commencée.
  const traceAPerdre =
    enTrace &&
    tracer.trace.sommets.length > 0 &&
    (tracer.retouche === null ||
      tracer.trace.sommets !== tracer.cadrage?.sommets ||
      tracer.nom !== zones.find((z) => z.id === tracer.retouche)?.nom)
  const { retoucher: ouvrirRetouche, demarrerDepuis } = tracer
  const demandeRetouche = parametres.get('tracer')
  const retoucheOuverte = useRef<string | null>(null)

  // /carte?tracer=<id> : la zone s'ouvre en retouche, tracé fermé et nom prérempli.
  useEffect(() => {
    if (demandeRetouche === null) {
      retoucheOuverte.current = null
      return
    }
    if (retoucheOuverte.current === demandeRetouche) return
    retoucheOuverte.current = demandeRetouche
    const zone = zonesDessinees(zones as Zone[]).find((z) => z.id === demandeRetouche)
    if (zone === undefined) {
      notifier('erreur', "Cette zone n'a pas de tracé à retoucher.")
      retirerParametre()
      return
    }
    ouvrirRetouche(zone)
  }, [demandeRetouche, zones, notifier, retirerParametre, ouvrirRetouche])

  // « Créer une zone depuis ce contour » (onglet Données) : le tracé s'ouvre, déjà fermé.
  const contourOuvert = useRef<DemandeContour | null>(null)
  useEffect(() => {
    if (demandeContour === null || contourOuvert.current === demandeContour) return
    contourOuvert.current = demandeContour
    retourCampagne.current = false
    zoneEnregistree.current = null
    demarrerDepuis(demandeContour.sommets, demandeContour.nom)
    onDemandeTraitee()
    // L'avertissement est posé hors de l'effet : la demande vient d'un autre onglet.
    queueMicrotask(() => setNoteContour(demandeContour.avertissement))
  }, [demandeContour, demarrerDepuis, onDemandeTraitee])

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
  const dessinees = useMemo(() => zonesDessinees(zones as Zone[]), [zones])
  const zonesCarte = useMemo(
    () =>
      afficherZones
        ? dessinees
            .filter((z) => z.id !== tracer.retouche)
            .map((z) => ({ id: z.id, nom: z.nom, contour: z.contour }))
        : [],
    [afficherZones, dessinees, tracer.retouche],
  )

  // Le panneau « Mes zones » : les zones dessinées (avec leurs biens) et, si l'on cherche, les rues.
  const biensParZone = useMemo(() => {
    const comptes = new Map<string, number>()
    for (const zone of dessinees) comptes.set(zone.id, contenuDuContour(zone.contour, tous).biens)
    return comptes
  }, [dessinees, tous])
  const requete = recherche.trim().toLocaleLowerCase('fr')
  const lignesZones: LigneZone[] = useMemo(
    () =>
      [...dessinees]
        .sort(comparerZones)
        .filter((z) => requete === '' || z.nom.toLocaleLowerCase('fr').includes(requete))
        .map((z) => {
          const n = biensParZone.get(z.id) ?? 0
          return {
            id: z.id,
            nom: z.nom,
            detail: `${n.toLocaleString('fr-FR')} bien${n > 1 ? 's' : ''}`,
            rang: rangCouleurZone(z.id),
          }
        }),
    [dessinees, requete, biensParZone],
  )
  const lignesRues: LigneZone[] = useMemo(
    () =>
      requete === ''
        ? []
        : zones
            .filter(
              (z) =>
                z.type === 'rue' &&
                z.archived_at === null &&
                z.nom.toLocaleLowerCase('fr').includes(requete),
            )
            .sort(comparerZones)
            .slice(0, RUES_MAX)
            .map((z) => ({ id: z.id, nom: z.nom, detail: z.commune, rang: rangCouleurZone(z.id) })),
    [zones, requete],
  )

  function lancerTrace() {
    choisir([])
    setFeuilleTrace(false)
    setFeuilleFiltres(false)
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
    if (nouvelleZoneFaite.current) return
    nouvelleZoneFaite.current = true
    retourCampagne.current = demandeRetourCampagne(etatNavigation)
    zoneEnregistree.current = null
    demarrerTrace()
    navigate({ pathname: '/carte', search: parametres.toString() }, { replace: true, state: null })
  }, [nouvelleZoneDemandee, etatNavigation, demarrerTrace, navigate, parametres])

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
  // La légende ne montre que les situations visibles sur la carte. Au téléphone, une situation
  // isolée par un filtre reste listée, pour qu'on puisse la lâcher.
  const comptesCarte = useMemo(() => compterParCategorie(pointsCarte), [pointsCarte])
  const categoriesVisibles = CATEGORIES_CARTE.filter((c) => comptesCarte[c.valeur] > 0)
  const categoriesTouches = afficherBiens
    ? CATEGORIES_CARTE.filter(
        (c) => comptes[c.valeur] > 0 || filtresEffectifs.categories.includes(c.valeur),
      )
    : []
  const hauteurCarte = useHauteurRestante(cadreCarte, ecran, [enTrace, noteContour, enPasse])
  const total = tous.length
  const mentionContours = useMemo(
    () =>
      jour === null || etatPasse.phase !== 'pret' || !afficherZones
        ? null
        : phraseContours(contoursChanges(etatPasse.contours, dessinees, jour), aujourdhui),
    [jour, etatPasse, afficherZones, dessinees, aujourdhui],
  )
  // Sans bien placé, ou le premier jour de l'historique, il n'y a pas de passé à montrer.
  const dateProposee = donnees.points.length > 0 && dates.length > 1
  function basculerDate() {
    if (choixDate) onJour(null)
    setChoixDate(!choixDate)
  }
  const boutonDate =
    dateProposee && !enTrace ? (
      <BoutonOutilCarte icone="horloge" actif={choixDate} onClick={basculerDate}>
        À une date
      </BoutonOutilCarte>
    ) : null
  const resume =
    affiches.length === total
      ? null
      : `${affiches.length.toLocaleString('fr-FR')} sur ${total.toLocaleString('fr-FR')} biens montrés`

  const panneau = (
    <PanneauProspection
      filtres={filtresEffectifs}
      onChangerFiltres={changerFiltres}
      comptes={comptes}
      comptesTypes={comptesTypes}
      onNouvelleZone={lancerTrace}
      recherche={recherche}
      onRecherche={setRecherche}
      afficherZones={afficherZones}
      onAfficherZones={setAfficherZones}
      afficherBiens={afficherBiens}
      onAfficherBiens={setAfficherBiens}
      nombreZones={dessinees.length}
      nombreBiens={total}
      zones={lignesZones}
      rues={lignesRues}
      zoneChoisie={zoneId}
      onChoisirZone={(id) => changerFiltres({ ...filtresEffectifs, zoneId: id })}
      onOuvrirDonnees={onOuvrirDonnees}
      lectureSeule={enPasse}
    />
  )

  return (
    <>
      <ConfirmationDepart
        actif={traceAPerdre}
        explication="Le tracé en cours sera perdu."
        retient={(actuelle, suivante) =>
          !traceFerme.current &&
          (actuelle.pathname !== suivante.pathname ||
            ongletDe(actuelle.search) !== ongletDe(suivante.search))
        }
      />
      {noteContour !== null && <Message genre="info">{noteContour}</Message>}
      <div
        ref={cadreCarte}
        style={{ height: hauteurCarte }}
        className={`isolate -mx-4 grid overflow-hidden bg-surface ring-1 ring-bord md:mx-0 md:rounded-2xl ${
          ordinateur ? 'grid-cols-[20rem_minmax(0,1fr)]' : 'grid-cols-1'
        }`}
      >
        {ordinateur && (
          <aside
            aria-label={enTrace ? "Tracé d'une zone" : 'Zones, affichage et filtres'}
            className="overflow-y-auto border-r border-bord p-3.5"
          >
            {enTrace ? <PanneauTrace t={tracer} /> : panneau}
          </aside>
        )}

        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="relative min-h-0 flex-1">
            <Suspense fallback={<EtatChargement libelle="Chargement de la carte…" />}>
              <CarteSecteur
                points={pointsCarte}
                selection={choisi}
                onChoisir={choisir}
                maPosition={maPosition}
                tactile={tactile}
                zones={zonesCarte}
                zoneSurlignee={contourFiltre === null ? null : zoneId}
                estompes={estompes}
                couche={null}
                mentionCouche=""
                trace={enTrace ? tracer.trace : null}
                onPoser={tracer.poser}
                onFermer={() => {
                  if (tracer.terminer() && !ordinateur) setFeuilleTrace(true)
                }}
                onDeplacer={tracer.deplacer}
                onInserer={tracer.inserer}
                onSupprimer={tracer.supprimer}
                cadrage={tracer.cadrage}
              />
            </Suspense>

            {/* Les outils flottants : tracer, filtres (au téléphone), ma position. Pendant un tracé
              au téléphone, la consigne prend le coin gauche : « Ma position » passe à droite. */}
            <CadreOutilsCarte coin={enTrace && !ordinateur ? 'droite' : 'gauche'}>
              {!(enTrace && !ordinateur) && !enPasse && (
                <BoutonOutilCarte
                  icone="modifier"
                  actif={enTrace}
                  disabled={enTrace}
                  onClick={lancerTrace}
                >
                  Tracer
                </BoutonOutilCarte>
              )}
              {!ordinateur && !enTrace && (
                <BoutonOutilCarte icone="filtrer" haspopup onClick={() => setFeuilleFiltres(true)}>
                  {nbFiltres > 0 ? `Filtres (${nbFiltres})` : 'Filtres'}
                </BoutonOutilCarte>
              )}
              <BoutonOutilCarte
                icone="itineraire"
                onClick={autourDeMoi}
                disabled={recherchePosition}
              >
                {recherchePosition ? 'Recherche…' : 'Ma position'}
              </BoutonOutilCarte>
              {ecran !== 'telephone' && boutonDate}
            </CadreOutilsCarte>
            {ecran === 'telephone' && boutonDate !== null && (
              <CadreOutilsCarte coin="gauche" rangee={2}>
                {boutonDate}
              </CadreOutilsCarte>
            )}
            {ordinateur && !enTrace && (
              <p
                className="absolute top-3 right-3 z-[900] rounded-xl border border-bord bg-surface px-2.5 py-2 text-[12.5px] text-encre shadow-md"
                aria-live="polite"
              >
                {resume ??
                  `${total.toLocaleString('fr-FR')} bien${total > 1 ? 's' : ''} · ${dessinees.length.toLocaleString('fr-FR')} zone${dessinees.length > 1 ? 's' : ''}`}
              </p>
            )}

            {/* Légende sur la carte : seulement les situations visibles, comme la maquette. Sur
              ordinateur, une ligne à lire ; au téléphone et à la tablette, un menu dont chaque
              ligne isole sa couleur. */}
            {ordinateur && !enTrace && categoriesVisibles.length > 0 && (
              <ul
                aria-label="Légende des biens"
                className="absolute bottom-3 left-3 z-[900] flex max-w-[calc(100%-6rem)] flex-wrap gap-x-3 gap-y-1 rounded-xl border border-bord bg-surface px-2.5 py-2 text-[12.5px] text-encre shadow-md"
              >
                {categoriesVisibles.map((categorie) => (
                  <li key={categorie.valeur} className="flex items-center gap-1">
                    <span
                      aria-hidden
                      className={`size-2.5 shrink-0 rounded-full ${categorie.classe}`}
                    />
                    {categorie.libelle}
                  </li>
                ))}
              </ul>
            )}

            {/* Légende, au téléphone et à la tablette : chaque ligne isole sa couleur. */}
            {!ordinateur && !enTrace && categoriesTouches.length > 0 && (
              <div className="absolute bottom-6 left-2 z-[900] max-w-[calc(100%-1rem)] rounded-2xl bg-surface/95 shadow-md ring-1 ring-bord">
                <button
                  type="button"
                  aria-expanded={legendeOuverte}
                  onClick={() => setLegendeOuverte((o) => !o)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 text-sm font-semibold text-encre hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
                >
                  <span className="flex -space-x-1" aria-hidden>
                    {categoriesTouches.slice(0, 5).map((c) => (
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
                <Depliant ouvert={legendeOuverte}>
                  <ul className="flex flex-col px-1 pb-1">
                    {categoriesTouches.map((categorie) => {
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
                </Depliant>
              </div>
            )}

            {!ordinateur && enTrace && (
              <BarreTrace t={tracer} feuille={feuilleTrace} onFeuille={setFeuilleTrace} />
            )}

            {pointsTouches.length > 0 && !enTrace && (
              <ResumePoint
                points={pointsTouches}
                touches={touches}
                choisi={choisi}
                onChoisir={setChoisi}
                onFermer={() => choisir([])}
                passe={jourDessine === null ? null : { jour: jourDessine, actuels: donnees.points }}
              />
            )}
          </div>
          {choixDate && dateProposee && !enTrace && (
            <BandeauDate
              etat={etatPasse}
              dates={dates}
              jour={jour}
              onJour={onJour}
              nombreBiens={tous.length}
              contours={mentionContours}
            />
          )}
        </div>
      </div>

      {donnees.points.length === 0 && (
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
        titre="Zones et filtres de la carte"
        onFermer={() => setFeuilleFiltres(false)}
        feuille
        pied={
          <Bouton pleineLargeur onClick={() => setFeuilleFiltres(false)}>
            {`Voir ${affiches.length.toLocaleString('fr-FR')} bien${affiches.length > 1 ? 's' : ''}`}
          </Bouton>
        }
      >
        {panneau}
      </FenetreModale>
    </>
  )
}
