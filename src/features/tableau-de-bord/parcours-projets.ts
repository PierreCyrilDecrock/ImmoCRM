import { ETAPES_ACQUEREUR } from '../acquereurs/pipeline-acquereur'
import type { LigneHistorique } from '../historique/historique'
import { DEBUT_HISTORIQUE } from '../historique/lecture'
import {
  changementsEtat,
  dureesEtapes,
  sejoursEtapes,
  type LigneProjet,
  type ProjetSuivi,
} from '../historique/passages'
import { nomEtape } from '../historique/phrases'
import { ETAPES_VENDEUR } from '../projets/pipeline-vendeur'
import { decalerMois, moisDe, moisJusqua, MOIS_MONTRES } from './mois'
import { DOSSIERS_MINIMUM } from './pilotage'

/**
 * Le parcours des projets dans le volet Transformation (étape J.10, ligne 38) : la durée de
 * chaque étape et les projets perdus, lus dans l'historique. Vendeurs et acquéreurs séparés.
 * Fonctions pures, sur les douze derniers mois (celui-ci compris).
 *
 * Une durée compte quand l'étape est finie : le projet est passé à la suite, ou s'est perdu.
 * Un projet encore dans l'étape, ou mis de côté, n'y entre pas ; un début inconnu non plus.
 */

export type Cote = 'vendeurs' | 'acquereurs'

export const cheminProjet = (cote: Cote, id: string) => `/projets/${cote}/${id}`

export type ProjetParcours = ProjetSuivi & {
  id: string
  contact_id: string | null
  /** Le bien à vendre ; vide pour un achat. */
  bien_id: string | null
}

export type LigneParcours = LigneProjet & Pick<LigneHistorique, 'objet_id'>

/** Un projet et le temps qu'il a passé dans une étape (`null` : début inconnu). */
export type DureeProjet = { projet: ProjetParcours; jours: number | null }
export type DureeFinie = DureeProjet & { jours: number; finLe: string }

export type DureeDEtape = {
  etape: string
  libelle: string
  /** Les étapes finies, de la plus courte à la plus longue. */
  passages: DureeFinie[]
  /** Médiane en jours ; `null` sous cinq projets. */
  mediane: number | null
  /** Les projets qui sont encore dans l'étape, ou mis de côté : jamais dans la médiane. */
  enCours: DureeProjet[]
  /** Étapes finies dont le début, d'avant l'historique, n'est pas connu. */
  debutsInconnus: number
}

export type Perte = {
  projet: ProjetParcours
  jour: string
  /** L'étape atteinte au moment de la perte. */
  etape: string | null
  motif: string | null
  /** Le jour où le projet a été repris ensuite, s'il l'a été. */
  repriseLe: string | null
}

export type PertesParEtape = { etape: string; libelle: string; nombre: number }

export type Parcours = {
  /** Premier jour de la période : il y a douze mois, ou le début de l'historique. */
  depuis: string
  durees: DureeDEtape[]
  /** L'étape à la plus longue médiane. */
  plusLongue: DureeDEtape | null
  /** De la plus récente à la plus ancienne. Un projet perdu deux fois compte deux pertes. */
  pertes: Perte[]
  parMois: { mois: string; nombre: number }[]
  parEtape: PertesParEtape[]
  /** La ou les étapes où l'on perd le plus ; vide s'il y a trop peu de pertes. */
  etapesFaibles: PertesParEtape[]
  reprises: Perte[]
  /** Projets perdus avant l'historique : on ne sait pas quand. */
  pertesSansDate: number
}

export function mediane(valeurs: readonly number[]): number | null {
  const rangees = [...valeurs].sort((a, b) => a - b)
  const milieu = Math.floor(rangees.length / 2)
  const haute = rangees[milieu]
  if (haute === undefined) return null
  return rangees.length % 2 === 1 ? haute : ((rangees[milieu - 1] ?? haute) + haute) / 2
}

/** Les étapes où un projet séjourne : « Mandat signé » est une arrivée, pas une durée. */
export const etapesDuCote = (cote: Cote): readonly { valeur: string; libelle: string }[] =>
  cote === 'vendeurs'
    ? ETAPES_VENDEUR.filter(({ valeur }) => valeur !== 'mandat_signe')
    : ETAPES_ACQUEREUR

export function calculerParcours(
  cote: Cote,
  projets: readonly ProjetParcours[],
  lignes: readonly LigneParcours[],
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): Parcours {
  const moisCourant = moisDe(aujourdhui)
  const premierMois = decalerMois(moisCourant, 1 - MOIS_MONTRES)
  const depuis = `${premierMois}-01`

  const parProjet = new Map<string, LigneParcours[]>()
  for (const ligne of lignes) {
    const siennes = parProjet.get(ligne.objet_id)
    if (siennes === undefined) parProjet.set(ligne.objet_id, [ligne])
    else siennes.push(ligne)
  }

  const durees = new Map<string, DureeDEtape>(
    etapesDuCote(cote).map(({ valeur, libelle }) => [
      valeur,
      { etape: valeur, libelle, passages: [], mediane: null, enCours: [], debutsInconnus: 0 },
    ]),
  )
  const pertes: Perte[] = []
  let pertesSansDate = 0

  for (const projet of projets) {
    const siennes = parProjet.get(projet.id) ?? []
    const { sejours } = sejoursEtapes(siennes, projet, aujourdhui)
    const dernier = sejours.at(-1)
    for (const { etape, jours, terminee } of dureesEtapes(sejours)) {
      const cible = durees.get(etape)
      if (cible === undefined) continue
      // Mis de côté : il reprendra dans cette étape, elle n'est donc pas finie.
      const enPause = projet.etat === 'a_recontacter' && dernier?.etape === etape
      if (!terminee || enPause) {
        cible.enCours.push({ projet, jours })
        continue
      }
      const finLe = sejours.filter((sejour) => sejour.etape === etape).at(-1)?.fin ?? null
      if (finLe !== null && finLe < depuis) continue
      if (jours === null || finLe === null) cible.debutsInconnus += 1
      else cible.passages.push({ projet, jours, finLe })
    }

    const etats = changementsEtat(siennes)
    const perdus = etats.flatMap((etat, rang) => (etat.vers === 'perdu' ? [{ etat, rang }] : []))
    if (perdus.length === 0 && projet.etat === 'perdu') pertesSansDate += 1
    for (const { etat, rang } of perdus) {
      if (etat.jour < depuis) continue
      const suite = etats.slice(rang + 1)
      const prochainePerte = suite.findIndex(({ vers }) => vers === 'perdu')
      const reprise = suite
        .slice(0, prochainePerte === -1 ? undefined : prochainePerte)
        .find(({ vers }) => vers === 'actif')
      pertes.push({
        projet,
        jour: etat.jour,
        etape: etat.etape,
        motif: etat.motif,
        repriseLe: reprise?.jour ?? null,
      })
    }
  }

  for (const duree of durees.values()) {
    duree.passages.sort((a, b) => a.jours - b.jours || (a.projet.id < b.projet.id ? -1 : 1))
    if (duree.passages.length >= DOSSIERS_MINIMUM) {
      duree.mediane = mediane(duree.passages.map(({ jours }) => jours))
    }
  }
  pertes.sort((a, b) => (a.jour < b.jour ? 1 : a.jour > b.jour ? -1 : 0))

  const parEtape = compterParEtape(cote, pertes)
  const maximum = Math.max(0, ...parEtape.map(({ nombre }) => nombre))
  const debutSuivi = [moisDe(debutHistorique), moisDe(pertes.at(-1)?.jour ?? aujourdhui)].sort()[0]
  return {
    depuis: depuis > debutHistorique ? depuis : debutHistorique,
    durees: [...durees.values()],
    plusLongue: [...durees.values()].reduce<DureeDEtape | null>(
      (longue, duree) =>
        duree.mediane !== null && duree.mediane > (longue?.mediane ?? 0) ? duree : longue,
      null,
    ),
    pertes,
    parMois: moisJusqua(debutSuivi ?? moisCourant, moisCourant).map((mois) => ({
      mois,
      nombre: pertes.filter(({ jour }) => moisDe(jour) === mois).length,
    })),
    parEtape,
    etapesFaibles: parEtape.filter(({ nombre }) => nombre > 1 && nombre === maximum),
    reprises: pertes.filter(({ repriseLe }) => repriseLe !== null),
    pertesSansDate,
  }
}

/** Les pertes de chaque étape, dans l'ordre du parcours ; les étapes sans perte sont tues. */
function compterParEtape(cote: Cote, pertes: readonly Perte[]): PertesParEtape[] {
  const connues = etapesDuCote(cote).map(({ valeur }) => valeur)
  const autres = pertes.flatMap(({ etape }) =>
    etape !== null && !connues.includes(etape) ? [etape] : [],
  )
  return [...connues, ...new Set(autres)].flatMap((etape) => {
    const nombre = pertes.filter((perte) => perte.etape === etape).length
    return nombre === 0 ? [] : [{ etape, libelle: nomEtape(etape), nombre }]
  })
}
