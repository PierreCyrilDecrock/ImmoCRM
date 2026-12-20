import { useCallback, useEffect, useState } from 'react'
import { listerPage } from '../../lib/donnees'
import { exigerSupabase } from '../../lib/supabase'
import type { Bien } from '../biens/biens'
import { lireCarte, type PointCarte } from '../carte/carte'
import {
  lireBiensDesZones,
  lireRuesDeZone,
  lireRuesTraversees,
  lireSyntheses,
  lireToutesZones,
  lireZones,
  type RueTraversee,
  type SyntheseZone,
  type Zone,
} from './zones'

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

export type LectureAppartenances =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      /** Les biens de chaque zone dessinée (`zone_biens`). */
      biensParZone: Map<string, Set<string>>
      /** Les biens placés de la carte (position, rue, situation). */
      points: PointCarte[]
      /** Les biens sans position, dans aucune zone. */
      aPlacer: number
    }

/**
 * Ce qui relie les biens aux zones (étape I.4) : `zone_biens`, lue page par page, et les points
 * de la carte (`carte_biens`) pour la rue et la situation de chaque bien. Sert à indenter les
 * zones, compter les rues, dessiner la carte d'une fiche. Lue une fois par ouverture de page.
 */
export function useAppartenances(): LectureAppartenances {
  const [lecture, setLecture] = useState<LectureAppartenances>({ phase: 'chargement' })
  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireBiensDesZones(client), lireCarte(client)]).then(([biens, carte]) => {
      if (!actif) return
      if (!biens.ok) setLecture({ phase: 'erreur', message: biens.erreur.message })
      else if (!carte.ok) setLecture({ phase: 'erreur', message: carte.erreur.message })
      else
        setLecture({
          phase: 'pret',
          biensParZone: biens.donnees,
          points: carte.donnees.points,
          aPlacer: carte.donnees.aPlacer,
        })
    })
    return () => {
      actif = false
    }
  }, [])
  return lecture
}

export type LectureRuesTraversees =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; rues: RueTraversee[] }

/** Les rues que traverse une zone dessinée, lues à la base (`zone_rues`) ; rien pour une rue. */
export function useRuesTraversees(zoneId: string | null): LectureRuesTraversees {
  const [lu, setLu] = useState<{ zoneId: string; lecture: LectureRuesTraversees } | null>(null)
  useEffect(() => {
    if (zoneId === null) return
    let actif = true
    void lireRuesTraversees(exigerSupabase(), zoneId).then((resultat) => {
      if (!actif) return
      setLu({
        zoneId,
        lecture: resultat.ok
          ? { phase: 'pret', rues: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      })
    })
    return () => {
      actif = false
    }
  }, [zoneId])
  if (zoneId === null || lu === null || lu.zoneId !== zoneId) return { phase: 'chargement' }
  return lu.lecture
}

export type LectureBiensConnus =
  { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; biens: Bien[] }

/** Les fiches des biens dont on donne les identifiants, dans le même ordre (peu à la fois). */
export function useBiensConnus(ids: readonly string[]): LectureBiensConnus {
  const cle = ids.join(',')
  const [lu, setLu] = useState<{ cle: string; lecture: LectureBiensConnus } | null>(null)
  useEffect(() => {
    if (cle === '') return
    let actif = true
    void listerPage(exigerSupabase(), 'biens', {
      filtres: [{ colonne: 'id', genre: 'parmi', valeur: cle.split(',') }],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: 20,
    }).then((resultat) => {
      if (!actif) return
      if (!resultat.ok) {
        setLu({ cle, lecture: { phase: 'erreur', message: resultat.erreur.message } })
        return
      }
      const parId = new Map(resultat.donnees.lignes.map((b) => [b.id, b]))
      const biens = cle
        .split(',')
        .map((id) => parId.get(id))
        .filter((b): b is Bien => b !== undefined)
      setLu({ cle, lecture: { phase: 'pret', biens } })
    })
    return () => {
      actif = false
    }
  }, [cle])
  if (cle === '') return { phase: 'pret', biens: [] }
  if (lu === null || lu.cle !== cle) return { phase: 'chargement' }
  return lu.lecture
}

/**
 * Toutes les zones, archivées comprises (`null` tant qu'elles ne sont pas lues ; vide si la lecture
 * échoue) : une campagne garde le nom de sa zone même retirée (étape I.5).
 */
export function useZonesAvecArchivees(): Zone[] | null {
  const [zones, setZones] = useState<Zone[] | null>(null)
  useEffect(() => {
    let actif = true
    void lireToutesZones(exigerSupabase()).then((resultat) => {
      if (actif) setZones(resultat.ok ? resultat.donnees : [])
    })
    return () => {
      actif = false
    }
  }, [])
  return zones
}

/**
 * Le nombre de rues de chaque zone dessinée donnée (`zone_rues`), une lecture par zone. Une zone
 * dont la lecture échoue n'a pas de nombre : l'écran ne dit alors pas combien de rues.
 */
export function useNombresDeRues(zoneIds: readonly string[]): ReadonlyMap<string, number> {
  const cle = [...new Set(zoneIds)].sort().join(',')
  const [lu, setLu] = useState<{ cle: string; nombres: Map<string, number> } | null>(null)
  useEffect(() => {
    if (cle === '') return
    let actif = true
    const ids = cle.split(',')
    void Promise.all(ids.map((id) => lireRuesTraversees(exigerSupabase(), id))).then(
      (resultats) => {
        if (!actif) return
        const nombres = new Map<string, number>()
        resultats.forEach((r, i) => {
          const id = ids[i]
          if (r.ok && id !== undefined) nombres.set(id, r.donnees.length)
        })
        setLu({ cle, nombres })
      },
    )
    return () => {
      actif = false
    }
  }, [cle])
  return lu !== null && lu.cle === cle ? lu.nombres : new Map()
}
