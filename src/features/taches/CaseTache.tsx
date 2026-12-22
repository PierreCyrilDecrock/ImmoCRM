import { useLayoutEffect, useRef } from 'react'
import Icone from '../../components/Icone'
import { cocherCase } from './departs'

type Props = {
  titre: string
  occupee: boolean
  onCocher: () => void
  /**
   * Déjà faite (une ligne de la checklist de mise en vente) : la case est pleine, verte, avec
   * sa coche ; la toucher la remet à faire.
   */
  faite?: boolean
  /** Ne se touche pas (un mandat terminé) : la case montre l'état, sans geste. */
  desactivee?: boolean
}

/** La case ronde qui clôt une tâche d'un toucher (44 px), comme dans la liste des tâches. */
export default function CaseTache({
  titre,
  occupee,
  onCocher,
  faite = false,
  desactivee = false,
}: Props) {
  const bouton = useRef<HTMLButtonElement>(null)
  // Une ligne qui reste affichée une fois faite (checklist) : sa case rebondit.
  const etaitFaite = useRef(faite)
  useLayoutEffect(() => {
    if (faite && !etaitFaite.current && bouton.current !== null) {
      cocherCase(bouton.current).forEach((animation) => {
        if (animation) animation.onfinish = () => animation.cancel()
      })
    }
    etaitFaite.current = faite
  }, [faite])
  const rond = faite
    ? 'border-succes bg-succes text-surface group-enabled:group-hover:opacity-80'
    : 'border-bord-fort text-transparent group-enabled:group-hover:border-succes group-enabled:group-hover:text-succes'
  return (
    <button
      ref={bouton}
      type="button"
      disabled={occupee || desactivee}
      onClick={onCocher}
      aria-label={
        faite ? `« ${titre} » faite : la remettre à faire` : `Marquer « ${titre} » comme faite`
      }
      className={`group flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-accent-texte ${
        desactivee ? 'cursor-default' : 'disabled:opacity-60'
      }`}
    >
      <span
        data-case=""
        className={`flex size-6 items-center justify-center rounded-full border-2 ${rond}`}
      >
        <Icone nom="succes" className="size-4" />
      </span>
    </button>
  )
}
