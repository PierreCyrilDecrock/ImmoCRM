import { FAMILLES_NAVIGATION, type EntreeNavigation } from './navigation'

/**
 * Les zones repliables de la colonne de navigation (ordinateur) : les quatre familles et
 * « Consultés récemment ». Aujourd'hui et Tâches et agenda, en tête, restent toujours visibles.
 */
export const GROUPE_RECENTES = 'Consultés récemment'

export const GROUPES_REPLIABLES: readonly string[] = [
  ...FAMILLES_NAVIGATION.flatMap((famille) => (famille.nom === null ? [] : [famille.nom])),
  GROUPE_RECENTES,
]

/**
 * Les zones repliées tant que rien n'a été choisi sur l'appareil : tout reste ouvert sauf
 * Prospection, Pilotage et Mon activité, pour que la colonne tienne sans défiler sur un écran
 * d'ordinateur portable. Portefeuille, le plus utilisé, et les fiches récentes restent ouverts.
 */
export const REPLIS_PAR_DEFAUT: readonly string[] = ['Prospection', 'Pilotage', 'Mon activité']

/**
 * Relit les zones repliées gardées sur l'appareil (texte JSON). Rien de gardé, ou un texte
 * illisible : les replis par défaut. Les noms inconnus (une famille renommée) sont ignorés.
 */
export function lireReplis(texte: string | null): readonly string[] {
  if (texte === null) return REPLIS_PAR_DEFAUT
  try {
    const valeur: unknown = JSON.parse(texte)
    if (!Array.isArray(valeur)) return REPLIS_PAR_DEFAUT
    return GROUPES_REPLIABLES.filter((nom) => valeur.includes(nom))
  } catch {
    return REPLIS_PAR_DEFAUT
  }
}

/** Replie la zone si elle est ouverte, l'ouvre sinon. L'ordre suit celui de la colonne. */
export function basculerRepli(replis: readonly string[], nom: string): readonly string[] {
  if (replis.includes(nom)) return replis.filter((autre) => autre !== nom)
  return GROUPES_REPLIABLES.filter((autre) => autre === nom || replis.includes(autre))
}

/** Ouvre la zone (sans rien changer si elle l'est déjà : même liste rendue). */
export function ouvrirRepli(replis: readonly string[], nom: string): readonly string[] {
  return replis.includes(nom) ? replis.filter((autre) => autre !== nom) : replis
}

/** Replie la zone (sans rien changer si elle l'est déjà : même liste rendue). */
export function replierZone(replis: readonly string[], nom: string): readonly string[] {
  return replis.includes(nom) ? replis : basculerRepli(replis, nom)
}

/** La famille qui contient l'entrée de la page en cours, ou `null` (quotidien, Réglages). */
export function familleDeLEntree(entree: EntreeNavigation | null): string | null {
  if (entree === null) return null
  return FAMILLES_NAVIGATION.find((famille) => famille.entrees.includes(entree))?.nom ?? null
}
