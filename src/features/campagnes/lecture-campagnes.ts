import { useCallback, useEffect, useState } from 'react'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  libelleTypeCampagne,
  lireBilans,
  lireCampagnes,
  ordonnerCampagnes,
  type BilanCampagne,
  type Campagne,
} from './campagnes'

export type LectureCampagnes =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; campagnes: Campagne[]; bilans: Map<string, BilanCampagne> }

/**
 * Les campagnes actives et leur bilan, lus ensemble ; `relire` les relit après un changement.
 * Pendant une relecture, l'écran garde ce qu'il montrait.
 */
export function useCampagnes(): { lecture: LectureCampagnes; relire: () => void } {
  const [lecture, setLecture] = useState<LectureCampagnes>({ phase: 'chargement' })
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireCampagnes(client), lireBilans(client)]).then(([campagnes, bilans]) => {
      if (!actif) return
      if (!campagnes.ok) setLecture({ phase: 'erreur', message: campagnes.erreur.message })
      else if (!bilans.ok) setLecture({ phase: 'erreur', message: bilans.erreur.message })
      else setLecture({ phase: 'pret', campagnes: campagnes.donnees, bilans: bilans.donnees })
    })
    return () => {
      actif = false
    }
  }, [tour])

  const relire = useCallback(() => setTour((t) => t + 1), [])
  return { lecture, relire }
}

/**
 * Les campagnes à proposer dans un choix (formulaire d'un contact, d'une annonce) : en cours
 * d'abord. Une liste vide tant qu'elles ne sont pas lues, ou si la lecture échoue : le choix
 * ne s'affiche alors pas, rien n'est bloqué.
 */
export function useOptionsCampagnes(): { valeur: string; libelle: string; type: string }[] {
  const [campagnes, setCampagnes] = useState<Campagne[]>([])
  useEffect(() => {
    let actif = true
    void lireCampagnes(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) setCampagnes(resultat.donnees)
    })
    return () => {
      actif = false
    }
  }, [])
  return ordonnerCampagnes(campagnes, dateDuJour()).map((c) => ({
    valeur: c.id,
    libelle: `${c.nom} (${libelleTypeCampagne(c.type).toLowerCase()})`,
    type: c.type,
  }))
}
