import { useEffect, useState } from 'react'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import type { LigneHistorique } from './historique'
import { lireHistorique } from './lecture'
import { phrasePerte } from './suites'

type Lues = { version: number; phrases: Map<string, string>; erreur: boolean }

/**
 * La ligne « Perdu le 8 juin, à l'étape Suivi » de chaque projet de l'onglet Perdus. Une seule
 * lecture par page de la liste : la suite ne relit pas les projets déjà connus.
 */
export function usePhrasesPertes(
  objet: 'projets_vendeurs' | 'projets_acquereurs',
  ids: readonly string[],
  version: number,
): { phrases: ReadonlyMap<string, string>; erreur: boolean } {
  const [lues, setLues] = useState<Lues>({ version, phrases: new Map(), erreur: false })
  const connues = lues.version === version ? lues.phrases : new Map<string, string>()
  const aLire = ids.filter((id) => !connues.has(id)).join(',')

  useEffect(() => {
    if (aLire === '') return
    let actif = true
    const manquants = aLire.split(',')
    void lireHistorique(exigerSupabase(), { objet, ids: manquants, champs: ['sortie'] }).then(
      (resultat) => {
        if (!actif) return
        const aujourdhui = dateDuJour()
        const parProjet = new Map<string, LigneHistorique[]>()
        for (const ligne of resultat.ok ? resultat.donnees : []) {
          parProjet.set(ligne.objet_id, [...(parProjet.get(ligne.objet_id) ?? []), ligne])
        }
        setLues((avant) => ({
          version,
          erreur: !resultat.ok,
          phrases: new Map([
            ...(avant.version === version ? avant.phrases : []),
            ...(resultat.ok
              ? manquants.map((id): [string, string] => [
                  id,
                  phrasePerte(parProjet.get(id) ?? [], aujourdhui),
                ])
              : []),
          ]),
        }))
      },
    )
    return () => {
      actif = false
    }
  }, [objet, aLire, version])

  return { phrases: connues, erreur: lues.version === version && lues.erreur }
}
