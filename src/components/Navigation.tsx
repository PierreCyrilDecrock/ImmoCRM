import { useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ENTREES_BARRE_DU_BAS,
  entreeActive,
  menuActif,
  type EntreeNavigation,
} from '../lib/navigation'
import FeuilleMenu from './FeuilleMenu'
import Compteur from './Compteur'
import { useGlissementActif } from './glissement-actif'
import Icone from './Icone'

/**
 * Pastille d'une entrée : le texte affiché (« 3 », « 9+ ») et ce qu'entendent les lecteurs
 * d'écran ; `vers` : tant qu'elle est là, l'entrée mène à ce qu'elle compte (la pastille
 * d'Aujourd'hui ouvre l'onglet Alertes, étape H.5).
 */
export type PastilleEntree = { texte: string; annonce: string; vers?: string }

type Pastilles = Readonly<Partial<Record<string, PastilleEntree>>>

type Props = {
  /**
   * La colonne fixe de l'ordinateur (1024 px et plus), à gauche : `ColonneNavigation`. Sous
   * 1024 px, la barre du bas et la feuille « Menu » la remplacent.
   */
  colonne?: ReactNode
  /** Bas de la feuille « Menu » (téléphone, tablette en hauteur) : la version. */
  piedMenu?: ReactNode
  /** Pastilles des entrées, rangées par adresse (`/taches` : les tâches en retard). */
  pastilles?: Pastilles
  /** Sur téléphone, une fiche montre sa barre d'actions à la place de la barre du bas. */
  cacheeSurTelephone?: boolean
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
        data-fond-actif={active ? '' : undefined}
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
            className="absolute -top-1.5 -right-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-danger px-1 text-mini leading-none font-semibold text-sur-danger tabular-nums ring-2 ring-surface"
          >
            <Compteur valeur={pastille.texte} />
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
 * Navigation principale (étape H.2). Sur ordinateur, la colonne fixe des cinq familles, à trois
 * états (`ColonneNavigation`, étape H.20, donnée par `colonne`). Sous 1024 px (téléphone, tablette en hauteur), la barre du bas, à portée de
 * pouce : Aujourd'hui, Tâches, Contacts, Biens, et « Menu », qui ouvre une feuille avec toutes
 * les autres entrées, par famille, et Réglages (`FeuilleMenu`). Une pastille (les tâches en
 * retard, les alertes urgentes) est un nombre rouge, plafonné à « 9+ », lu avec l'entrée.
 */
export default function Navigation({
  colonne,
  piedMenu,
  pastilles = {},
  cacheeSurTelephone = false,
}: Props) {
  const { pathname } = useLocation()
  const active = entreeActive(pathname)
  const activeBarre = entreeActive(pathname, ENTREES_BARRE_DU_BAS)
  const barre = useRef<HTMLElement>(null)
  useGlissementActif(barre, pathname, '[data-fond-actif]')
  const [menuOuvert, setMenuOuvert] = useState(false)
  // Une nouvelle page referme la feuille (une entrée vient d'y être touchée).
  const [page, setPage] = useState(pathname)
  if (page !== pathname) {
    setPage(pathname)
    setMenuOuvert(false)
  }

  return (
    <>
      {colonne}
      <nav
        ref={barre}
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
