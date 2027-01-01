import { useCallback, useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import type { LigneHistorique } from './historique'
import { lireHistorique, type CibleHistorique } from './lecture'

export type EtatHistorique =
  | { phase: 'chargement' }
  | { phase: 'erreur'; reessayer: () => void }
  | { phase: 'pret'; lignes: readonly LigneHistorique[] }

type Lu = { cle: string; lignes: readonly LigneHistorique[] | null }

/**
 * L'historique d'une fiche, lu quand la rubrique qui le montre s'ouvre : la fiche s'affiche
 * sans l'attendre. `null` : rien à lire pour l'instant. Après un geste (`version`), les lignes
 * déjà lues restent affichées pendant la relecture.
 */
export function useHistorique(cible: CibleHistorique | null, version: number): EtatHistorique {
  const cle = cible === null ? null : JSON.stringify(cible)
  const [lu, setLu] = useState<Lu | null>(null)
  const [essai, setEssai] = useState(0)
  const reessayer = useCallback(() => {
    setLu(null)
    setEssai((n) => n + 1)
  }, [])

  useEffect(() => {
    if (cle === null) return
    let actif = true
    void lireHistorique(exigerSupabase(), JSON.parse(cle) as CibleHistorique).then((resultat) => {
      if (actif) setLu({ cle, lignes: resultat.ok ? resultat.donnees : null })
    })
    return () => {
      actif = false
    }
  }, [cle, version, essai])

  if (lu === null || lu.cle !== cle) return { phase: 'chargement' }
  return lu.lignes === null ? { phase: 'erreur', reessayer } : { phase: 'pret', lignes: lu.lignes }
}
