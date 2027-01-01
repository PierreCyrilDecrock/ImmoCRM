import { useCallback, useEffect, useRef, useState } from 'react'
import type { Resultat } from '../../lib/donnees'

/** Une lecture d'onglet : elle peut échouer sans masquer les autres. */
export type Lecture<D> =
  { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; donnees: D }

/**
 * Une lecture faite quand on en a besoin (l'onglet s'ouvre), puis gardée : revenir sur
 * l'onglet ne relit rien. `cle` dit quoi lire, `null` rien pour l'instant ; `lire` est une
 * fonction fixe, déclarée hors du composant.
 */
export function useLectureGardee<C extends string, D>(
  cle: C | null,
  lire: (cle: C) => Promise<Resultat<D>>,
): { lecture: Lecture<D>; reessayer: () => void } {
  const [lues, setLues] = useState<Partial<Record<C, Lecture<D>>>>({})
  const demandees = useRef(new Set<C>())
  const [essai, setEssai] = useState(0)

  useEffect(() => {
    if (cle === null || demandees.current.has(cle)) return
    demandees.current.add(cle)
    void lire(cle).then((resultat) => {
      const lecture: Lecture<D> = resultat.ok
        ? { phase: 'pret', donnees: resultat.donnees }
        : { phase: 'erreur', message: resultat.erreur.message }
      setLues((avant) => ({ ...avant, [cle]: lecture }))
    })
  }, [cle, lire, essai])

  const reessayer = useCallback(() => {
    if (cle === null) return
    demandees.current.delete(cle)
    setLues((avant) => ({ ...avant, [cle]: undefined }))
    setEssai((n) => n + 1)
  }, [cle])

  return { lecture: (cle === null ? undefined : lues[cle]) ?? { phase: 'chargement' }, reessayer }
}
