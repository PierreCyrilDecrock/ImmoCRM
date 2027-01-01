import { formaterJourMois } from '../../lib/dates'
import { accorder, formaterDecimal, formaterPrix, formaterSurface } from '../../lib/nombres'
import type { Json } from '../../lib/types-base'
import { texteValeur } from './historique'
import { avantPuisApres } from './phrases'
import { lignesDuChamp, type LigneProjet } from './passages'
import type { ChangementDate } from './suites'

/**
 * Ce qui a changé dans la recherche d'un acquéreur (ligne 17) : « Assouplie le 3 mai : budget
 * + 30 000 €, 10 m² de moins, un secteur ajouté », puis chaque version. Fonctions pures.
 *
 * Remplir un critère encore vide précise la recherche : ce n'est pas un changement d'avis, et
 * la phrase ne le compte pas.
 */
export const CHAMPS_RECHERCHE = [
  'budget',
  'surface_min',
  'pieces_min',
  'secteurs',
  'types_biens',
  'categories_biens',
  'urgence',
] as const

/** Plus de biens possibles (`assouplie`), moins (`resserree`), ou ni l'un ni l'autre. */
type Sens = 'assouplie' | 'resserree' | 'autre'

type Ecart = { sens: Sens; court: string }

const nombre = (valeur: Json, colonne?: string): number | null => {
  const lue =
    colonne !== undefined && valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)
      ? valeur[colonne]
      : valeur
  return typeof lue === 'number' ? lue : null
}
const liste = (valeur: Json): string[] =>
  Array.isArray(valeur) ? valeur.filter((element) => typeof element === 'string') : []

const selon = (plus: boolean): Sens => (plus ? 'assouplie' : 'resserree')

function ecartBudget(avant: Json, apres: Json): Ecart {
  const [max, maxApres] = [nombre(avant, 'budget_max'), nombre(apres, 'budget_max')]
  if (max === null || maxApres === null || max === maxApres) {
    return { sens: 'autre', court: 'budget revu' }
  }
  const ecart = maxApres - max
  return {
    sens: selon(ecart > 0),
    court: `budget ${ecart > 0 ? '+' : '−'} ${formaterPrix(Math.abs(ecart))}`,
  }
}

function ecartMinimum(avant: Json, apres: Json, ecrire: (ecart: number) => string): Ecart {
  const ecart = (nombre(apres) ?? 0) - (nombre(avant) ?? 0)
  return {
    sens: selon(ecart < 0),
    court: `${ecrire(Math.abs(ecart))} de ${ecart < 0 ? 'moins' : 'plus'}`,
  }
}

function ecartListe(avant: Json, apres: Json, singulier: string): Ecart {
  const [depart, arrivee] = [liste(avant), liste(apres)]
  const ajoutes = arrivee.filter((element) => !depart.includes(element)).length
  const retires = depart.filter((element) => !arrivee.includes(element)).length
  const dire = (combien: number, geste: string) =>
    combien === 1 ? `un ${singulier} ${geste}` : `${accorder(combien, singulier)} ${geste}s`
  // Plus aucun élément : la recherche ne filtre plus sur ce critère, elle s'élargit.
  if (arrivee.length === 0) return { sens: 'assouplie', court: `tous les ${singulier}s` }
  return {
    sens: ajoutes > 0 && retires > 0 ? 'autre' : selon(ajoutes > 0),
    court: [
      ajoutes === 0 ? null : dire(ajoutes, 'ajouté'),
      retires === 0 ? null : dire(retires, 'retiré'),
    ]
      .filter((morceau) => morceau !== null)
      .join(' et '),
  }
}

function ecart(champ: string, avant: Json, apres: Json): Ecart {
  switch (champ) {
    case 'budget':
      return ecartBudget(avant, apres)
    case 'surface_min':
      return ecartMinimum(avant, apres, formaterSurface)
    case 'pieces_min':
      return ecartMinimum(avant, apres, (pieces) => accorder(pieces, 'pièce'))
    case 'secteurs':
      return ecartListe(avant, apres, 'secteur')
    case 'types_biens':
      return ecartListe(avant, apres, 'type')
    case 'categories_biens':
      return { sens: 'autre', court: 'ancien ou neuf' }
    default:
      return { sens: 'autre', court: 'urgence' }
  }
}

const NOMS: Record<string, string> = {
  budget: 'Budget',
  secteurs: 'Secteurs',
  types_biens: 'Types de biens',
  categories_biens: 'Ancien, neuf ou viager',
  surface_min: 'Surface minimale',
  pieces_min: 'Pièces au minimum',
  urgence: 'Urgence',
}

/** « 230 000 € à 250 000 € », « jusqu'à 250 000 € ». */
function texteBudget(valeur: Json): string | null {
  const [min, max] = [nombre(valeur, 'budget_min'), nombre(valeur, 'budget_max')]
  if (min !== null && max !== null) return `${formaterPrix(min)} à ${formaterPrix(max)}`
  if (max !== null) return `jusqu’à ${formaterPrix(max)}`
  return min === null ? null : `à partir de ${formaterPrix(min)}`
}

const clair = (champ: string, valeur: Json) => {
  if (champ === 'budget') return texteBudget(valeur)
  const lue = texteValeur(champ, valeur)
  return lue === 'vide' ? null : lue
}

/** L'écart du budget le plus haut, en pourcentage, à droite de la ligne. */
function pourcentBudget(avant: Json, apres: Json): string | null {
  const [max, maxApres] = [nombre(avant, 'budget_max'), nombre(apres, 'budget_max')]
  if (max === null || max === 0 || maxApres === null || max === maxApres) return null
  const part = ((maxApres - max) / max) * 100
  return `${part > 0 ? '+' : '−'} ${formaterDecimal(Math.round(Math.abs(part) * 10) / 10)} %`
}

const TITRES: Record<Sens, string> = {
  assouplie: 'Assouplie',
  resserree: 'Resserrée',
  autre: 'Changée',
}

/** `null` tant qu'aucun critère déjà noté n'a changé : la carte n'affiche rien de plus. */
export function versionsRecherche(
  lignes: readonly LigneProjet[],
  aujourdhui: string,
): { resume: string; suite: ChangementDate[] } | null {
  const toutes = CHAMPS_RECHERCHE.flatMap((champ) => lignesDuChamp(lignes, champ))
    .filter((ligne) => clair(ligne.champ, ligne.ancienne) !== clair(ligne.champ, ligne.nouvelle))
    // Le même jour, les critères gardent l'ordre de la fiche.
    .sort((a, b) => (a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : 0))
  const changements = toutes.filter((ligne) => clair(ligne.champ, ligne.ancienne) !== null)
  const derniere = changements.at(-1)
  if (derniere === undefined) return null

  const jours = new Set(changements.map((ligne) => ligne.jour))
  const ecarts = changements
    .filter((ligne) => ligne.jour === derniere.jour)
    .map((ligne) => ecart(ligne.champ, ligne.ancienne, ligne.nouvelle))
  const orientes = ecarts.filter((element) => element.sens !== 'autre')
  const sens = new Set(orientes.map((element) => element.sens))
  const titre = TITRES[sens.size === 1 ? ([...sens][0] ?? 'autre') : 'autre']
  const phrase = `${titre} le ${formaterJourMois(derniere.jour, aujourdhui)} : ${(orientes.length >
  0
    ? orientes
    : ecarts
  )
    .map((element) => element.court)
    .join(', ')}`

  return {
    resume: jours.size === 1 ? phrase : `Changée ${jours.size} fois. ${phrase}`,
    suite: [...new Set(toutes.map((ligne) => ligne.jour))]
      .reverse()
      .flatMap((jour, rang, jours) => {
        const duJour = toutes.filter((ligne) => ligne.jour === jour)
        const ajoutes = duJour.filter((ligne) => clair(ligne.champ, ligne.ancienne) === null)
        return [
          ...duJour
            .filter((ligne) => !ajoutes.includes(ligne))
            .map((ligne) => ligneChangee(ligne.champ, jour, ligne.ancienne, ligne.nouvelle)),
          // Les critères remplis le même jour tiennent en une ligne.
          ...(ajoutes.length === 0
            ? []
            : [
                {
                  jour,
                  texte: rang === jours.length - 1 ? 'Première recherche' : 'Critères ajoutés',
                  detail: ajoutes
                    .map(
                      ({ champ, nouvelle }) =>
                        `${NOMS[champ] ?? ''} : ${clair(champ, nouvelle) ?? ''}`,
                    )
                    .join(' · '),
                },
              ]),
        ]
      }),
  }
}

function ligneChangee(champ: string, jour: string, ancienne: Json, nouvelle: Json): ChangementDate {
  const pourcent = champ === 'budget' ? pourcentBudget(ancienne, nouvelle) : null
  return {
    jour,
    texte: `${NOMS[champ] ?? ''} : ${avantPuisApres(clair(champ, ancienne), clair(champ, nouvelle))}`,
    ...(pourcent === null ? {} : { valeur: pourcent }),
  }
}
