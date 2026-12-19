/**
 * Le texte lu par les lecteurs d'écran pour la frise des étapes d'un projet (maquettes p02,
 * p05). Fonction pure. Le composant `FriseEtapes` posé à l'étape H.1 n'a jamais remplacé
 * `BarreEtapes` (gestes de passage et liens « Renseigner … » gardés, étapes H.12 et H.13) :
 * il est retiré à l'étape H.19, avec ses calculs inutilisés.
 */
import type { EtatEtape } from '../lib/etapes'

export type EtapeFrise = { valeur: string; libelle: string; etat: EtatEtape }

/** « Étape 3 sur 5 : Estimation », pour les lecteurs d'écran ; `null` sans étape en cours. */
export function annonceFrise(etapes: readonly EtapeFrise[]): string | null {
  const rang = etapes.findIndex((e) => e.etat === 'en_cours')
  if (rang === -1) return null
  return `Étape ${rang + 1} sur ${etapes.length} : ${etapes[rang]?.libelle ?? ''}`
}
