import { useEffect, useRef, type ButtonHTMLAttributes } from 'react'
import { mouvementReduit } from '../lib/mouvement'
import Icone, { type NomIcone } from './Icone'
import { succesRecent } from './notifications-contexte'
import { TRACE_COCHE } from './trace-coche'

export type VarianteBouton = 'principal' | 'secondaire' | 'discret' | 'sobre' | 'danger' | 'inverse'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & {
  /** `principal` : l'action attendue de l'écran (une seule par écran). */
  variante?: VarianteBouton
  /** Occupe toute la largeur : à préférer sur téléphone, en bas de formulaire. */
  pleineLargeur?: boolean
  /** Dessin affiché avant le texte. */
  icone?: NomIcone
}

const COULEURS: Record<VarianteBouton, string> = {
  principal: 'bg-accent text-sur-plein shadow-sm shadow-accent/25 hover:bg-accent-fort',
  secondaire: 'bg-surface text-encre shadow-xs ring-1 ring-inset ring-bord-fort/40 hover:bg-creux',
  discret: 'text-accent-texte hover:bg-accent-doux',
  /** Gris, sans fond : une action annexe qui ne concurrence pas le bouton bleu. */
  sobre: 'text-encre-douce hover:bg-creux hover:text-encre',
  danger: 'bg-danger text-sur-danger hover:opacity-90',
  /** Sur un fond encre (`bg-inverse`). */
  inverse:
    'bg-inverse-creux text-sur-inverse ring-1 ring-inset ring-sur-inverse-doux/30 hover:bg-sur-inverse/20',
}

/** Bouton d'action. Toujours au moins 44 px de haut pour être touché du doigt. */
export default function Bouton({
  variante = 'principal',
  pleineLargeur = false,
  icone,
  type = 'button',
  children,
  ...bouton
}: Props) {
  // Un envoi en cours se reconnaît à son libellé (« Enregistrement… », « Création… ») sur un
  // bouton inactif : un rond tourne, puis une coche verte quand l'envoi a réussi.
  const envoi = bouton.disabled === true && typeof children === 'string' && children.endsWith('…')
  const element = useRef<HTMLButtonElement>(null)
  const envoyait = useRef(envoi)
  useEffect(() => {
    const reussi = envoyait.current && !envoi && succesRecent() && !mouvementReduit()
    envoyait.current = envoi
    const cible = element.current
    if (!reussi || cible === null) return
    const coche = document.createElement('span')
    coche.setAttribute('aria-hidden', 'true')
    coche.className =
      'absolute inset-0 flex items-center justify-center rounded-lg bg-succes text-sur-plein'
    coche.innerHTML = TRACE_COCHE
    coche.querySelector('path')?.animate(
      [
        { strokeDasharray: '1', strokeDashoffset: 1 },
        { strokeDasharray: '1', strokeDashoffset: 0 },
      ],
      { duration: 280, fill: 'both' },
    )
    cible.append(coche)
    const retrait = window.setTimeout(() => coche.remove(), 800)
    return () => {
      window.clearTimeout(retrait)
      coche.remove()
    }
  }, [envoi])
  return (
    <button
      ref={element}
      data-envoi={envoi ? '' : undefined}
      type={type}
      className={`relative inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte disabled:cursor-not-allowed disabled:opacity-60 ${COULEURS[variante]} ${pleineLargeur ? 'w-full' : ''}`}
      {...bouton}
    >
      {envoi ? (
        <span
          aria-hidden="true"
          className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:hidden"
        />
      ) : (
        icone !== undefined && <Icone nom={icone} className="size-5" />
      )}
      {children}
    </button>
  )
}
