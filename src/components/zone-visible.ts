import { useEffect, useState } from 'react'

/** La partie de l'écran que le clavier laisse visible : sa hauteur et son haut, en pixels. */
export type ZoneVisible = { hauteur: number; haut: number }

/** Au-delà, la fenêtre est centrée (tablette, ordinateur) : elle n'a pas à suivre le clavier. */
const PLEIN_ECRAN = '(max-width: 47.99rem)'

/**
 * Quand le clavier du téléphone monte, la page ne rétrécit pas (iPhone) : une fenêtre en
 * plein écran garderait son pied, et son bouton, sous le clavier. Ce crochet suit la partie
 * visible de l'écran (`visualViewport`) pour que la fenêtre s'y tienne. `null` quand il n'y a
 * rien à suivre : inactif, écran large, ou navigateur qui ne la donne pas.
 */
export function useZoneVisible(actif: boolean): ZoneVisible | null {
  const [zone, setZone] = useState<ZoneVisible | null>(null)
  useEffect(() => {
    const visible = typeof window === 'undefined' ? undefined : window.visualViewport
    if (!actif || visible === undefined || visible === null) return
    const media = window.matchMedia(PLEIN_ECRAN)
    const suivre = () =>
      setZone(
        media.matches
          ? { hauteur: Math.round(visible.height), haut: Math.round(visible.offsetTop) }
          : null,
      )
    suivre()
    visible.addEventListener('resize', suivre)
    visible.addEventListener('scroll', suivre)
    media.addEventListener('change', suivre)
    return () => {
      visible.removeEventListener('resize', suivre)
      visible.removeEventListener('scroll', suivre)
      media.removeEventListener('change', suivre)
      setZone(null)
    }
  }, [actif])
  return actif ? zone : null
}
