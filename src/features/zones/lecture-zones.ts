import { useCallback, useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { lireSyntheses, lireZones, type SyntheseZone, type Zone } from './zones'

export type LectureZones =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; zones: Zone[]; syntheses: Map<string, SyntheseZone> }

/**
 * Les zones actives et leur synthèse, lues ensemble ; `relire` les relit après un
 * changement (zone créée, rues regroupées). Pendant une relecture, l'écran garde ce qu'il
 * montrait.
 */
export function useZones(): { lecture: LectureZones; relire: () => void } {
  const [lecture, setLecture] = useState<LectureZones>({ phase: 'chargement' })
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireZones(client), lireSyntheses(client)]).then(([zones, syntheses]) => {
      if (!actif) return
      if (!zones.ok) setLecture({ phase: 'erreur', message: zones.erreur.message })
      else if (!syntheses.ok) setLecture({ phase: 'erreur', message: syntheses.erreur.message })
      else setLecture({ phase: 'pret', zones: zones.donnees, syntheses: syntheses.donnees })
    })
    return () => {
      actif = false
    }
  }, [tour])

  const relire = useCallback(() => setTour((t) => t + 1), [])
  return { lecture, relire }
}
