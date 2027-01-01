import { accorder } from '../../lib/nombres'
import type { Json } from '../../lib/types-base'
import { lireReleveHygiene } from '../tableau-de-bord/courbes-hygiene'
import type { CleHygiene } from '../tableau-de-bord/hygiene'
import type { ChiffresRevue } from './revue'

/** Les chiffres figés d'une revue passée (étape J.10, ligne 41), relus tels quels. */

const CLES = ['appels', 'portes', 'contacts', 'estimations'] as const

/** `null` : une revue d'avant les chiffres figés, ou un contenu illisible. */
export function lireChiffresRevue(valeur: Json): ChiffresRevue | null {
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) return null
  const { effort, objectifs, hygiene: compteurs } = valeur
  const hygiene = lireReleveHygiene(compteurs ?? null)
  if (hygiene === null) return null
  if (effort === null || typeof effort !== 'object' || Array.isArray(effort)) return null
  if (objectifs === null || typeof objectifs !== 'object' || Array.isArray(objectifs)) return null
  const lus: ChiffresRevue = {
    effort: { appels: 0, portes: 0, contacts: 0, estimations: 0 },
    objectifs: { appels: null, portes: null, contacts: null, estimations: null },
    hygiene,
  }
  for (const cle of CLES) {
    const fait = effort[cle]
    const vise = objectifs[cle] ?? null
    if (typeof fait !== 'number' || (vise !== null && typeof vise !== 'number')) return null
    lus.effort[cle] = fait
    lus.objectifs[cle] = vise
  }
  return lus
}

/** « 5 contacts sans prochaine action, 2 tâches en retard, 1 vendeur sans compte rendu récent ». */
export function phraseHygieneFigee(hygiene: Record<CleHygiene, number>): string {
  const { sans_action: sansAction, en_retard: enRetard, vendeurs } = hygiene
  if (sansAction + enRetard + vendeurs === 0) {
    return 'Aucun contact sans suite, aucun retard, aucun compte rendu manquant'
  }
  return [
    `${accorder(sansAction, 'contact')} sans prochaine action`,
    `${accorder(enRetard, 'tâche')} en retard`,
    `${accorder(vendeurs, 'vendeur')} sans compte rendu récent`,
  ].join(', ')
}
