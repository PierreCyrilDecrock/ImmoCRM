/**
 * Calculs de la frise des étapes (`FriseEtapes`, étape H.1) : les étapes d'un projet ou d'une
 * vente, l'étape en cours et les critères de passage à la suivante (maquettes p02, p05).
 * Fonctions pures.
 */
import { accorder } from '../lib/nombres'
import type { CritereSortie, EtatEtape } from '../lib/etapes'

export type EtapeFrise = { valeur: string; libelle: string; etat: EtatEtape }

/** L'étape en cours et la suivante, ou `null` pour l'une ou l'autre. */
export function etapeEnCoursEtSuivante(etapes: readonly EtapeFrise[]): {
  enCours: EtapeFrise | null
  suivante: EtapeFrise | null
} {
  const rang = etapes.findIndex((e) => e.etat === 'en_cours')
  if (rang === -1) return { enCours: null, suivante: null }
  return { enCours: etapes[rang] ?? null, suivante: etapes[rang + 1] ?? null }
}

/** « 2 critères sur 3 remplis », « Tous les critères sont remplis », `null` sans critère. */
export function bilanCriteres(criteres: readonly CritereSortie[]): string | null {
  if (criteres.length === 0) return null
  const acquis = criteres.filter((c) => c.acquis).length
  if (acquis === criteres.length) {
    return criteres.length === 1 ? 'Le critère est rempli' : 'Tous les critères sont remplis'
  }
  return `${accorder(acquis, 'critère')} sur ${criteres.length} ${acquis > 1 ? 'remplis' : 'rempli'}`
}

/** « Étape 3 sur 5 : Estimation », pour les lecteurs d'écran ; `null` sans étape en cours. */
export function annonceFrise(etapes: readonly EtapeFrise[]): string | null {
  const rang = etapes.findIndex((e) => e.etat === 'en_cours')
  if (rang === -1) return null
  return `Étape ${rang + 1} sur ${etapes.length} : ${etapes[rang]?.libelle ?? ''}`
}
