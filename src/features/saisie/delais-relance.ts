import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { AUTOMATISATIONS_PAR_DEFAUT, type ReglagesAutomatisations } from '../automatisations/regles'
import { DELAIS_PAR_DEFAUT, type DelaisRelance } from '../relances/delais'
import { lireReglages } from '../reglages/reglages'

/**
 * Les délais de relance et les automatisations choisis dans Réglages ; ceux par défaut tant
 * qu'ils ne sont pas lus.
 */
export function useReglagesRelance(): {
  delais: DelaisRelance
  automatisations: ReglagesAutomatisations
} {
  const [lus, setLus] = useState({
    delais: DELAIS_PAR_DEFAUT,
    automatisations: AUTOMATISATIONS_PAR_DEFAUT,
  })
  useEffect(() => {
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) {
        setLus({
          delais: resultat.donnees.delais_relance,
          automatisations: resultat.donnees.automatisations,
        })
      }
    })
    return () => {
      actif = false
    }
  }, [])
  return lus
}

/** Les délais de relance choisis dans Réglages ; ceux par défaut tant qu'ils ne sont pas lus. */
export function useDelaisRelance(): DelaisRelance {
  return useReglagesRelance().delais
}
