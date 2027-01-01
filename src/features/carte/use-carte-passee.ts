import { useCallback, useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import type { DonneesCarte } from './carte'
import { rangerComme } from './carte-passee'
import { lirePasse, type PasseLu } from './lecture-passe'

export type EtatPasse =
  | { phase: 'chargement' }
  | { phase: 'erreur'; reessayer: () => void }
  | ({ phase: 'pret' } & PasseLu)

/**
 * Le passé de la carte, lu à la première ouverture de « À une date », puis gardé : avancer le
 * curseur ou refermer le bandeau ne relit rien. Il n'est relu que si la carte l'a été
 * (`donnees` a changé) ; en attendant, ce qui est déjà lu reste affiché.
 */
export function useCartePassee(ouvert: boolean, donnees: DonneesCarte): EtatPasse {
  const [lu, setLu] = useState<{ pour: DonneesCarte; passe: PasseLu | null } | null>(null)
  const [essai, setEssai] = useState(0)
  const aLire = ouvert && lu?.pour !== donnees

  useEffect(() => {
    if (!aLire) return
    let actif = true
    void lirePasse(exigerSupabase()).then((resultat) => {
      if (!actif) return
      const passe = resultat.ok
        ? {
            ...resultat.donnees,
            passe: rangerComme(resultat.donnees.passe, donnees.points),
          }
        : null
      setLu({ pour: donnees, passe })
    })
    return () => {
      actif = false
    }
  }, [aLire, donnees, essai])

  const reessayer = useCallback(() => {
    setLu(null)
    setEssai((n) => n + 1)
  }, [])

  if (lu === null) return { phase: 'chargement' }
  return lu.passe === null ? { phase: 'erreur', reessayer } : { phase: 'pret', ...lu.passe }
}
