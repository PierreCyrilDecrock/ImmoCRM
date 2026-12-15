/**
 * Calculs de la tuile (`Tuile`, étape H.1) : un chiffre, son libellé et une couleur d'état
 * (maquettes b02, p04, t01). Fonctions pures.
 */
import { formaterNombre } from '../lib/nombres'

/**
 * La couleur d'un chiffre, d'après ce qu'il dit : `retard` (rouge, réservé aux retards),
 * `surveiller` (ambre), `fait` (vert), `nouveau` (bleu), `neutre` (encre).
 */
export type EtatTuile = 'neutre' | 'retard' | 'surveiller' | 'fait' | 'nouveau'

const ETATS_LUS: Record<EtatTuile, string> = {
  neutre: '',
  retard: 'en retard',
  surveiller: 'à surveiller',
  fait: 'fait',
  nouveau: 'nouveau',
}

/** Le chiffre écrit : un nombre avec ses espaces (« 1 250 »), un texte tel quel (« 42 k€ »). */
export function chiffreTuile(valeur: number | string): string {
  return typeof valeur === 'number' ? formaterNombre(valeur) : valeur
}

/**
 * Ce qu'entend un lecteur d'écran : « 1 Échu à traiter, en retard ». La couleur ne dit
 * jamais l'état seule (règle des contrastes) ; un état `neutre` n'ajoute rien.
 */
export function annonceTuile(valeur: number | string, libelle: string, etat: EtatTuile): string {
  const etatLu = ETATS_LUS[etat]
  return `${chiffreTuile(valeur)} ${libelle}${etatLu === '' ? '' : `, ${etatLu}`}`
}

/**
 * L'état d'un compteur qui signale un problème quand il n'est pas nul : rouge s'il compte
 * des retards, ambre sinon ; neutre à zéro (rien d'alarmant à dire).
 */
export function etatDuCompteur(nombre: number, retard: boolean): EtatTuile {
  if (nombre <= 0) return 'neutre'
  return retard ? 'retard' : 'surveiller'
}

/**
 * La part d'un objectif atteinte, entre 0 et 1, pour la barre d'une tuile « 34 / 40 »
 * (maquette t01) ; `null` sans objectif utile (absent ou nul).
 */
export function partObjectifTuile(valeur: number, sur: number | null | undefined): number | null {
  if (sur === null || sur === undefined || sur <= 0) return null
  return Math.min(1, Math.max(0, valeur / sur))
}
