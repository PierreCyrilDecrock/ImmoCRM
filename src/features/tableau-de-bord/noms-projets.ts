import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { lireNomsProjets, type NomProjet } from './lecture-parcours'
import type { ProjetParcours } from './parcours-projets'

/** Les noms des projets montrés, lus par paquets ; ceux déjà lus ne se relisent pas. */
export function useNomsProjets(projets: readonly ProjetParcours[]): ReadonlyMap<string, NomProjet> {
  const [noms, setNoms] = useState<ReadonlyMap<string, NomProjet>>(new Map())
  const manquants = projets.filter(({ id }) => !noms.has(id))
  const cle = JSON.stringify(
    manquants.map(({ id, contact_id, bien_id }) => ({ id, contact_id, bien_id })),
  )

  useEffect(() => {
    const aLire = JSON.parse(cle) as Pick<ProjetParcours, 'id' | 'contact_id' | 'bien_id'>[]
    if (aLire.length === 0) return
    let actif = true
    void lireNomsProjets(exigerSupabase(), aLire).then((lus) => {
      if (actif) setNoms((avant) => new Map([...avant, ...lus]))
    })
    return () => {
      actif = false
    }
  }, [cle])

  return noms
}
