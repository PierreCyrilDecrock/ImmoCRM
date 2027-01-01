import { dateDuJour, finDeSemaine, formaterDateCourte, terminerPhrase } from '../../lib/dates'
import type { LigneHistorique } from '../historique/historique'
import { DEBUT_HISTORIQUE } from '../historique/lecture'
import type { Objectif } from '../objectifs/objectifs'
import { objectifDeLAnnee, objectifsEffort, SANS_OBJECTIF, type ObjectifsEffort } from './effort'

/**
 * L'objectif en vigueur chaque semaine (étape J.10, lignes 36 et 37), reconstruit avec les
 * révisions notées dans l'historique. Changer un objectif aujourd'hui ne change que la semaine
 * en cours. Fonctions pures.
 */

export type LigneObjectif = Pick<
  LigneHistorique,
  'objet_id' | 'champ' | 'ancienne' | 'nouvelle' | 'change_le' | 'jour'
>

/** `suppose` : la semaine précède l'historique, l'objectif est le plus ancien que l'on connaisse. */
export type ObjectifSemaine = { objectifs: ObjectifsEffort; suppose: boolean }

/** Les champs qui comptent pour l'effort : les efforts saisis, et ce qui sert au calcul. */
export const CHAMPS_OBJECTIF = [
  'honoraires_vises',
  'honoraire_moyen',
  'taux_contacts_estimations',
  'taux_estimations_mandats',
  'taux_mandats_ventes',
  'effort_contacts',
  'effort_appels',
  'effort_portes',
  'effort_estimations',
] as const

const jourDeCreation = (objectif: Objectif) => dateDuJour(new Date(objectif.created_at))

/** L'objectif d'une année tel qu'il était à la fin d'un jour ; avant sa création, son départ. */
function objectifLe(objectif: Objectif, lignes: readonly LigneObjectif[], jour: string): Objectif {
  const creation = jourDeCreation(objectif)
  const valeurs: Partial<Record<(typeof CHAMPS_OBJECTIF)[number], number | null>> = {}
  for (const champ of CHAMPS_OBJECTIF) {
    const suite = lignes
      .filter((ligne) => ligne.objet_id === objectif.id && ligne.champ === champ)
      .sort((a, b) => (a.change_le < b.change_le ? -1 : 1))
    const premiere = suite[0]
    if (premiere === undefined) continue
    const enVigueur = suite.filter((ligne) => ligne.jour <= jour).at(-1)
    const depart =
      premiere.ancienne === null && premiere.jour <= creation
        ? premiere.nouvelle
        : premiere.ancienne
    const valeur = enVigueur === undefined ? depart : enVigueur.nouvelle
    valeurs[champ] = typeof valeur === 'number' ? valeur : null
  }
  return { ...objectif, ...valeurs } as Objectif
}

/**
 * Les objectifs de chaque semaine (ses lundis). Une semaine prend l'objectif en vigueur à sa
 * fin, ou aujourd'hui si elle n'est pas finie : changé un mercredi, il vaut pour cette
 * semaine-là. Une semaine à cheval sur deux années garde celui de décembre si janvier n'en a
 * pas encore.
 */
export function objectifsDesSemaines(
  semaines: readonly string[],
  objectifs: readonly Objectif[],
  lignes: readonly LigneObjectif[],
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): ObjectifSemaine[] {
  return semaines.map((lundi) => {
    const dimanche = finDeSemaine(lundi)
    const jour = dimanche < aujourdhui ? dimanche : aujourdhui
    const suppose = jour < debutHistorique
    const deLAnnee = [
      objectifDeLAnnee(objectifs, jour),
      objectifDeLAnnee(objectifs, lundi),
      // Comme avant : l'objectif de cette année se lit aussi sur les semaines d'avant.
      suppose ? objectifDeLAnnee(objectifs, aujourdhui) : null,
    ].filter((objectif) => objectif !== null)
    const retenu = deLAnnee.find((objectif) => suppose || jourDeCreation(objectif) <= jour)
    return retenu === undefined
      ? { objectifs: SANS_OBJECTIF, suppose: false }
      : { objectifs: objectifsEffort(objectifLe(retenu, lignes, jour)), suppose }
  })
}

/**
 * L'objectif d'une période : la somme de ceux de ses semaines. Une semaine sans objectif prend
 * le premier connu, pour que l'effort de toute la période ait un repère. `null` sans objectif.
 */
export function totalObjectif(objectifs: readonly (number | null)[]): number | null {
  const premier = objectifs.find((objectif) => objectif !== null) ?? null
  if (premier === null) return null
  return objectifs.reduce<number>((total, objectif) => total + (objectif ?? premier), 0)
}

/** Le dernier changement d'objectif visible sur ces semaines : « passé de 20 à 30 ». */
export function passageObjectif(
  semaines: readonly string[],
  objectifs: readonly (number | null)[],
): { de: number; vers: number; semaine: string } | null {
  for (let rang = objectifs.length - 1; rang > 0; rang -= 1) {
    const de = objectifs[rang - 1]
    const vers = objectifs[rang]
    const semaine = semaines[rang]
    if (de == null || vers == null || semaine === undefined || de === vers) continue
    return { de, vers, semaine }
  }
  return null
}

/** « Il est passé de 30 à 40 appels la semaine du 23 nov. », avec un seul point à la fin. */
export function phrasePassage(
  { de, vers, semaine }: { de: number; vers: number; semaine: string },
  pluriel: string,
  aujourdhui: string,
): string {
  return terminerPhrase(
    `Il est passé de ${de} à ${vers} ${pluriel} la semaine du ${formaterDateCourte(semaine, aujourdhui)}`,
  )
}
