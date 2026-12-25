import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { listerTransactionsLiees } from './transactions'

/**
 * Le bien a-t-il une vente en cours ? `false` tant que la réponse n'est pas connue, ou si la
 * lecture échoue : la base garde ses propres protections.
 */
export function useVenteEnCours(bienId: string, version = 0): boolean {
  const [connu, setConnu] = useState<{ bienId: string; enCours: boolean } | null>(null)
  useEffect(() => {
    let actif = true
    void listerTransactionsLiees(exigerSupabase(), { bienId }).then((lu) => {
      if (actif) {
        setConnu({
          bienId,
          enCours: lu.ok && lu.donnees.some((vente) => vente.etat === 'en_cours'),
        })
      }
    })
    return () => {
      actif = false
    }
  }, [bienId, version])
  return connu?.bienId === bienId && connu.enCours
}
