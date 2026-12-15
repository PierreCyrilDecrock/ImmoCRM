import { useId, useState, type ReactNode } from 'react'
import Icone from './Icone'
import { choisirRepli, useReplisNavigation } from './replis-navigation'

type Props = {
  /** Le nom de la zone, affiché en titre et gardé sur l'appareil quand elle est repliée. */
  nom: string
  /**
   * La zone contient la page en cours : elle s'affiche ouverte même si elle est repliée sur
   * l'appareil, pour que l'entrée allumée reste visible. Un clic sur le titre la replie quand
   * même, jusqu'au prochain changement de page.
   */
  active?: boolean
  /** Classes de la zone entière (la bordure au-dessus de « Consultés récemment »). */
  className?: string
  /** Les entrées de la zone, cachées quand elle est repliée. */
  children: ReactNode
}

/**
 * Une zone repliable de la colonne de navigation (fond sombre) : le titre est un bouton qui
 * replie ou déplie les entrées, la flèche tourne avec. L'état est gardé sur l'appareil.
 */
export default function ZoneRepliable({ nom, active = false, className = '', children }: Props) {
  const replieeSurLAppareil = useReplisNavigation().includes(nom)
  // Repliée à la main alors qu'elle contient la page en cours ; oublié à la page suivante.
  const [fermeeIci, setFermeeIci] = useState(false)
  const [etaitActive, setEtaitActive] = useState(active)
  if (etaitActive !== active) {
    setEtaitActive(active)
    setFermeeIci(false)
  }
  const repliee = active ? fermeeIci : replieeSurLAppareil
  const id = useId()

  function basculer() {
    if (active) setFermeeIci(!repliee)
    choisirRepli(nom, !repliee)
  }

  return (
    <section aria-labelledby={`${id}-titre`} className={`flex flex-col gap-0.5 ${className}`}>
      <h2 id={`${id}-titre`}>
        <button
          type="button"
          aria-expanded={!repliee}
          aria-controls={`${id}-entrees`}
          onClick={basculer}
          className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-mini font-bold tracking-wider text-sur-inverse-doux uppercase hover:bg-inverse-creux hover:text-sur-inverse focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sur-inverse pointer-fine:min-h-8"
        >
          <span className="min-w-0 flex-1 truncate">{nom}</span>
          <Icone
            nom="chevron"
            className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${repliee ? '' : 'rotate-90'}`}
          />
        </button>
      </h2>
      <div id={`${id}-entrees`} hidden={repliee}>
        {children}
      </div>
    </section>
  )
}
