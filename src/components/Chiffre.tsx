import { useEffect, useState } from 'react'
import { chiffreA } from '../lib/compteur'
import { mouvementReduit } from '../lib/mouvement'

const DUREE_MS = 700
/** Les chiffres déjà montés depuis le chargement de l'application. */
const vus = new Set<string>()

/**
 * Un grand chiffre qui compte de zéro à sa valeur au premier affichage (chiffres à largeur
 * fixe). Les lecteurs d'écran n'entendent que la valeur finale.
 */
export default function Chiffre({ texte, nom }: { texte: string; nom: string }) {
  const [cle] = useState(() => `${window.location.hash.split('?')[0]}|${nom}`)
  const [part, setPart] = useState(() => (vus.has(cle) || mouvementReduit() ? 1 : 0))
  const [anime] = useState(part === 0)

  useEffect(() => {
    vus.add(cle)
    if (!anime) return
    let image = 0
    const debut = performance.now()
    function suivre(maintenant: number) {
      const avancee = Math.min(1, Math.max(0, (maintenant - debut) / DUREE_MS))
      setPart(1 - (1 - avancee) ** 3)
      if (avancee < 1) image = window.requestAnimationFrame(suivre)
    }
    image = window.requestAnimationFrame(suivre)
    return () => window.cancelAnimationFrame(image)
  }, [cle, anime])

  return (
    <>
      <span aria-hidden="true" className="tabular-nums">
        {chiffreA(texte, part)}
      </span>
      <span className="sr-only">{texte}</span>
    </>
  )
}
