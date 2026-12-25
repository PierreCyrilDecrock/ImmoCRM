/**
 * Les années proposées par les écrans qui se lisent année par année (commissions, frais,
 * formation) : toutes celles qui ont des données, pour que rien d'enregistré ne disparaisse
 * d'une année à l'autre.
 */

/** La plus ancienne date acceptée à la saisie (voir `preparerDepense`). */
const PREMIERE_ANNEE = 2000

/** L'année de l'adresse (`?annee=`) si elle est plausible, sinon l'année en cours. */
export function anneeDemandee(texte: string | null, anneeEnCours: number, apres: number): number {
  const annee = Number(texte)
  return Number.isInteger(annee) && annee >= PREMIERE_ANNEE && annee <= anneeEnCours + apres
    ? annee
    : anneeEnCours
}

/**
 * De la plus ancienne année utile à `anneeEnCours + apres`, sans trou : au moins l'an dernier,
 * l'année affichée (`choisie`) et celle de la plus ancienne des `dates` (`AAAA-MM-JJ`).
 */
export function anneesProposees(
  dates: readonly (string | null)[],
  anneeEnCours: number,
  choisie: number,
  apres: number,
): number[] {
  const lues = dates
    .map((date) => (date === null ? Number.NaN : Number(date.slice(0, 4))))
    .filter((annee) => annee >= PREMIERE_ANNEE)
  const debut = Math.min(anneeEnCours - 1, choisie, ...lues)
  return Array.from({ length: anneeEnCours + apres - debut + 1 }, (_, rang) => debut + rang)
}
