import { useEffect, useRef, type ReactNode } from 'react'
import { animer } from '../lib/mouvement'

type Props = {
  /** Identifiant du champ (donné par `useId`), pour relier libellé, aide et erreur. */
  id: string
  libelle: string
  aide?: string
  erreur?: string
  /** Libellé lu par les lecteurs d'écran seulement (le champ replié de « Consigner un échange »). */
  libelleMasque?: boolean
  children: ReactNode
}

/**
 * Habillage commun des champs de formulaire : libellé au-dessus, aide et erreur en dessous.
 * `min-w-0` : placé dans une grille (Heure et Durée côte à côte), le champ rétrécit avec sa
 * colonne au lieu de déborder sur la voisine.
 */
export default function EnveloppeChamp({
  id,
  libelle,
  aide,
  erreur,
  libelleMasque = false,
  children,
}: Props) {
  const champ = useRef<HTMLDivElement>(null)
  const refuse = useRef(false)
  const secoue = useRef(0)

  // Le champ à corriger fait un bref va-et-vient, une fois par essai d'enregistrement.
  useEffect(() => {
    refuse.current = erreur !== undefined
  })
  useEffect(() => {
    const zone = champ.current
    if (zone === null) return
    function secouer() {
      if (!refuse.current || Date.now() - secoue.current < 500) return
      secoue.current = Date.now()
      animer(
        zone,
        [0, -4, 4, -3, 2, 0].map((x) => ({ translate: `${x}px 0` })),
        { duration: 240 },
      )
    }
    if (erreur !== undefined) secouer()
    // Un nouvel essai avec la même erreur la signale de nouveau.
    const formulaire = zone.closest('form')
    const essai = () => window.setTimeout(secouer, 60)
    formulaire?.addEventListener('submit', essai)
    return () => formulaire?.removeEventListener('submit', essai)
  }, [erreur])

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className={libelleMasque ? 'sr-only' : 'block text-sm font-medium text-encre'}
      >
        {libelle}
      </label>
      <div ref={champ} className={libelleMasque ? undefined : 'mt-1'}>
        {children}
      </div>
      {aide !== undefined && (
        <p id={`${id}-aide`} className="mt-1 text-sm text-encre-douce">
          {aide}
        </p>
      )}
      {erreur !== undefined && (
        <p
          id={`${id}-erreur`}
          role="alert"
          className="fondu-entree mt-1 text-sm font-medium text-danger"
        >
          {erreur}
        </p>
      )}
    </div>
  )
}
