import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { animer, fini } from '../lib/mouvement'

type Props = {
  ouvert: boolean
  id?: string
  className?: string
  children: ReactNode
}

/**
 * Un bloc qui se déplie et se replie en animant sa hauteur (260 ms), son contenu en fondu.
 * Replié, il n'est pas dans la page.
 */
export default function Depliant({ ouvert, id, className, children }: Props) {
  const bloc = useRef<HTMLDivElement>(null)
  const [present, setPresent] = useState(ouvert)
  const premier = useRef(true)
  if (ouvert && !present) setPresent(true)

  useLayoutEffect(() => {
    if (premier.current) {
      premier.current = false
      return
    }
    const element = bloc.current
    if (element === null) return
    const plein = { height: `${element.scrollHeight}px`, opacity: 1 }
    const vide = { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' }
    const animation = animer(element, ouvert ? [vide, plein] : [plein, vide], {
      duration: 260,
      fill: ouvert ? 'none' : 'forwards',
    })
    if (animation) element.style.overflow = 'hidden'
    let actif = true
    void fini(animation).then(() => {
      if (!actif) return
      element.style.overflow = ''
      if (!ouvert) setPresent(false)
    })
    return () => {
      actif = false
      animation?.cancel()
    }
  }, [ouvert, present])

  if (!present) return null
  return (
    <div ref={bloc} id={id} className={className}>
      {children}
    </div>
  )
}
