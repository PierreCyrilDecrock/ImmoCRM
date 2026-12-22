import { useEffect, useId, useRef, type CSSProperties } from 'react'
import Icone, { type NomIcone } from '../../components/Icone'
import { useSortieFenetre } from '../../components/sorties'
import { rappelRecherche } from '../../lib/clavier'
import { CREATIONS, type Creation } from './raccourcis'

type Props = {
  onChoisir: (creation: Creation) => void
  onFermer: () => void
}

const LIBELLES: Record<Creation, { libelle: string; detail?: string; icone: NomIcone }> = {
  activite: { libelle: 'Consigner un échange', icone: 'modifier' },
  contact: { libelle: 'Nouveau contact', detail: 'Prénom, téléphone, source', icone: 'contacts' },
  demande: {
    libelle: 'Nouvelle demande entrante',
    detail: 'Un acquéreur appelle ou écrit',
    icone: 'nouveaute',
  },
  tache: { libelle: 'Nouvelle tâche ou rendez-vous', icone: 'taches' },
  bien: { libelle: 'Nouveau bien', detail: 'Adresse et type', icone: 'biens' },
  depense: { libelle: 'Nouvelle dépense', detail: 'Montant, catégorie, ticket', icone: 'euro' },
  projetVendeur: { libelle: 'Nouveau projet vendeur', icone: 'pipelines' },
}

/**
 * Le menu Créer (étape H.3, maquette q04), ouvert par N, « + Créer » de la colonne ou le « + »
 * du téléphone : Consigner un échange, puis les six créations, chacune avec sa touche. Sur
 * téléphone, il monte du bas de l'écran, sous le pouce ; sur tablette, il s'ouvre près du
 * « + », en bas à droite ; sur ordinateur, près de « + Créer », en haut de la colonne. Les
 * fiches consultées récemment sont passées dans la recherche ⌘K (champ vide).
 */
export default function MenuCreation({ onChoisir, onFermer }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const idTitre = useId()
  const sortie = useSortieFenetre(768)

  // ↑ ↓ passent d'une création à l'autre, en repartant de l'autre bout.
  function surFleche(touche: string, depuis: HTMLElement) {
    if (touche !== 'ArrowDown' && touche !== 'ArrowUp') return
    const boutons = [...(dialogue.current?.querySelectorAll<HTMLElement>('[data-creation]') ?? [])]
    const rang = boutons.indexOf(depuis)
    const suivant =
      boutons[(rang + (touche === 'ArrowDown' ? 1 : -1) + boutons.length) % boutons.length]
    suivant?.focus()
  }

  useEffect(() => {
    const element = dialogue.current
    if (element !== null && !element.open) element.showModal()
    // Le curseur va sur la première création, pour les flèches et « Entrée ».
    element?.querySelector<HTMLElement>('[data-creation]')?.focus()
  }, [])

  return (
    <dialog
      ref={dialogue}
      aria-labelledby={idTitre}
      data-menu-creation=""
      onCancel={(evenement) => {
        evenement.preventDefault()
        onFermer()
      }}
      onClick={(evenement) => {
        if (evenement.target === evenement.currentTarget) onFermer()
      }}
      className="fenetre m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-surface text-encre backdrop:bg-black/40 backdrop:backdrop-blur-[2px] md:mr-8 md:mb-8 md:ml-auto md:w-96 md:rounded-3xl lg:mt-36 lg:mr-auto lg:mb-auto lg:ml-68 lg:w-[23.75rem] md:shadow-2xl md:ring-1 md:ring-bord"
    >
      <div
        ref={sortie}
        className="flex flex-col gap-1 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-4"
      >
        <header className="flex items-center gap-2 pb-1 pl-2">
          <h2 id={idTitre} className="min-w-0 flex-1 font-titre text-lg font-bold">
            Créer
          </h2>
          <kbd className="hidden rounded-md px-1.5 py-0.5 font-sans text-xs text-encre-douce ring-1 ring-bord-fort lg:inline">
            N
          </kbd>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="flex size-11 items-center justify-center rounded-lg text-encre-douce hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
          >
            <Icone nom="fermer" />
          </button>
        </header>

        <ul className="flex flex-col gap-0.5">
          {CREATIONS.map(({ creation, touche }, rang) => {
            const { libelle, detail, icone } = LIBELLES[creation]
            return (
              <li key={creation} style={{ '--rang': rang } as CSSProperties}>
                <button
                  type="button"
                  data-creation={creation}
                  onClick={() => onChoisir(creation)}
                  onKeyDown={(evenement) => surFleche(evenement.key, evenement.currentTarget)}
                  aria-keyshortcuts={creation === 'activite' ? `${touche} A` : touche}
                  className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-creux focus-visible:bg-creux focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-doux text-accent-fort lg:hidden">
                    <Icone nom={icone} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-encre">{libelle}</span>
                    {detail !== undefined && (
                      <span className="block truncate text-sm text-encre-douce">{detail}</span>
                    )}
                  </span>
                  <kbd className="hidden rounded-md px-1.5 py-0.5 font-sans text-xs text-encre-douce ring-1 ring-bord-fort lg:inline">
                    {touche}
                  </kbd>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="hidden px-2.5 pt-2 text-sm text-encre-douce lg:block">
          <kbd className="font-sans font-semibold">/</kbd> ou{' '}
          <kbd className="font-sans font-semibold">{rappelRecherche()}</kbd> : rechercher.
        </p>
      </div>
    </dialog>
  )
}
