import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { listerMandatsLies } from './mandats'
import type { Mandat } from './regles-mandat'

export type EtatMandatsLies =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; actif: Mandat | null; termines: Mandat[] }

/**
 * Les mandats d'un bien ou d'un projet de vente, relus à chaque `version` : l'actif (un au
 * plus par bien) et les terminés, du plus récent au plus ancien.
 */
export function useMandatsLies(
  lien: { bienId: string } | { projetId: string },
  version: number,
): EtatMandatsLies {
  const [etat, setEtat] = useState<EtatMandatsLies>({ phase: 'chargement' })
  const cle = 'bienId' in lien ? `bien:${lien.bienId}` : `projet:${lien.projetId}`

  useEffect(() => {
    let actif = true
    const [genre, id = ''] = cle.split(':')
    void listerMandatsLies(
      exigerSupabase(),
      genre === 'bien' ? { bienId: id } : { projetIds: [id] },
    ).then((resultat) => {
      if (!actif) return
      setEtat(
        resultat.ok
          ? {
              phase: 'pret',
              actif: resultat.donnees.find((mandat) => mandat.etat === 'actif') ?? null,
              termines: resultat.donnees.filter((mandat) => mandat.etat !== 'actif'),
            }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [cle, version])

  return etat
}
