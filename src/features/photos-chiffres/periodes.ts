import { ajouterJours, jourDeSemaine } from '../../lib/dates'

/** Les périodes en cours un jour donné (à Paris) : le lundi de la semaine, le premier du mois. */
export function periodesEnCours(jour: string): { semaine: string; mois: string } {
  return { semaine: ajouterJours(jour, 1 - jourDeSemaine(jour)), mois: `${jour.slice(0, 7)}-01` }
}

/** Une clé qui change dès que la semaine ou le mois change. */
export function clePeriodes(jour: string): string {
  const { semaine, mois } = periodesEnCours(jour)
  return `${semaine} ${mois}`
}
