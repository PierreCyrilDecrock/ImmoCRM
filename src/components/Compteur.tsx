import { useLayoutEffect, useRef, useState } from 'react'
import { animer, COURBES } from '../lib/mouvement'

/**
 * Le nombre d'une pastille. Quand il change, l'ancien sort par le haut, le nouveau entre par
 * le bas et la pastille fait un petit bond. L'ancien n'est pas lu.
 */
export default function Compteur({ valeur }: { valeur: number | string }) {
  const boite = useRef<HTMLSpanElement>(null)
  const nouveau = useRef<HTMLSpanElement>(null)
  const ancien = useRef<HTMLSpanElement>(null)
  const [change, setChange] = useState<{ valeur: number | string; avant: number | string | null }>({
    valeur,
    avant: null,
  })
  if (change.valeur !== valeur) setChange({ valeur, avant: change.valeur })

  useLayoutEffect(() => {
    if (change.avant === null) return
    animer(nouveau.current, [{ translate: '0 100%' }, { translate: '0 0' }], { duration: 240 })
    animer(
      ancien.current,
      [
        { translate: '0 0', opacity: 1 },
        { translate: '0 -100%', opacity: 0 },
      ],
      { duration: 240, fill: 'forwards' },
    )
    animer(boite.current?.parentElement, [{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], {
      duration: 420,
      easing: COURBES.sortie,
    })
  }, [change])

  return (
    <span ref={boite} className="relative inline-block overflow-hidden">
      <span ref={nouveau} className="inline-block">
        {valeur}
      </span>
      {change.avant !== null && (
        <span
          ref={ancien}
          key={String(change.avant) + String(change.valeur)}
          aria-hidden="true"
          className="absolute inset-0 opacity-0"
        >
          {change.avant}
        </span>
      )}
    </span>
  )
}
