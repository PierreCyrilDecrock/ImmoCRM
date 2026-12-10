import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { lireDossierVente, type DossierVente } from './dossier'

export type EtatDossierVente =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; dossier: DossierVente }

/**
 * L'échéancier et la checklist d'une vente, relus chaque fois que `version` change (la fiche
 * de la transaction l'incrémente après chaque enregistrement).
 */
export function useDossierVente(transactionId: string, version: number): EtatDossierVente {
  const [etat, setEtat] = useState<EtatDossierVente>({ phase: 'chargement' })
  useEffect(() => {
    let actif = true
    void lireDossierVente(exigerSupabase(), transactionId).then((lu) => {
      if (!actif) return
      setEtat(
        lu.ok
          ? { phase: 'pret', dossier: lu.donnees }
          : { phase: 'erreur', message: lu.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [transactionId, version])
  return etat
}
