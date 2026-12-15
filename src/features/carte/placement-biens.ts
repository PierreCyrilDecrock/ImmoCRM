import { useEffect, useRef, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { lireBiensAPlacer, placerLesBiens, type BilanPlacement } from './positions'

export type EtatPlacement =
  | { phase: 'attente' }
  | { phase: 'en_cours'; traites: number; total: number }
  | { phase: 'fini'; bilan: BilanPlacement }
  | { phase: 'erreur'; message: string }

export const pluriel = (n: number, mot: string) =>
  `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`

export type PlacementBiens = {
  etat: EtatPlacement
  /** Cherche la position des biens à placer, d'après leur adresse, un par un. */
  placer: () => void
  arreter: () => void
}

/**
 * Le placement des biens pas encore sur la carte (créés avant elle, ou dont l'adresse a
 * changé ou n'a pas été reconnue). « Placer les 3 biens », dans l'en-tête de la carte
 * (étape H.14), le lance ; `MessagePlacement` dit où il en est. Seules les adresses partent
 * vers le service d'adresses. Quitter la page l'arrête (ce qui est fait reste enregistré).
 */
export function usePlacementBiens(onFini: () => void): PlacementBiens {
  const [etat, setEtat] = useState<EtatPlacement>({ phase: 'attente' })
  const arret = useRef<AbortController | null>(null)

  useEffect(() => () => arret.current?.abort(), [])

  async function placer() {
    const client = exigerSupabase()
    const lecture = await lireBiensAPlacer(client)
    if (!lecture.ok) {
      setEtat({ phase: 'erreur', message: lecture.erreur.message })
      return
    }
    const biens = lecture.donnees
    const controleur = new AbortController()
    arret.current = controleur
    setEtat({ phase: 'en_cours', traites: 0, total: biens.length })
    const bilan = await placerLesBiens(client, biens, {
      signal: controleur.signal,
      onAvance: (traites) => setEtat({ phase: 'en_cours', traites, total: biens.length }),
    })
    if (controleur.signal.aborted) {
      setEtat({ phase: 'attente' })
      return
    }
    setEtat({ phase: 'fini', bilan })
    if (bilan.places > 0) onFini()
  }

  return { etat, placer: () => void placer(), arreter: () => arret.current?.abort() }
}

/** « Placer les 3 biens » : le libellé du bouton de l'en-tête. */
export function libellePlacer(aPlacer: number): string {
  return aPlacer > 1 ? `Placer les ${pluriel(aPlacer, 'bien')}` : 'Placer le bien'
}
