import { useMemo } from 'react'
import { useIris } from './chargement-decoupages'
import { habitantsEstimes, irisDeLaZone, type PartIris } from './decoupages'

export type HabitantsZone =
  | { phase: 'aucune' }
  | { phase: 'chargement' }
  | { phase: 'erreur' }
  | { phase: 'pret'; parts: readonly PartIris[]; habitants: number | null }

/**
 * Les IRIS touchés par une zone et ses habitants estimés (étape I.6). Le fichier des IRIS ne se
 * charge que si `actif` (la zone est dessinée) ; rien n'est gardé en base.
 */
export function useHabitantsZone(contour: unknown, actif: boolean): HabitantsZone {
  const iris = useIris(actif)
  return useMemo((): HabitantsZone => {
    if (iris.phase !== 'pret') return iris
    const parts = irisDeLaZone(contour, iris.unites)
    return { phase: 'pret', parts, habitants: habitantsEstimes(parts) }
  }, [iris, contour])
}
