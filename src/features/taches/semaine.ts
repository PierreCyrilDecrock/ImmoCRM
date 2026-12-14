import { ajouterJours, estDateValide, jourDeSemaine } from '../../lib/dates'
import { ordreAFaire } from './a-faire'
import type { Tache } from './taches'

/**
 * La vue « Semaine » de Tâches et agenda (étape H.6, maquette q03) : les rendez-vous et les
 * tâches datées, du lundi au dimanche. Sur tablette et ordinateur, une grille de sept
 * colonnes ; au téléphone, une liste par jour. Fonctions pures, testées ; l'affichage est
 * dans `VueSemaine`.
 */

/** Les deux façons de regarder les tâches : la liste en onglets, ou la semaine. */
export type ModeTaches = 'liste' | 'semaine'

/** Le paramètre de l'adresse qui garde le mode (`#/taches?mode=semaine`). */
export const PARAMETRE_MODE = 'mode'
/** Le paramètre qui garde la semaine affichée, par son lundi (`&semaine=2026-12-14`). */
export const PARAMETRE_SEMAINE = 'semaine'

export const MODES: readonly { valeur: ModeTaches; libelle: string }[] = [
  { valeur: 'liste', libelle: 'Liste' },
  { valeur: 'semaine', libelle: 'Semaine' },
]

/** Le mode que dit l'adresse ; la liste si elle n'en dit rien. */
export function modeDepuisAdresse(valeur: string | null): ModeTaches {
  return valeur === 'semaine' ? 'semaine' : 'liste'
}

/** Le lundi de la semaine (du lundi au dimanche) de ce jour. */
export function lundiDe(jour: string): string {
  return ajouterJours(jour, 1 - jourDeSemaine(jour))
}

/**
 * La semaine affichée, par son lundi : celle de l'adresse si elle est lisible (ramenée à son
 * lundi), sinon la semaine en cours.
 */
export function semaineDepuisAdresse(valeur: string | null, aujourdhui: string): string {
  if (valeur !== null && estDateValide(valeur)) return lundiDe(valeur)
  return lundiDe(aujourdhui)
}

/** Les sept jours de la semaine qui commence ce lundi. */
export function joursDeLaSemaine(lundi: string): string[] {
  return Array.from({ length: 7 }, (_, rang) => ajouterJours(lundi, rang))
}

const MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' })
const MOIS_COURT = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' })

function mois(date: string, format: Intl.DateTimeFormat): string {
  return format.format(new Date(`${date}T12:00:00Z`))
}

/**
 * La semaine en mots, pour l'en-tête de la grille : « 14 – 20 décembre 2026 », « 28 déc. –
 * 3 janv. 2027 » quand elle chevauche deux mois.
 */
export function libelleSemaine(lundi: string): string {
  const dimanche = ajouterJours(lundi, 6)
  const jourDebut = Number(lundi.slice(8, 10))
  const jourFin = Number(dimanche.slice(8, 10))
  const annee = dimanche.slice(0, 4)
  if (lundi.slice(0, 7) === dimanche.slice(0, 7)) {
    return `${jourDebut} – ${jourFin} ${mois(lundi, MOIS)} ${annee}`
  }
  const anneeDebut = lundi.slice(0, 4) === annee ? '' : ` ${lundi.slice(0, 4)}`
  return `${jourDebut} ${mois(lundi, MOIS_COURT)}${anneeDebut} – ${jourFin} ${mois(dimanche, MOIS_COURT)} ${annee}`
}

/** Une journée de la semaine : ses rendez-vous (par heure), puis ses tâches sans heure. */
export type JourSemaine<T> = {
  date: string
  rendezVous: T[]
  taches: T[]
}

type TacheDatee = Pick<Tache, 'echeance' | 'heure' | 'priorite' | 'etat'>

/**
 * Range les tâches de la semaine dans ses sept jours : les rendez-vous dans l'ordre des
 * heures, puis les tâches sans heure (les tâches à faire avant les closes, puis par
 * priorité). Une tâche hors de la semaine est laissée de côté.
 */
export function grilleSemaine<L extends { tache: TacheDatee }>(
  lignes: readonly L[],
  lundi: string,
): JourSemaine<L>[] {
  const jours = joursDeLaSemaine(lundi)
  const ordre = (a: L, b: L) => {
    const closeA = a.tache.etat === 'a_faire' ? 0 : 1
    const closeB = b.tache.etat === 'a_faire' ? 0 : 1
    return closeA !== closeB ? closeA - closeB : ordreAFaire(a.tache, b.tache)
  }
  return jours.map((date) => {
    const duJour = lignes.filter((ligne) => ligne.tache.echeance === date)
    return {
      date,
      rendezVous: duJour
        .filter((ligne) => ligne.tache.heure !== null)
        .sort((a, b) => ordreAFaire(a.tache, b.tache)),
      taches: duJour.filter((ligne) => ligne.tache.heure === null).sort(ordre),
    }
  })
}

/** Les paramètres de l'adresse pour un mode et une semaine (la semaine en cours n'y est pas). */
export function parametresSemaine(
  parametres: URLSearchParams,
  mode: ModeTaches,
  lundi: string | null,
  aujourdhui: string,
): URLSearchParams {
  const suite = new URLSearchParams(parametres)
  if (mode === 'liste') {
    suite.delete(PARAMETRE_MODE)
    suite.delete(PARAMETRE_SEMAINE)
    return suite
  }
  suite.set(PARAMETRE_MODE, 'semaine')
  // L'onglet de la liste (`?vue=`) est gardé : il revient au retour à la liste.
  if (lundi === null || lundi === lundiDe(aujourdhui)) suite.delete(PARAMETRE_SEMAINE)
  else suite.set(PARAMETRE_SEMAINE, lundi)
  return suite
}

const JOUR_SEMAINE = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' })

/** L'en-tête d'une colonne de la grille : « lun. » et « 14 ». */
export function enTeteJour(date: string): { jour: string; numero: string } {
  return {
    jour: JOUR_SEMAINE.format(new Date(`${date}T12:00:00Z`)),
    numero: String(Number(date.slice(8, 10))),
  }
}
