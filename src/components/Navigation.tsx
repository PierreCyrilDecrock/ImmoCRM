import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ENTREE_REGLAGES,
  ENTREES_BARRE_DU_BAS,
  FAMILLES_NAVIGATION,
  entreeActive,
  menuActif,
  type EntreeNavigation,
} from '../lib/navigation'
import { familleDeLEntree } from '../lib/navigation-repli'
import FeuilleMenu from './FeuilleMenu'
import Icone from './Icone'
import ZoneRepliable from './ZoneRepliable'

/**
 * Pastille d'une entrée : le texte affiché (« 3 », « 9+ ») et ce qu'entendent les lecteurs
 * d'écran ; `vers` : tant qu'elle est là, l'entrée mène à ce qu'elle compte (la pastille
 * d'Aujourd'hui ouvre l'onglet Alertes, étape H.5).
 */
export type PastilleEntree = { texte: string; annonce: string; vers?: string }

type Pastilles = Readonly<Partial<Record<string, PastilleEntree>>>

type Props = {
  /**
   * Haut de la colonne, sous le nom (ordinateur) : « Rechercher ⌘K », puis « Consigner » et
   * « + Créer ».
   */
  haut?: ReactNode
  /** Bloc placé sous les familles (ordinateur) : les fiches consultées récemment. */
  suite?: ReactNode
  /** Bas de la colonne, sous Réglages (ordinateur) : l'utilisateur, l'état, la version. */
  pied?: ReactNode
  /** Bas de la feuille « Menu » (téléphone, tablette en hauteur) : la version. */
  piedMenu?: ReactNode
  /** Pastilles des entrées, rangées par adresse (`/taches` : les tâches en retard). */
  pastilles?: Pastilles
  /** Sur téléphone, une fiche montre sa barre d'actions à la place de la barre du bas. */
  cacheeSurTelephone?: boolean
}

/** Classe du contour du clavier, lisible sur le fond sombre de la colonne. */
const CONTOUR_SOMBRE =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sur-inverse'

/** Une entrée de la colonne de l'ordinateur : dessin, libellé, pastille au bout de la ligne. */
function EntreeColonne({
  entree,
  active,
  pastille,
}: {
  entree: EntreeNavigation
  active: boolean
  pastille: PastilleEntree | undefined
}) {
  return (
    <li>
      <Link
        to={pastille?.vers ?? entree.chemin}
        aria-current={active ? 'page' : undefined}
        // Lu d'un seul tenant : « Tâches et agenda, 3 en retard ».
        aria-label={pastille === undefined ? undefined : `${entree.libelle}, ${pastille.annonce}`}
        className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm pointer-fine:min-h-9 ${CONTOUR_SOMBRE} ${
          active
            ? 'bg-inverse-creux font-semibold text-sur-inverse'
            : 'font-medium text-sur-inverse-doux hover:bg-inverse-creux hover:text-sur-inverse'
        }`}
      >
        <Icone nom={entree.icone} className="size-5" />
        <span className="min-w-0 flex-1 truncate">{entree.libelle}</span>
        {pastille !== undefined && (
          <span
            aria-hidden="true"
            className="flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-xs font-semibold text-sur-plein tabular-nums"
          >
            {pastille.texte}
          </span>
        )}
      </Link>
    </li>
  )
}

/**
 * Colonne fixe de l'ordinateur et de la tablette tenue en largeur (1024 px et plus ; maquette
 * Nav) : le nom, la recherche, « Consigner » et « + Créer », puis Aujourd'hui et Tâches et
 * agenda, les quatre familles et « Consultés récemment », zones repliables dont l'état est gardé
 * sur l'appareil — ce milieu défile seul si la colonne reste trop haute pour l'écran —, enfin
 * Réglages, l'utilisateur et l'état des enregistrements.
 * La page, à côté, est seule à défiler (règle 1).
 */
function Colonne({
  haut,
  suite,
  pied,
  pastilles,
  active,
}: Omit<Props, 'piedMenu' | 'cacheeSurTelephone'> & {
  pastilles: Pastilles
  active: EntreeNavigation | null
}) {
  // La famille de la page en cours s'affiche ouverte, même repliée sur l'appareil.
  const familleActive = familleDeLEntree(active)

  return (
    <nav
      aria-label="Navigation principale"
      className="hidden w-64 shrink-0 flex-col gap-4 bg-inverse pt-5 text-sur-inverse lg:flex"
    >
      <p className="flex items-center gap-2.5 px-5">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-8" />
        <span className="font-titre text-base font-extrabold tracking-tight">ImmoCRM</span>
      </p>
      {haut !== undefined && <div className="flex flex-col gap-2 px-3.5">{haut}</div>}
      {/*
        « relative » : les textes réservés aux lecteurs d'écran (« sr-only », placés en absolu,
        comme le genre des fiches récentes) restent dans ce milieu qui défile. Sans lui, ils se
        rangeaient par rapport à l'écran entier et, une fois la colonne plus haute que l'écran,
        allongeaient tout le document : second défilement et grand vide sous l'application.
      */}
      <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3.5 pb-4">
        {FAMILLES_NAVIGATION.map((famille) => {
          const entrees = (
            <ul className="flex flex-col gap-0.5">
              {famille.entrees.map((entree) => (
                <EntreeColonne
                  key={entree.chemin}
                  entree={entree}
                  active={entree === active}
                  pastille={pastilles[entree.chemin]}
                />
              ))}
            </ul>
          )
          // Le quotidien (Aujourd'hui, Tâches et agenda) reste toujours visible.
          return famille.nom === null ? (
            <div key="quotidien">{entrees}</div>
          ) : (
            <ZoneRepliable
              key={famille.nom}
              nom={famille.nom}
              active={famille.nom === familleActive}
            >
              {entrees}
            </ZoneRepliable>
          )
        })}
        {suite}
      </div>
      <div className="flex flex-col gap-2 border-t border-inverse-creux px-3.5 pt-3 pb-4">
        <ul>
          <EntreeColonne
            entree={ENTREE_REGLAGES}
            active={active === ENTREE_REGLAGES}
            pastille={undefined}
          />
        </ul>
        {pied}
      </div>
    </nav>
  )
}

/** Une case de la barre du bas : le dessin, la pastille sur son coin, le libellé dessous. */
function CaseBarre({
  libelle,
  icone,
  active,
  pastille,
}: {
  libelle: string
  icone: EntreeNavigation['icone']
  active: boolean
  pastille: PastilleEntree | undefined
}) {
  return (
    <>
      <span
        className={`relative flex h-7 w-12 items-center justify-center rounded-full ${
          active ? 'bg-accent-doux text-accent-fort' : ''
        }`}
      >
        <Icone nom={icone} className="size-[1.375rem]" />
        {pastille !== undefined && (
          // Le nombre (« 3 », « 9+ ») sur le coin du dessin, posé en absolu : la barre garde
          // sa hauteur.
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-danger px-1 text-mini leading-none font-semibold text-sur-plein tabular-nums ring-2 ring-surface"
          >
            {pastille.texte}
          </span>
        )}
      </span>
      <span className="max-w-full truncate">
        {libelle}
        {pastille !== undefined && <span className="sr-only">, {pastille.annonce}</span>}
      </span>
    </>
  )
}

const CLASSE_CASE =
  'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-micro tracking-tighter min-[360px]:text-mini min-[360px]:tracking-tight md:text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte'

/**
 * Navigation principale (étape H.2). Sur ordinateur, la colonne fixe des cinq familles
 * (`Colonne`). Sous 1024 px (téléphone, tablette en hauteur), la barre du bas, à portée de
 * pouce : Aujourd'hui, Tâches, Contacts, Biens, et « Menu », qui ouvre une feuille avec toutes
 * les autres entrées, par famille, et Réglages (`FeuilleMenu`). Une pastille (les tâches en
 * retard, les alertes urgentes) est un nombre rouge, plafonné à « 9+ », lu avec l'entrée.
 */
export default function Navigation({
  haut,
  suite,
  pied,
  piedMenu,
  pastilles = {},
  cacheeSurTelephone = false,
}: Props) {
  const { pathname } = useLocation()
  const active = entreeActive(pathname)
  const activeBarre = entreeActive(pathname, ENTREES_BARRE_DU_BAS)
  const [menuOuvert, setMenuOuvert] = useState(false)
  // Une nouvelle page referme la feuille (une entrée vient d'y être touchée).
  const [page, setPage] = useState(pathname)
  if (page !== pathname) {
    setPage(pathname)
    setMenuOuvert(false)
  }

  return (
    <>
      <Colonne haut={haut} suite={suite} pied={pied} pastilles={pastilles} active={active} />
      <nav
        aria-label="Navigation principale"
        className={`order-last ${cacheeSurTelephone ? 'max-md:hidden' : ''} border-t border-bord bg-surface/90 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur-md lg:hidden`}
      >
        <ul className="mx-auto flex max-w-2xl pt-1">
          {ENTREES_BARRE_DU_BAS.map((entree) => {
            const estActive = entree.chemin === activeBarre?.chemin
            const pastille = pastilles[entree.chemin]
            return (
              <li key={entree.chemin} className="min-w-0 flex-1">
                <Link
                  to={pastille?.vers ?? entree.chemin}
                  aria-current={estActive ? 'page' : undefined}
                  className={`${CLASSE_CASE} ${estActive ? 'font-semibold text-encre' : 'font-medium text-encre-douce hover:text-encre'}`}
                >
                  <CaseBarre
                    libelle={entree.libelle}
                    icone={entree.icone}
                    active={estActive}
                    pastille={pastille}
                  />
                </Link>
              </li>
            )
          })}
          <li className="min-w-0 flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={menuOuvert}
              // La page ouverte vient de la feuille : « Menu » s'allume, comme une entrée.
              aria-current={menuActif(pathname) ? 'page' : undefined}
              onClick={() => setMenuOuvert(true)}
              className={`${CLASSE_CASE} ${menuActif(pathname) ? 'font-semibold text-encre' : 'font-medium text-encre-douce hover:text-encre'}`}
            >
              <CaseBarre
                libelle="Menu"
                icone="menu"
                active={menuActif(pathname)}
                pastille={undefined}
              />
            </button>
          </li>
        </ul>
      </nav>
      <FeuilleMenu
        ouverte={menuOuvert}
        onFermer={() => setMenuOuvert(false)}
        active={active}
        pied={piedMenu}
      />
    </>
  )
}
