import {
  ajouterJours,
  formaterDateCourte,
  jourDeSemaine,
  numeroSemaine,
  terminerPhrase,
} from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import type { Json } from '../../lib/types-base'
import { SEMAINES_HISTORIQUE } from './effort'
import type { CleHygiene } from './hygiene'

/**
 * Les trois compteurs d'hygiène semaine après semaine (étape J.10, ligne 40), d'après leurs
 * photos. Une semaine sans photo est un trou, pas un zéro. Fonctions pures.
 */

export type Serie = (number | null)[]

export type CourbesHygiene = {
  /** Les lundis, du premier relevé à cette semaine, douze au plus. */
  semaines: string[]
  series: Record<CleHygiene, Serie>
  /** Semaines montrées qui ont un relevé. */
  releves: number
}

export function lireReleveHygiene(chiffres: Json): Record<CleHygiene, number> | null {
  if (chiffres === null || typeof chiffres !== 'object' || Array.isArray(chiffres)) return null
  const { sans_action, en_retard, vendeurs } = chiffres
  if (
    typeof sans_action !== 'number' ||
    typeof en_retard !== 'number' ||
    typeof vendeurs !== 'number'
  ) {
    return null
  }
  return { sans_action, en_retard, vendeurs }
}

export function courbesHygiene(
  photos: readonly { periode: string; chiffres: Json }[],
  aujourdhui: string,
): CourbesHygiene {
  const lus = new Map<string, Record<CleHygiene, number>>()
  for (const { periode, chiffres } of photos) {
    const releve = lireReleveHygiene(chiffres)
    if (releve !== null) lus.set(periode, releve)
  }
  const premiere = [...lus.keys()].sort()[0]
  const semaines: string[] = []
  if (premiere !== undefined) {
    let lundi = ajouterJours(aujourdhui, 1 - jourDeSemaine(aujourdhui))
    while (lundi >= premiere && semaines.length < SEMAINES_HISTORIQUE) {
      semaines.unshift(lundi)
      lundi = ajouterJours(lundi, -7)
    }
  }
  const serie = (cle: CleHygiene): Serie =>
    semaines.map((semaine) => lus.get(semaine)?.[cle] ?? null)
  return {
    semaines,
    series: {
      sans_action: serie('sans_action'),
      en_retard: serie('en_retard'),
      vendeurs: serie('vendeurs'),
    },
    releves: semaines.filter((semaine) => lus.has(semaine)).length,
  }
}

/** Les rangs qui se suivent sans trou : chacun donne un morceau de ligne, ou un point seul. */
export function morceaux(serie: Serie): number[][] {
  const suite: number[][] = []
  serie.forEach((valeur, rang) => {
    if (valeur === null) return
    const dernier = suite.at(-1)
    if (dernier !== undefined && dernier.at(-1) === rang - 1) dernier.push(rang)
    else suite.push([rang])
  })
  return suite
}

/** Ce que dit la courbe des contacts sans prochaine action ; `null` sous deux relevés. */
export function phraseTendance(serie: Serie): string | null {
  const rangs = morceaux(serie).flat()
  const premier = rangs[0]
  const dernier = rangs.at(-1)
  if (premier === undefined || dernier === undefined || premier === dernier) return null
  const avant = serie[premier] ?? 0
  const apres = serie[dernier] ?? 0
  const ecart = dernier - premier
  return avant === apres
    ? `Les contacts sans prochaine action sont au même nombre qu’il y a ${
        ecart === 1 ? 'une semaine' : accorder(ecart, 'semaine')
      } : ${apres}.`
    : `Les contacts sans prochaine action sont passés de ${avant} à ${apres} en ${accorder(ecart, 'semaine')}.`
}

/** « Semaine 53, du 28 déc. » : la semaine lue sur les courbes, avec un seul point à la fin. */
export function phraseSemaineLue(semaine: string, sansReleve: boolean, aujourdhui: string): string {
  const jour = formaterDateCourte(semaine, aujourdhui)
  return terminerPhrase(
    `Semaine ${numeroSemaine(semaine)}, du ${jour}${sansReleve ? ' : pas de relevé' : ''}`,
  )
}
