import { useCallback, useEffect, useMemo, useState } from 'react'
import { lireCarte, type PointCarte } from '../carte/carte'
import { lireCampagnes, type Campagne } from '../campagnes/campagnes'
import { exigerSupabase } from '../../lib/supabase'
import { planDeReprise, type PlanDeReprise } from './reprise'
import type { Zone } from './zones'

export type LectureReprise =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; points: PointCarte[]; campagnes: Campagne[]; plan: PlanDeReprise }

/**
 * Ce qu'il faut pour proposer la reprise : les biens placés de la carte et les campagnes,
 * lus une fois les zones connues, puis le plan de reprise calculé d'un seul coup. `zones` est
 * `null` tant que les zones ne sont pas lues. `relire` relit les campagnes et la carte
 * (après une conversion, les campagnes d'une rue ont changé de zone).
 */
export function useReprise(zones: readonly Zone[] | null): {
  lecture: LectureReprise
  relire: () => void
} {
  const [donnees, setDonnees] = useState<
    { points: PointCarte[]; campagnes: Campagne[] } | { erreur: string } | null
  >(null)
  const [tour, setTour] = useState(0)
  const zonesLues = zones !== null

  useEffect(() => {
    if (!zonesLues) return
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireCarte(client), lireCampagnes(client)]).then(([carte, campagnes]) => {
      if (!actif) return
      if (!carte.ok) setDonnees({ erreur: carte.erreur.message })
      else if (!campagnes.ok) setDonnees({ erreur: campagnes.erreur.message })
      else setDonnees({ points: carte.donnees.points, campagnes: campagnes.donnees })
    })
    return () => {
      actif = false
    }
  }, [zonesLues, tour])

  const lecture = useMemo<LectureReprise>(() => {
    if (zones === null || donnees === null) return { phase: 'chargement' }
    if ('erreur' in donnees) return { phase: 'erreur', message: donnees.erreur }
    return {
      phase: 'pret',
      points: donnees.points,
      campagnes: donnees.campagnes,
      plan: planDeReprise(zones, donnees.points, donnees.campagnes),
    }
  }, [zones, donnees])

  const relire = useCallback(() => setTour((t) => t + 1), [])
  return { lecture, relire }
}
