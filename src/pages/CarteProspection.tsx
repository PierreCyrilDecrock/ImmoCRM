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
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampChoix from '../components/ChampChoix'
import ChoixMultiple from '../components/ChoixMultiple'
import EtatChargement from '../components/EtatChargement'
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
  zonesContenues,
  type AncienneteEchange,
  type CategorieCarte,
  type DonneesCarte,
  type FiltresCarte,
} from '../features/carte/carte'
import PlacerBiens from '../features/carte/PlacerBiens'
import ResumePoint from '../features/carte/ResumePoint'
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
const HAUTEUR_MIN = 320

/**
 * La carte occupe la hauteur qui reste à l'écran sous l'en-tête, les bandeaux et les filtres,
 * recalculée quand la fenêtre change ou que les filtres s'ouvrent.
 */
function useHauteurRestante(
  cadre: React.RefObject<HTMLDivElement | null>,
  telephone: boolean,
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
      const reste = window.innerHeight - haut - (telephone ? MARGE_BAS_TELEPHONE : MARGE_BAS)
      setHauteur(Math.max(HAUTEUR_MIN, Math.round(reste)))
    }
    mesurer()
    window.addEventListener('resize', mesurer)
    return () => window.removeEventListener('resize', mesurer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cadre, telephone, ...declencheurs])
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
 * Plus → Prospection → Carte (étape 3.7) : chaque bien connu, coloré selon sa situation
 * (jamais contacté, déjà contacté, en veille, en estimation, en mandat, vendu, retiré), avec
 * la légende, les filtres (statut, type, zone, ancienneté du dernier échange), le regroupement
 * des points nombreux, le résumé d'un point touché et « Autour de moi ».
 */
export default function CarteProspection() {
  const { notifier } = useNotifications()
  const tactile = !useSurvolPossible()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [tour, setTour] = useState(0)
  const [filtres, setFiltres] = useState<FiltresCarte>(filtresGardes)
  const [filtresOuverts, setFiltresOuverts] = useState(false)
  const [legendeOuverte, setLegendeOuverte] = useState(!tactile)
  const [touches, setTouches] = useState<string[]>([])
  const [choisi, setChoisi] = useState<string | null>(null)
  const [maPosition, setMaPosition] = useState<MaPosition | null>(null)
  const [recherchePosition, setRecherchePosition] = useState(false)
  const telephone = useTailleEcran() === 'telephone'
  const cadreCarte = useRef<HTMLDivElement>(null)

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

  const changerFiltres = useCallback((nouveaux: FiltresCarte) => {
    setFiltres(nouveaux)
    garderFiltres(nouveaux)
    setTouches([])
    setChoisi(null)
  }, [])

  const zones = useMemo(() => (lecture.phase === 'pret' ? lecture.zones : []), [lecture])
  // Une zone gardée qui n'existe plus est oubliée.
  const zoneConnue = filtres.zoneId !== null && zones.some((z) => z.id === filtres.zoneId)
  const zoneId = zoneConnue ? filtres.zoneId : null
  const filtresEffectifs = useMemo(() => ({ ...filtres, zoneId }), [filtres, zoneId])

  const tous = useMemo(() => (lecture.phase === 'pret' ? lecture.donnees.points : []), [lecture])
  const zonesRetenues = useMemo(
    () => (zoneId === null ? null : zonesContenues(zones, zoneId)),
    [zones, zoneId],
  )
  // Les comptes de la légende suivent tous les filtres sauf celui des couleurs.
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
  const comptes = useMemo(() => compterParCategorie(horsCouleurs), [horsCouleurs])
  const pointsTouches = useMemo(() => {
    const ids = new Set(touches)
    return tous.filter((p) => ids.has(p.id))
  }, [tous, touches])

  const choisir = useCallback((ids: string[]) => {
    setTouches(ids)
    setChoisi(ids.length === 1 ? (ids[0] ?? null) : null)
  }, [])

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

  function basculerCategorie(categorie: CategorieCarte) {
    const actuelles = filtresEffectifs.categories
    const suivantes = actuelles.includes(categorie)
      ? actuelles.filter((c) => c !== categorie)
      : [...actuelles, categorie]
    changerFiltres({
      ...filtresEffectifs,
      categories: CATEGORIES_CARTE.map((c) => c.valeur).filter((c) => suivantes.includes(c)),
    })
  }

  const nbFiltres = nombreFiltres(filtresEffectifs)
  const hauteurCarte = useHauteurRestante(cadreCarte, telephone, [
    lecture.phase,
    filtresOuverts,
    lecture.phase === 'pret' ? lecture.donnees.aPlacer : 0,
  ])
  const retour = { vers: '/plus/prospection', libelle: 'Prospection' }

  if (lecture.phase === 'chargement') {
    return (
      <Page titre="Carte du secteur" retour={retour}>
        <EtatChargement />
      </Page>
    )
  }
  if (lecture.phase === 'erreur') {
    return (
      <Page titre="Carte du secteur" retour={retour}>
        <Message genre="erreur">La carte n'a pas pu être lue. {lecture.message}</Message>
      </Page>
    )
  }

  const total = tous.length
  const resume =
    total === 0
      ? 'Aucun bien placé'
      : affiches.length === total
        ? `${total.toLocaleString('fr-FR')} bien${total > 1 ? 's' : ''}`
        : `${affiches.length.toLocaleString('fr-FR')} sur ${total.toLocaleString('fr-FR')} biens`

  return (
    <Page titre="Carte du secteur" retour={retour} large>
      <div className="flex flex-col gap-3">
        {lecture.donnees.aPlacer > 0 && (
          <PlacerBiens aPlacer={lecture.donnees.aPlacer} onFini={() => setTour((t) => t + 1)} />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Bouton
            variante="secondaire"
            icone="filtrer"
            aria-expanded={filtresOuverts}
            aria-controls="filtres-carte"
            onClick={() => setFiltresOuverts((o) => !o)}
          >
            {nbFiltres > 0 ? `Filtres (${nbFiltres})` : 'Filtres'}
          </Bouton>
          {nbFiltres > 0 && (
            <Bouton variante="discret" onClick={() => changerFiltres(FILTRES_CARTE_VIDES)}>
              Tout afficher
            </Bouton>
          )}
          <p className="ml-auto text-sm text-encre-douce" aria-live="polite">
            {resume}
          </p>
        </div>

        {filtresOuverts && (
          <div id="filtres-carte">
            <Carte titre="Filtres">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <ChoixMultiple
                    libelle="Situation"
                    options={CATEGORIES_CARTE}
                    valeurs={filtresEffectifs.categories}
                    onChange={(categories) => changerFiltres({ ...filtresEffectifs, categories })}
                    aide="Aucune choisie : toutes. La légende de la carte fait la même chose."
                  />
                </div>
                <ChoixMultiple
                  libelle="Type de bien"
                  options={TYPES_BIEN}
                  valeurs={filtresEffectifs.types.filter(
                    (t): t is (typeof TYPES_BIEN)[number]['valeur'] =>
                      TYPES_BIEN.some((o) => o.valeur === t),
                  )}
                  onChange={(types) => changerFiltres({ ...filtresEffectifs, types })}
                />
                <ChampChoix
                  libelle="Dernier échange"
                  options={ANCIENNETES_ECHANGE}
                  value={filtresEffectifs.anciennete}
                  onChange={(evenement) => {
                    const anciennete: AncienneteEchange =
                      ANCIENNETES_ECHANGE.find((a) => a.valeur === evenement.target.value)
                        ?.valeur ?? 'toutes'
                    changerFiltres({ ...filtresEffectifs, anciennete })
                  }}
                />
                <div className="md:col-span-2">
                  <ChampChoix
                    libelle="Zone"
                    optionVide="Toutes les zones"
                    options={optionsZones(zones)}
                    value={filtresEffectifs.zoneId ?? ''}
                    onChange={(evenement) =>
                      changerFiltres({
                        ...filtresEffectifs,
                        zoneId: evenement.target.value === '' ? null : evenement.target.value,
                      })
                    }
                    aide="Un secteur ou un quartier montre aussi les biens de ses rues."
                  />
                </div>
              </div>
            </Carte>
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
            />
          </Suspense>

          {/* « Autour de moi » : sur téléphone et tablette, en haut à droite de la carte. */}
          <button
            type="button"
            onClick={autourDeMoi}
            disabled={recherchePosition}
            className="absolute top-3 right-3 z-[900] inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-medium text-encre shadow-md ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60 lg:hidden"
          >
            <Icone nom="itineraire" className="size-5 text-accent" />
            {recherchePosition ? 'Recherche…' : 'Autour de moi'}
          </button>

          {/* Légende : chaque ligne montre ou cache sa couleur. */}
          <div className="absolute bottom-6 left-2 z-[900] max-w-[calc(100%-1rem)] rounded-2xl bg-surface/95 shadow-md ring-1 ring-bord">
            <button
              type="button"
              aria-expanded={legendeOuverte}
              onClick={() => setLegendeOuverte((o) => !o)}
              className="flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 text-sm font-semibold text-encre hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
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
                        aria-pressed={!masquee}
                        onClick={() => basculerCategorie(categorie.valeur)}
                        title={categorie.detail}
                        className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left text-sm hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent ${masquee ? 'text-encre-douce line-through' : 'text-encre'}`}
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

          {pointsTouches.length > 0 && (
            <ResumePoint
              points={pointsTouches}
              choisi={choisi}
              onChoisir={setChoisi}
              onFermer={() => choisir([])}
            />
          )}
        </div>

        {total === 0 && (
          <p className="text-encre-douce">
            Aucun bien n'est encore placé. Chaque bien enregistré avec une adresse reconnue apparaît
            ici ; sa position se corrige depuis sa fiche.
          </p>
        )}
        <p className="text-sm text-encre-douce">
          Fond de carte OpenStreetMap. Pour trouver la position d'un bien, seule son adresse
          (numéro, voie, code postal, ville) est envoyée au service public d'adresses (Base Adresse
          Nationale) : jamais un nom ni un téléphone.
        </p>
      </div>
    </Page>
  )
}
