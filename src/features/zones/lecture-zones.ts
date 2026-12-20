import { useCallback, useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { lireRuesDeZone, lireSyntheses, lireZones, type SyntheseZone, type Zone } from './zones'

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

/**
 * Les rues d'une zone dessinée, lues à la base (`zone_rues`) : pour une zone d'avant la reprise
 * (secteur, quartier, rue), elles se déduisent de l'arbre et rien n'est lu. `pret` est faux
 * tant que la lecture est en cours ; une lecture en échec donne `erreur` et aucune rue.
 */
export function useRuesDeLaZone(
  zones: readonly Zone[],
  zoneId: string | null,
): { ids: readonly string[]; pret: boolean; erreur: string | null } {
  const dessinee = zoneId !== null && zones.some((z) => z.id === zoneId && z.type === 'zone')
  const [lu, setLu] = useState<{ zoneId: string; ids: string[]; erreur: string | null } | null>(
    null,
  )

  useEffect(() => {
    if (!dessinee || zoneId === null) return
    let actif = true
    void lireRuesDeZone(exigerSupabase(), zoneId).then((resultat) => {
      if (!actif) return
      setLu(
        resultat.ok
          ? { zoneId, ids: resultat.donnees, erreur: null }
          : { zoneId, ids: [], erreur: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [dessinee, zoneId])

  if (!dessinee) return { ids: [], pret: true, erreur: null }
  if (lu === null || lu.zoneId !== zoneId) return { ids: [], pret: false, erreur: null }
  return { ids: lu.ids, pret: true, erreur: lu.erreur }
}
