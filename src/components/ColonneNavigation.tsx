import { animer, COURBES } from '../lib/mouvement'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { rappelRecherche } from '../lib/clavier'
import {
  ENTREE_REGLAGES,
  FAMILLES_NAVIGATION,
  entreeActive,
  familleDeLEntree,
  type EntreeNavigation,
  type FamilleNavigation,
} from '../lib/navigation'
import {
  entreesFavorites,
  libelleCycle,
  nomCourt,
  type TailleColonne,
} from '../lib/navigation-colonne'
import Compteur from './Compteur'
import { useGlissementActif } from './glissement-actif'
import Icone, { type NomIcone } from './Icone'
import { basculerFavoriColonne, changerTailleColonne, useMemoireColonne } from './memoire-colonne'
import { MASQUE_EN_LECTURE_SEULE } from './lecture-seule'
import type { PastilleEntree } from './Navigation'

/** Une fiche consultée récemment, telle que la colonne la montre. */
export type RecenteColonne = {
  cle: string
  titre: string
  /** « Contact », « Bien », « Projet de vente » : lu par les lecteurs d'écran. */
  genre: string
  adresse: string
  /** Les initiales d'un contact ; vide pour un bien ou un projet, qui montrent `icone`. */
  initiales: string
  icone: NomIcone
}

type Props = {
  /** Pastilles des entrées, rangées par adresse (`/taches` : les tâches en retard). */
  pastilles: Readonly<Partial<Record<string, PastilleEntree>>>
  /** Les trois dernières fiches ouvertes, la plus récente en tête. */
  recentes: readonly RecenteColonne[]
  rechercheOuverte: boolean
  onRechercher: (declencheur: HTMLElement) => void
  onConsigner: () => void
  onCreer: () => void
  /** L'utilisateur et l'état des enregistrements, dessinés selon la taille de la colonne. */
  compte: (taille: TailleColonne) => ReactNode
}

/** Ce que le volet d'une colonne étroite montre : une famille, les favoris, ou les récents. */
type Volet = { type: 'favoris' | 'modules' | 'recentes' | 'famille'; nom?: string; ancre: number }

const CONTOUR =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sur-inverse'
const SURVOL = 'hover:bg-sur-inverse/5 hover:text-sur-inverse'

const QUOTIDIEN = FAMILLES_NAVIGATION.filter((famille) => famille.nom === null).flatMap(
  (famille) => famille.entrees,
)
const FAMILLES: readonly FamilleNavigation[] = FAMILLES_NAVIGATION.filter(
  (famille) => famille.nom !== null,
)

/** Le nom d'une famille, jamais `null` ici. */
function nomFamille(famille: FamilleNavigation): string {
  return famille.nom ?? ''
}

function pastilleDe(
  pastilles: Props['pastilles'],
  entree: EntreeNavigation,
): PastilleEntree | undefined {
  return pastilles[entree.chemin]
}

/** Lu d'un seul tenant : « Tâches et agenda, 3 en retard ». */
function nomLu(entree: EntreeNavigation, pastille: PastilleEntree | undefined): string | undefined {
  return pastille === undefined ? undefined : `${entree.libelle}, ${pastille.annonce}`
}

/** Le nombre rouge d'une entrée, plafonné à « 9+ ». */
function Pastille({ pastille, coin = false }: { pastille: PastilleEntree; coin?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-micro font-bold text-sur-danger tabular-nums ${
        coin ? 'absolute -top-0.5 right-0.5 h-3.5 min-w-3.5 px-0.5' : ''
      }`}
    >
      <Compteur valeur={pastille.texte} />
    </span>
  )
}

/** Le bouton d'une action de la colonne : le dessin seul, avec son nom lu et en bulle. */
function BoutonIcone({
  nom,
  libelle,
  onClick,
  petit = false,
  ...reste
}: {
  nom: NomIcone
  libelle: string
  onClick: () => void
  petit?: boolean
  'aria-expanded'?: boolean
  'aria-haspopup'?: 'dialog'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={libelle}
      aria-label={libelle}
      {...reste}
      className={`flex shrink-0 items-center justify-center rounded-lg text-sur-inverse-doux ${SURVOL} ${CONTOUR} ${
        petit ? 'size-11 pointer-fine:size-7' : 'size-11 pointer-fine:size-8'
      }`}
    >
      <Icone nom={nom} className="size-4" />
    </button>
  )
}

/** Le bouton qui fait passer la colonne d'ouverte à réduite, à minimale, puis ouverte. */
function BoutonCycle({ taille, petit }: { taille: TailleColonne; petit?: boolean }) {
  return (
    <BoutonIcone
      nom={taille === 'minimum' ? 'deplier' : 'replier'}
      libelle={libelleCycle(taille)}
      onClick={changerTailleColonne}
      petit={petit}
    />
  )
}

function Logo({ taille }: { taille: number }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}favicon.svg`}
      alt=""
      width={taille}
      height={taille}
      className="shrink-0"
    />
  )
}

/**
 * La colonne minimale : le dessin de l'application sur toute la largeur, comme le bouton
 * « Ajouter », qui mène à Aujourd'hui.
 */
function LogoAccueil() {
  return (
    <Link
      to="/"
      aria-label="Aller à Aujourd'hui"
      title="Aller à Aujourd'hui"
      className={`flex min-h-11 w-full items-center justify-center rounded-lg bg-marque text-white hover:brightness-115 pointer-fine:min-h-8 ${CONTOUR}`}
    >
      <svg viewBox="80 90 352 330" aria-hidden="true" className="size-5">
        <path
          d="M256 120 L400 240 V384 a16 16 0 0 1 -16 16 H304 V296 H208 V400 H128 a16 16 0 0 1 -16 -16 V240 Z"
          fill="currentColor"
        />
        <path
          d="M92 256 L256 118 L420 256"
          fill="none"
          stroke="currentColor"
          strokeWidth="36"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Link>
  )
}

/** La page tout juste épinglée : sa nouvelle ligne arrive en fondu. */
let epingleRecente = { chemin: '', quand: 0 }

/** L'étoile se remplit avec un petit rebond. */
function repondreEpingle(etoile: Element, chemin: string) {
  epingleRecente = { chemin, quand: Date.now() }
  animer(etoile, [{ scale: 0.6 }, { scale: 1.35 }, { scale: 1 }], {
    duration: 320,
    easing: COURBES.sortie,
  })
}

function accueillirEpingle(ligne: HTMLElement | null, chemin: string) {
  if (ligne === null || epingleRecente.chemin !== chemin) return
  if (Date.now() - epingleRecente.quand > 500) return
  animer(ligne, [{ opacity: 0 }, { opacity: 1 }])
}

/** L'étoile qui épingle une page aux favoris. */
function Etoile({ entree, epinglee }: { entree: EntreeNavigation; epinglee: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={epinglee}
      aria-label={`${epinglee ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${entree.libelle}`}
      title={epinglee ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      onClick={(evenement) => {
        if (!epinglee) repondreEpingle(evenement.currentTarget, entree.chemin)
        basculerFavoriColonne(entree.chemin)
      }}
      className={`flex size-11 shrink-0 items-center justify-center rounded-lg pointer-fine:size-7 ${CONTOUR} ${
        epinglee ? 'text-favori' : 'text-sur-inverse-doux opacity-50 hover:opacity-100'
      } hover:bg-sur-inverse/10`}
    >
      <Icone nom="etoile" plein={epinglee} className="size-3.5" />
    </button>
  )
}

/** Une entrée de la colonne ouverte ou d'un volet : le lien, l'étoile et, si besoin, sa phrase. */
function LigneEntree({
  entree,
  active,
  pastille,
  epinglee,
  avecDescription = false,
}: {
  entree: EntreeNavigation
  active: boolean
  pastille: PastilleEntree | undefined
  epinglee: boolean
  avecDescription?: boolean
}) {
  return (
    <li
      ref={(ligne) => accueillirEpingle(ligne, entree.chemin)}
      className={`flex items-center rounded-lg pr-1 ${active ? 'bg-inverse-creux' : 'hover:bg-sur-inverse/5'}`}
    >
      <Link
        to={pastille?.vers ?? entree.chemin}
        aria-current={active ? 'page' : undefined}
        aria-label={nomLu(entree, pastille)}
        className={`flex min-h-11 min-w-0 flex-1 gap-2.5 rounded-lg px-2.5 py-2 text-sm pointer-fine:min-h-9 pointer-fine:py-1.5 ${CONTOUR} ${
          avecDescription ? 'items-start' : 'items-center'
        } ${active ? 'font-semibold text-sur-inverse' : 'font-medium text-sur-inverse-doux'}`}
      >
        <Icone nom={entree.icone} className={`size-4 ${avecDescription ? 'mt-0.5' : ''}`} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{entree.libelle}</span>
          {avecDescription && entree.description !== undefined && (
            <span className="block text-mini font-normal text-sur-inverse-doux">
              {entree.description}
            </span>
          )}
        </span>
        {pastille !== undefined && <Pastille pastille={pastille} />}
      </Link>
      <Etoile entree={entree} epinglee={epinglee} />
    </li>
  )
}

/** La pastille ronde d'une fiche récente : les initiales d'un contact, sinon le dessin. */
function Vignette({ recente }: { recente: RecenteColonne }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-inverse-creux text-micro font-bold text-sur-inverse"
    >
      {recente.initiales === '' ? (
        <Icone nom={recente.icone} className="size-3.5" />
      ) : (
        recente.initiales
      )}
    </span>
  )
}

function LigneRecente({
  recente,
  ouverte,
  avecGenre = false,
}: {
  recente: RecenteColonne
  ouverte: boolean
  avecGenre?: boolean
}) {
  return (
    <li>
      <Link
        to={recente.adresse}
        title={recente.titre}
        aria-current={ouverte ? 'page' : undefined}
        className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-xs pointer-fine:min-h-8 ${CONTOUR} ${
          ouverte
            ? 'bg-inverse-creux font-semibold text-sur-inverse'
            : `font-medium text-sur-inverse-doux ${SURVOL}`
        }`}
      >
        <Vignette recente={recente} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{recente.titre}</span>
          {avecGenre ? (
            <span className="block text-mini font-normal text-sur-inverse-doux">
              {recente.genre}
            </span>
          ) : (
            <span className="sr-only"> ({recente.genre.toLowerCase()})</span>
          )}
        </span>
      </Link>
    </li>
  )
}

/** Les deux actions principales : « Consigner » (bleu) et « Créer ». */
function Actions({
  taille,
  onConsigner,
  onCreer,
  onRechercher,
  rechercheOuverte,
}: Pick<Props, 'onConsigner' | 'onCreer' | 'onRechercher' | 'rechercheOuverte'> & {
  taille: TailleColonne
}) {
  const consigner = (
    <button
      type="button"
      onClick={onConsigner}
      aria-haspopup="dialog"
      aria-keyshortcuts="E A"
      aria-label={taille === 'ouvert' ? undefined : 'Consigner un échange'}
      title="Consigner un échange (E)"
      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-accent text-sm font-semibold text-sur-plein hover:bg-accent-fort pointer-fine:min-h-8 ${CONTOUR} ${MASQUE_EN_LECTURE_SEULE} ${
        taille === 'ouvert' ? 'flex-1 px-3' : ''
      }`}
    >
      <Icone nom="modifier" className="size-4" />
      {taille === 'ouvert' && 'Consigner'}
    </button>
  )
  const creer = (
    <button
      type="button"
      onClick={onCreer}
      aria-haspopup="dialog"
      aria-keyshortcuts="N"
      aria-label={taille === 'ouvert' ? undefined : 'Créer'}
      title="Créer un contact, une tâche, un bien… (N)"
      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-sur-inverse ring-1 ring-sur-inverse-doux/40 hover:bg-inverse-creux pointer-fine:min-h-8 ${CONTOUR} ${MASQUE_EN_LECTURE_SEULE} ${
        taille === 'ouvert' ? 'px-3' : ''
      }`}
    >
      <Icone nom="ajouter" className="size-4" />
      {taille === 'ouvert' && 'Créer'}
    </button>
  )
  const rechercher = (
    <button
      type="button"
      onClick={(evenement) => onRechercher(evenement.currentTarget)}
      aria-haspopup="dialog"
      aria-expanded={rechercheOuverte}
      aria-keyshortcuts="/ Control+K Meta+K"
      aria-label="Rechercher"
      title={`Rechercher (${rappelRecherche()})`}
      className={`flex min-h-11 items-center justify-center rounded-lg bg-inverse-creux text-sur-inverse-doux hover:text-sur-inverse pointer-fine:min-h-8 ${CONTOUR}`}
    >
      <Icone nom="recherche" className="size-4" />
    </button>
  )

  if (taille === 'ouvert')
    return (
      <div className="flex gap-1.5 px-3">
        {consigner}
        {creer}
      </div>
    )
  if (taille === 'reduit') {
    return (
      <div className="grid grid-cols-3 gap-1.5 px-2.5">
        {consigner}
        {rechercher}
        {creer}
      </div>
    )
  }
  // Minimum : « Ajouter » (le menu Créer) sur toute la largeur, sous la recherche.
  return (
    <div className="grid w-full grid-cols-2 gap-1 px-1.5">
      {consigner}
      {rechercher}
      <button
        type="button"
        onClick={onCreer}
        aria-haspopup="dialog"
        aria-keyshortcuts="N"
        aria-label="Ajouter"
        title="Ajouter un contact, une tâche, un bien… (N)"
        className={`col-span-2 flex min-h-11 items-center justify-center rounded-lg text-sur-inverse ring-1 ring-sur-inverse-doux/40 ring-inset hover:bg-inverse-creux pointer-fine:min-h-8 ${CONTOUR} ${MASQUE_EN_LECTURE_SEULE}`}
      >
        <Icone nom="ajouter" className="size-4" />
      </button>
    </div>
  )
}

/**
 * Le volet qui s'ouvre à droite d'une colonne étroite, en face du bouton touché. Il se
 * referme avec Échap, d'un toucher à côté ou quand la page change.
 */
function VoletColonne({
  titre,
  ancre,
  gauche,
  onFermer,
  children,
}: {
  titre: string
  ancre: number
  gauche: string
  onFermer: () => void
  children: ReactNode
}) {
  const volet = useRef<HTMLDivElement>(null)
  const fleche = useRef<HTMLDivElement>(null)

  // Aligné en face du bouton, sans dépasser le bas de l'écran.
  useLayoutEffect(() => {
    const element = volet.current
    if (element === null) return
    const haut = Math.max(12, Math.min(ancre - 8, window.innerHeight - element.offsetHeight - 14))
    element.style.top = `${haut}px`
    if (fleche.current !== null) {
      fleche.current.style.top = `${Math.max(14, Math.min(ancre - haut + 6, element.offsetHeight - 24))}px`
    }
  })

  return (
    <div
      ref={volet}
      role="dialog"
      aria-label={titre}
      style={{ top: Math.max(12, ancre - 8) }}
      className={`absolute z-40 w-72 rounded-xl bg-inverse p-2.5 text-sur-inverse shadow-2xl ring-1 ring-sur-inverse/10 motion-safe:animate-volet-entree ${gauche}`}
    >
      <div
        ref={fleche}
        aria-hidden="true"
        className="absolute -left-1 size-2.5 rotate-45 border-b border-l border-sur-inverse/15 bg-inverse"
      />
      <div className="mb-1.5 flex items-center justify-between border-b border-sur-inverse/10 pr-0.5 pb-1.5 pl-2">
        <p className="text-xs font-bold tracking-wider text-sur-inverse-doux uppercase">{titre}</p>
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer"
          className={`flex size-11 items-center justify-center rounded-lg text-sur-inverse-doux ${SURVOL} ${CONTOUR} pointer-fine:size-7`}
        >
          <Icone nom="fermer" className="size-3.5" />
        </button>
      </div>
      {children}
    </div>
  )
}

/**
 * La colonne fixe de l'ordinateur et de la tablette tenue en largeur (1024 px et plus), en
 * trois états qu'un seul bouton fait défiler : ouverte (256 px : Aujourd'hui et Tâches côte à
 * côte, les favoris et les quatre familles, les fiches récentes), réduite (152 px : les noms
 * courts, chaque famille ouvre un volet en face d'elle) et minimale (68 px : des dessins, la
 * bascule favoris ou famille, « Ajouter » sous la recherche, le compte et Réglages en bas). L'état et les favoris sont
 * gardés sur l'appareil (`memoire-colonne.ts`). La page, à côté, est seule à défiler (règle 1).
 */
export default function ColonneNavigation({
  pastilles,
  recentes,
  rechercheOuverte,
  onRechercher,
  onConsigner,
  onCreer,
  compte,
}: Props) {
  const { pathname } = useLocation()
  const { taille, favoris } = useMemoireColonne()
  const active = entreeActive(pathname)
  const familleActive = familleDeLEntree(active)
  const epinglees = entreesFavorites(favoris)
  const hote = useRef<HTMLDivElement>(null)
  // Le fond de l'entrée active glisse vers la nouvelle : sur le lien, ou sur sa ligne.
  useGlissementActif(hote, `${pathname}|${taille}`, 'li.bg-inverse-creux, a.bg-inverse-creux')

  // Ce que la colonne ouverte liste : les favoris, ou une famille. Au départ, la famille de la
  // page en cours quand elle n'est pas épinglée, pour qu'on la voie.
  const [mode, setMode] = useState<string>(() =>
    familleActive !== null && !favoris.includes(active?.chemin ?? '')
      ? nomFamille(familleActive)
      : 'favoris',
  )
  // La famille que la colonne minimale montre en mode « module ».
  const [pole, setPole] = useState<string>(
    nomFamille(familleActive ?? FAMILLES[0] ?? { nom: '', entrees: [] }),
  )
  const [modeMini, setModeMini] = useState<'favoris' | 'module'>('module')
  const [volet, setVolet] = useState<Volet | null>(null)

  // Une nouvelle page : le volet se referme, et la colonne minimale suit la famille de la page.
  const [page, setPage] = useState(pathname)
  if (page !== pathname) {
    setPage(pathname)
    setVolet(null)
    if (familleActive !== null) setPole(nomFamille(familleActive))
  }
  // Changer de taille referme aussi le volet.
  const [tailleVue, setTailleVue] = useState(taille)
  if (tailleVue !== taille) {
    setTailleVue(taille)
    setVolet(null)
  }

  // Échap ou un toucher hors de la colonne ferment le volet.
  const voletOuvert = volet !== null
  useEffect(() => {
    if (!voletOuvert) return
    const fermerSurEchap = (evenement: KeyboardEvent) => {
      if (evenement.key === 'Escape') setVolet(null)
    }
    const fermerAilleurs = (evenement: PointerEvent) => {
      if (evenement.target instanceof Node && !hote.current?.contains(evenement.target)) {
        setVolet(null)
      }
    }
    document.addEventListener('keydown', fermerSurEchap)
    document.addEventListener('pointerdown', fermerAilleurs)
    return () => {
      document.removeEventListener('keydown', fermerSurEchap)
      document.removeEventListener('pointerdown', fermerAilleurs)
    }
  }, [voletOuvert])

  /** Ouvre le volet en face du bouton touché, ou le referme si c'est déjà le sien. */
  function basculerVolet(type: Volet['type'], declencheur: HTMLElement, nom?: string) {
    if (volet?.type === type && volet.nom === nom) {
      setVolet(null)
      return
    }
    const haut = hote.current?.getBoundingClientRect().top ?? 0
    setVolet({ type, nom, ancre: Math.round(declencheur.getBoundingClientRect().top - haut) })
  }

  const familleMode = FAMILLES.find((famille) => famille.nom === mode)
  const famillePole = FAMILLES.find((famille) => famille.nom === pole) ?? FAMILLES[0]
  const modeFavoris = mode === 'favoris' || familleMode === undefined
  const largeur = taille === 'ouvert' ? 'w-64' : taille === 'reduit' ? 'w-38' : 'w-17'

  const entreeQuotidien = (entree: EntreeNavigation) => ({
    entree,
    active: entree === active,
    pastille: pastilleDe(pastilles, entree),
  })

  return (
    <div ref={hote} className="relative hidden shrink-0 lg:flex">
      <nav
        aria-label="Navigation principale"
        className={`flex min-h-0 flex-col bg-inverse pt-3 text-sur-inverse ${largeur} ${
          taille === 'minimum' ? 'items-center' : ''
        }`}
      >
        {/* En-tête : le nom, la recherche (colonne ouverte) et le bouton des trois états.
            Colonne minimale : le dessin seul, qui mène à Aujourd'hui (le bouton est au pied). */}
        <div
          className={`mb-2.5 flex items-center justify-between gap-1.5 ${
            taille === 'ouvert' ? 'px-3.5' : taille === 'reduit' ? 'px-2.5' : 'w-full px-1.5'
          }`}
        >
          {taille === 'minimum' ? (
            <LogoAccueil />
          ) : (
            <>
              <p className="flex min-w-0 items-center gap-2">
                <Logo taille={taille === 'ouvert' ? 24 : 22} />
                <span
                  className={`truncate font-titre font-extrabold tracking-tight ${taille === 'ouvert' ? 'text-base' : 'text-xs'}`}
                >
                  ImmoCRM
                </span>
              </p>
              <div className="flex items-center gap-1">
                {taille === 'ouvert' && (
                  <button
                    type="button"
                    onClick={(evenement) => onRechercher(evenement.currentTarget)}
                    aria-haspopup="dialog"
                    aria-expanded={rechercheOuverte}
                    aria-keyshortcuts="/ Control+K Meta+K"
                    aria-label="Rechercher"
                    title={`Rechercher (${rappelRecherche()})`}
                    className={`flex min-h-11 items-center gap-1 rounded-lg bg-inverse-creux px-2 text-mini font-medium text-sur-inverse-doux hover:text-sur-inverse pointer-fine:min-h-7 ${CONTOUR}`}
                  >
                    <Icone nom="recherche" className="size-3.5" />
                    <kbd aria-hidden="true" className="font-sans">
                      {rappelRecherche()}
                    </kbd>
                  </button>
                )}
                <BoutonCycle taille={taille} petit={taille !== 'ouvert'} />
              </div>
            </>
          )}
        </div>

        <Actions
          taille={taille}
          onConsigner={onConsigner}
          onCreer={onCreer}
          onRechercher={onRechercher}
          rechercheOuverte={rechercheOuverte}
        />

        {/*
          « relative » : les textes réservés aux lecteurs d'écran (« sr-only », en absolu) restent
          dans ce milieu qui défile, au lieu d'allonger tout le document (second défilement).
        */}
        <div
          className={`relative mt-2.5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-2 ${
            taille === 'ouvert'
              ? 'px-3'
              : taille === 'reduit'
                ? 'px-2.5'
                : 'w-full items-center gap-1.5 px-1.5 pt-0.5'
          }`}
        >
          {taille === 'ouvert' && (
            <>
              <ul className="grid grid-cols-2 gap-1.5">
                {QUOTIDIEN.map((entree) => {
                  const { active: estActive, pastille } = entreeQuotidien(entree)
                  return (
                    <li key={entree.chemin}>
                      <Link
                        to={pastille?.vers ?? entree.chemin}
                        aria-current={estActive ? 'page' : undefined}
                        aria-label={nomLu(entree, pastille)}
                        className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold pointer-fine:min-h-8 ${CONTOUR} ${
                          estActive
                            ? 'bg-inverse-creux text-sur-inverse'
                            : `bg-sur-inverse/5 text-sur-inverse-doux ${SURVOL}`
                        }`}
                      >
                        <Icone nom={entree.icone} className="size-3.5" />
                        <span className="truncate">{nomCourt(entree)}</span>
                        {pastille !== undefined && <Pastille pastille={pastille} />}
                      </Link>
                    </li>
                  )
                })}
              </ul>

              <div
                role="group"
                aria-label="Domaines"
                className="flex flex-col gap-1 rounded-xl bg-black/20 p-1"
              >
                <button
                  type="button"
                  aria-pressed={modeFavoris}
                  onClick={() => setMode('favoris')}
                  className={`flex min-h-11 items-center justify-between gap-1.5 rounded-lg px-2.5 text-mini font-semibold pointer-fine:min-h-7 ${CONTOUR} ${
                    modeFavoris ? 'bg-accent text-sur-plein' : `text-sur-inverse-doux ${SURVOL}`
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Icone
                      nom="etoile"
                      plein
                      className={`size-3.5 ${modeFavoris ? '' : 'text-favori'}`}
                    />
                    Mes favoris
                  </span>
                  <span className="text-micro opacity-80">{epinglees.length}</span>
                </button>
                <div className="grid grid-cols-2 gap-1">
                  {FAMILLES.map((famille) => {
                    const nom = nomFamille(famille)
                    const choisie = !modeFavoris && mode === nom
                    return (
                      <button
                        key={nom}
                        type="button"
                        aria-pressed={choisie}
                        onClick={() => {
                          setMode(nom)
                          setPole(nom)
                        }}
                        className={`flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg px-2 text-mini font-semibold pointer-fine:min-h-7 ${CONTOUR} ${
                          choisie ? 'bg-accent text-sur-plein' : `text-sur-inverse-doux ${SURVOL}`
                        }`}
                      >
                        {famille.icone !== undefined && (
                          <Icone nom={famille.icone} className="size-3.5" />
                        )}
                        <span className="truncate">{famille.court ?? nom}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <section aria-labelledby="titre-liste-colonne">
                <h2
                  id="titre-liste-colonne"
                  className="px-2 pb-1 text-micro font-bold tracking-wider text-sur-inverse-doux uppercase"
                >
                  {modeFavoris
                    ? 'Accès rapides épinglés'
                    : nomFamille(familleMode ?? { nom: '', entrees: [] })}
                </h2>
                <ul className="flex flex-col gap-0.5">
                  {(modeFavoris ? epinglees : (familleMode?.entrees ?? [])).map((entree) => (
                    <LigneEntree
                      key={entree.chemin}
                      entree={entree}
                      active={entree === active}
                      pastille={pastilleDe(pastilles, entree)}
                      epinglee={favoris.includes(entree.chemin)}
                    />
                  ))}
                  {modeFavoris && epinglees.length === 0 && (
                    <li className="px-2 py-1 text-xs text-sur-inverse-doux">
                      Ouvrez un domaine et touchez l’étoile pour épingler vos pages.
                    </li>
                  )}
                </ul>
              </section>

              {recentes.length > 0 && (
                <section
                  aria-labelledby="titre-recentes-colonne"
                  className="border-t border-sur-inverse/10 pt-2"
                >
                  <h2
                    id="titre-recentes-colonne"
                    className="px-2 pb-1 text-micro font-bold tracking-wider text-sur-inverse-doux uppercase"
                  >
                    Consultés récemment
                  </h2>
                  <ul className="flex flex-col gap-0.5">
                    {recentes.map((recente) => (
                      <LigneRecente
                        key={recente.cle}
                        recente={recente}
                        ouverte={pathname === recente.adresse}
                      />
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          {taille === 'reduit' && (
            <>
              <ul className="flex flex-col gap-0.5">
                {QUOTIDIEN.map((entree) => {
                  const { active: estActive, pastille } = entreeQuotidien(entree)
                  return (
                    <li key={entree.chemin}>
                      <Link
                        to={pastille?.vers ?? entree.chemin}
                        aria-current={estActive ? 'page' : undefined}
                        aria-label={nomLu(entree, pastille)}
                        className={`flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs pointer-fine:min-h-8 ${CONTOUR} ${
                          estActive
                            ? 'bg-inverse-creux font-semibold text-sur-inverse'
                            : `font-medium text-sur-inverse-doux ${SURVOL}`
                        }`}
                      >
                        <Icone nom={entree.icone} className="size-3.5" />
                        <span className="min-w-0 flex-1 truncate">{nomCourt(entree)}</span>
                        {pastille !== undefined && <Pastille pastille={pastille} />}
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <div className="flex flex-col gap-0.5 border-t border-sur-inverse/10 pt-2">
                <BoutonVolet
                  ouvert={volet?.type === 'favoris'}
                  onClick={(declencheur) => basculerVolet('favoris', declencheur)}
                  icone={<Icone nom="etoile" plein className="size-3.5 text-favori" />}
                  nom="Favoris"
                />
                {FAMILLES.map((famille) => (
                  <BoutonVolet
                    key={nomFamille(famille)}
                    ouvert={volet?.type === 'famille' && volet.nom === nomFamille(famille)}
                    onClick={(declencheur) =>
                      basculerVolet('famille', declencheur, nomFamille(famille))
                    }
                    icone={
                      famille.icone === undefined ? null : (
                        <Icone nom={famille.icone} className="size-3.5" />
                      )
                    }
                    nom={famille.court ?? nomFamille(famille)}
                    allume={famille === familleActive}
                  />
                ))}
                <div className="mt-1 border-t border-sur-inverse/10 pt-1.5">
                  <BoutonVolet
                    ouvert={volet?.type === 'recentes'}
                    onClick={(declencheur) => basculerVolet('recentes', declencheur)}
                    icone={<Icone nom="horloge" className="size-3.5" />}
                    nom="Récents"
                  />
                </div>
              </div>
            </>
          )}

          {taille === 'minimum' && (
            <>
              <ul className="grid w-full grid-cols-2 gap-1 border-b border-sur-inverse/10 pb-1.5">
                {QUOTIDIEN.map((entree) => {
                  const { active: estActive, pastille } = entreeQuotidien(entree)
                  return (
                    <li key={entree.chemin}>
                      <Link
                        to={pastille?.vers ?? entree.chemin}
                        aria-current={estActive ? 'page' : undefined}
                        aria-label={nomLu(entree, pastille) ?? entree.libelle}
                        title={entree.libelle}
                        className={`relative flex min-h-11 items-center justify-center rounded-lg pointer-fine:min-h-8 ${CONTOUR} ${
                          estActive
                            ? 'bg-inverse-creux text-sur-inverse'
                            : `text-sur-inverse-doux ${SURVOL}`
                        }`}
                      >
                        <Icone nom={entree.icone} className="size-4" />
                        {pastille !== undefined && <Pastille pastille={pastille} coin />}
                      </Link>
                    </li>
                  )
                })}
              </ul>

              <div
                role="group"
                aria-label="Afficher les favoris ou une famille"
                className="grid w-full grid-cols-2 gap-0.5 rounded-lg bg-black/20 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={modeMini === 'favoris'}
                  title="Afficher mes favoris dans la barre"
                  aria-label="Afficher mes favoris dans la barre"
                  onClick={() => setModeMini('favoris')}
                  className={`flex min-h-11 items-center justify-center rounded-md pointer-fine:min-h-7 ${CONTOUR} ${
                    modeMini === 'favoris' ? 'bg-accent text-sur-plein' : 'text-favori'
                  }`}
                >
                  <Icone nom="etoile" plein className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-expanded={volet?.type === 'modules'}
                  aria-pressed={modeMini === 'module'}
                  title="Choisir une famille"
                  aria-label="Choisir une famille"
                  onClick={(evenement) => basculerVolet('modules', evenement.currentTarget)}
                  className={`flex min-h-11 items-center justify-center rounded-md pointer-fine:min-h-7 ${CONTOUR} ${
                    modeMini === 'module' ? 'bg-accent text-sur-plein' : 'text-sur-inverse-doux'
                  }`}
                >
                  <Icone nom="grille" className="size-3.5" />
                </button>
              </div>

              <p
                className={`max-w-full truncate text-[0.53rem] font-bold tracking-wider uppercase ${
                  modeMini === 'favoris' ? 'text-favori' : 'text-sur-inverse-doux'
                }`}
              >
                {modeMini === 'favoris' ? 'Favoris' : (famillePole?.court ?? '')}
              </p>

              <ul className="flex w-full flex-col gap-0.5">
                {(modeMini === 'favoris' ? epinglees : (famillePole?.entrees ?? [])).map(
                  (entree) => {
                    const estActive = entree === active
                    return (
                      <li key={entree.chemin}>
                        <Link
                          to={entree.chemin}
                          title={entree.libelle}
                          aria-current={estActive ? 'page' : undefined}
                          className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1 pointer-fine:min-h-10 ${CONTOUR} ${
                            estActive
                              ? 'bg-inverse-creux text-sur-inverse'
                              : `text-sur-inverse-doux ${SURVOL}`
                          }`}
                        >
                          <Icone nom={entree.icone} className="size-4" />
                          <span className="max-w-full truncate text-[0.56rem] leading-tight font-semibold">
                            {nomCourt(entree)}
                          </span>
                        </Link>
                      </li>
                    )
                  },
                )}
                {modeMini === 'favoris' && epinglees.length === 0 && (
                  <li className="px-0.5 text-center text-[0.56rem] text-sur-inverse-doux">
                    Aucun favori
                  </li>
                )}
              </ul>
            </>
          )}
        </div>

        {/* Pied : « Récents » et la taille du menu (colonne minimale), puis le compte et Réglages. */}
        <div
          className={`flex flex-col gap-1.5 border-t border-sur-inverse/10 pt-2.5 pb-3 ${
            taille === 'ouvert'
              ? 'px-3'
              : taille === 'reduit'
                ? 'px-2.5'
                : 'w-full items-center px-1.5'
          }`}
        >
          {taille === 'minimum' && (
            <>
              <button
                type="button"
                aria-expanded={volet?.type === 'recentes'}
                aria-haspopup="dialog"
                title="Consultés récemment"
                onClick={(evenement) => basculerVolet('recentes', evenement.currentTarget)}
                className={`flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg pointer-fine:min-h-10 ${CONTOUR} ${
                  volet?.type === 'recentes'
                    ? 'bg-accent text-sur-plein'
                    : `text-sur-inverse-doux ${SURVOL}`
                }`}
              >
                <Icone nom="horloge" className="size-4" />
                <span className="text-[0.56rem] leading-tight font-semibold">Récents</span>
              </button>
              <BoutonCycle taille={taille} petit />
            </>
          )}
          {/* Colonne minimale : les initiales et Réglages côte à côte, tout en bas. */}
          <div
            className={`flex items-center gap-1 ${taille === 'minimum' ? 'w-full' : 'justify-between'}`}
          >
            <div className="min-w-0 flex-1">{compte(taille)}</div>
            <Link
              to={ENTREE_REGLAGES.chemin}
              aria-current={active === ENTREE_REGLAGES ? 'page' : undefined}
              aria-label={ENTREE_REGLAGES.libelle}
              title={ENTREE_REGLAGES.libelle}
              className={`flex items-center justify-center rounded-lg ${CONTOUR} ${
                taille === 'minimum'
                  ? 'min-h-11 flex-1 pointer-fine:min-h-8'
                  : 'size-11 shrink-0 pointer-fine:size-8'
              } ${
                active === ENTREE_REGLAGES
                  ? 'bg-inverse-creux text-sur-inverse'
                  : `text-sur-inverse-doux ${SURVOL}`
              }`}
            >
              <Icone nom="reglages" className="size-4" />
            </Link>
          </div>
        </div>
      </nav>

      {volet !== null && taille !== 'ouvert' && (
        <VoletColonne
          titre={titreVolet(volet)}
          ancre={volet.ancre}
          gauche={taille === 'reduit' ? 'left-40' : 'left-[4.75rem]'}
          onFermer={() => setVolet(null)}
        >
          {volet.type === 'favoris' && (
            <ul className="flex flex-col gap-0.5">
              {epinglees.map((entree) => (
                <LigneEntree
                  key={entree.chemin}
                  entree={entree}
                  active={entree === active}
                  pastille={pastilleDe(pastilles, entree)}
                  epinglee
                />
              ))}
              {epinglees.length === 0 && (
                <li className="px-2 py-1 text-xs text-sur-inverse-doux">Aucun favori épinglé.</li>
              )}
            </ul>
          )}
          {volet.type === 'famille' && (
            <ul className="flex flex-col gap-0.5">
              {(FAMILLES.find((famille) => famille.nom === volet.nom)?.entrees ?? []).map(
                (entree) => (
                  <LigneEntree
                    key={entree.chemin}
                    entree={entree}
                    active={entree === active}
                    pastille={pastilleDe(pastilles, entree)}
                    epinglee={favoris.includes(entree.chemin)}
                    avecDescription
                  />
                ),
              )}
            </ul>
          )}
          {volet.type === 'modules' && (
            <ul className="flex flex-col gap-1">
              {FAMILLES.map((famille) => {
                const nom = nomFamille(famille)
                const choisie = modeMini === 'module' && pole === nom
                return (
                  <li key={nom}>
                    <button
                      type="button"
                      aria-pressed={choisie}
                      onClick={() => {
                        setPole(nom)
                        setModeMini('module')
                        setVolet(null)
                      }}
                      className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left ${CONTOUR} ${
                        choisie ? 'bg-accent text-sur-plein' : `text-sur-inverse-doux ${SURVOL}`
                      }`}
                    >
                      {famille.icone !== undefined && (
                        <Icone nom={famille.icone} className="size-4" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-xs font-bold ${choisie ? '' : 'text-sur-inverse'}`}
                        >
                          {nom}
                        </span>
                        <span className="block truncate text-mini font-normal">
                          {famille.entrees.map(nomCourt).join(' · ')}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {volet.type === 'recentes' && (
            <ul className="flex flex-col gap-0.5">
              {recentes.map((recente) => (
                <LigneRecente
                  key={recente.cle}
                  recente={recente}
                  ouverte={pathname === recente.adresse}
                  avecGenre
                />
              ))}
              {recentes.length === 0 && (
                <li className="px-2 py-1 text-xs text-sur-inverse-doux">
                  Aucune fiche consultée pour l’instant.
                </li>
              )}
            </ul>
          )}
        </VoletColonne>
      )}
    </div>
  )
}

function titreVolet(volet: Volet): string {
  if (volet.type === 'favoris') return 'Mes favoris'
  if (volet.type === 'modules') return 'Choisir une famille'
  if (volet.type === 'recentes') return 'Consultés récemment'
  return volet.nom ?? ''
}

/** Un bouton de la colonne réduite : son nom, une flèche, et le volet qu'il ouvre. */
function BoutonVolet({
  ouvert,
  onClick,
  icone,
  nom,
  allume = false,
}: {
  ouvert: boolean
  onClick: (declencheur: HTMLElement) => void
  icone: ReactNode
  nom: string
  /** La page en cours est dans ce volet. */
  allume?: boolean
}) {
  return (
    <button
      type="button"
      aria-expanded={ouvert}
      aria-haspopup="dialog"
      onClick={(evenement) => onClick(evenement.currentTarget)}
      className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-xs pointer-fine:min-h-8 ${CONTOUR} ${
        ouvert
          ? 'bg-accent font-semibold text-sur-plein'
          : allume
            ? 'bg-inverse-creux font-semibold text-sur-inverse'
            : `font-medium text-sur-inverse-doux ${SURVOL}`
      }`}
    >
      {icone}
      <span className="min-w-0 flex-1 truncate">{nom}</span>
      <Icone nom="chevron" className="size-3.5" />
    </button>
  )
}
