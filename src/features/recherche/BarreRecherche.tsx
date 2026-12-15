import { useRef } from 'react'
import { useLocation } from 'react-router-dom'
import Icone from '../../components/Icone'
import { useRecherchePage } from '../../components/recherche-page'
import { rappelRecherche } from '../../lib/clavier'
import { formeRecherche } from './forme-recherche'

/** `bandeau` : en haut de l'accueil (téléphone, tablette) ; `colonne` : dans la colonne de gauche. */
export type DispositionRecherche = 'bandeau' | 'colonne'

type Props = {
  disposition?: DispositionRecherche
}

/**
 * L'entrée de la recherche ⌘K dans la coquille (étape H.3). Dans la colonne de l'ordinateur,
 * « Rechercher » avec son rappel ⌘K (ou Ctrl K). Sur téléphone et tablette, une seule recherche
 * par écran (étape F.3) : la barre reste en haut de l'accueil, la liste des contacts garde son
 * propre champ, et ailleurs la loupe de la page ouvre la recherche en plein écran. La barre et
 * « Rechercher » ressemblent à un champ, mais ouvrent la fenêtre de recherche.
 */
export default function BarreRecherche({ disposition = 'bandeau' }: Props) {
  const { pathname } = useLocation()
  const { ouvrir, ouverte } = useRecherchePage()
  const bouton = useRef<HTMLButtonElement>(null)

  if (disposition === 'colonne') {
    return (
      <button
        ref={bouton}
        type="button"
        onClick={() => ouvrir(bouton.current)}
        aria-haspopup="dialog"
        aria-expanded={ouverte}
        aria-keyshortcuts="/ Control+K Meta+K"
        className="flex min-h-11 w-full items-center gap-2 rounded-lg bg-inverse-creux px-3 text-sm text-sur-inverse-doux hover:text-sur-inverse focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sur-inverse pointer-fine:min-h-9"
      >
        <Icone nom="recherche" className="size-4" />
        <span className="flex-1 text-left">Rechercher</span>
        <kbd
          aria-hidden="true"
          className="rounded-md px-1 py-px font-sans text-mini font-medium ring-1 ring-sur-inverse-doux/40"
        >
          {rappelRecherche()}
        </kbd>
      </button>
    )
  }

  if (formeRecherche(pathname) !== 'bandeau') return null
  return (
    <div className="border-b border-bord bg-surface">
      <div className="mx-auto w-full max-w-5xl px-4 py-2 md:px-8">
        <button
          ref={bouton}
          type="button"
          onClick={() => ouvrir(bouton.current)}
          aria-haspopup="dialog"
          aria-expanded={ouverte}
          aria-keyshortcuts="/ Control+K Meta+K"
          className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-bord-fort bg-surface px-3 text-base text-encre-douce hover:border-encre-douce focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <Icone nom="recherche" className="size-5" />
          Rechercher un contact, un bien…
        </button>
      </div>
    </div>
  )
}
