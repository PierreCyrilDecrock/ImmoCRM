import { useEffect, useRef, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { listerMandatsActifsDesBiens } from '../mandats/mandats'
import type { MandatDeCarte } from './liste-biens'

/**
 * Le mandat en cours de chaque bien d'une liste (cartes et tableau de la vue Biens, étape
 * H.9) : sa nature (« exclusif ») et sa date de fin (« Mandat échu »). Une lecture par lot de
 * biens pas encore demandés ; un bien sans mandat en cours est absent du résultat. Si la
 * lecture échoue, les cartes s'affichent sans la nature du mandat.
 */
export function useMandatsDesBiens(bienIds: readonly string[]): ReadonlyMap<string, MandatDeCarte> {
  const [mandats, setMandats] = useState<ReadonlyMap<string, MandatDeCarte>>(new Map())
  const demandes = useRef(new Set<string>())
  const cle = bienIds.join(',')

  useEffect(() => {
    const nouveaux = (cle === '' ? [] : cle.split(',')).filter((id) => !demandes.current.has(id))
    if (nouveaux.length === 0) return
    for (const id of nouveaux) demandes.current.add(id)
    void listerMandatsActifsDesBiens(exigerSupabase(), nouveaux).then((resultat) => {
      if (!resultat.ok || resultat.donnees.length === 0) return
      setMandats((actuels) => {
        const suite = new Map(actuels)
        for (const mandat of resultat.donnees) {
          suite.set(mandat.bien_id, { type: mandat.type, date_fin: mandat.date_fin })
        }
        return suite
      })
    })
  }, [cle])

  return mandats
}
