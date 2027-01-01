import { formaterJourMois } from '../../lib/dates'
import { formaterPrix, fourchetteCourte, montantCourt } from '../../lib/nombres'
import type { Json } from '../../lib/types-base'
import { lignesDuChamp, texte, type LigneProjet } from './passages'

/**
 * L'écart entre le prix espéré par le vendeur et l'estimation, dans le temps (lignes 12 et 50).
 * Fonctions pures : la phrase, les points du graphique et du tableau, les avis de valeur.
 */

/** Les montants à une date. `jour` : `null` pour ceux d'avant l'historique. */
export type PointEstimation = {
  jour: string | null
  basse: number | null
  haute: number | null
  espere: number | null
}

const nombre = (valeur: Json | undefined) => (typeof valeur === 'number' ? valeur : null)
const colonne = (groupe: Json, nom: string) =>
  groupe !== null && typeof groupe === 'object' && !Array.isArray(groupe)
    ? nombre(groupe[nom])
    : null

/** Un point par jour où un montant a changé, du plus ancien au plus récent. */
export function pointsEstimation(
  lignes: readonly LigneProjet[],
  projet: {
    estimation_basse: number | null
    estimation_haute: number | null
    prix_espere: number | null
  },
  complet: boolean,
): PointEstimation[] {
  const estimations = lignesDuChamp(lignes, 'estimation')
  const esperes = lignesDuChamp(lignes, 'prix_espere')
  const points: PointEstimation[] = []
  const courant: Omit<PointEstimation, 'jour'> = { basse: null, haute: null, espere: null }
  if (!complet) {
    // Un montant qui n'a pas bougé depuis le début de l'historique est celui d'aujourd'hui.
    const estimation = estimations[0]
    const espere = esperes[0]
    courant.basse =
      estimation === undefined
        ? projet.estimation_basse
        : colonne(estimation.ancienne, 'estimation_basse')
    courant.haute =
      estimation === undefined
        ? projet.estimation_haute
        : colonne(estimation.ancienne, 'estimation_haute')
    courant.espere = espere === undefined ? projet.prix_espere : nombre(espere.ancienne)
    if (courant.haute !== null || courant.espere !== null) points.push({ jour: null, ...courant })
  }
  const suite = [...estimations, ...esperes].sort((a, b) => (a.moment < b.moment ? -1 : 1))
  for (const ligne of suite) {
    if (ligne.champ === 'estimation') {
      courant.basse = colonne(ligne.nouvelle, 'estimation_basse')
      courant.haute = colonne(ligne.nouvelle, 'estimation_haute')
    } else {
      courant.espere = nombre(ligne.nouvelle)
    }
    const dernier = points.at(-1)
    if (
      dernier !== undefined &&
      dernier.basse === courant.basse &&
      dernier.haute === courant.haute &&
      dernier.espere === courant.espere
    ) {
      continue
    }
    if (dernier?.jour === ligne.jour) points.pop()
    // Une fiche créée sans montant n'a pas encore de point à montrer.
    if (points.length === 0 && courant.haute === null && courant.espere === null) continue
    points.push({ jour: ligne.jour, ...courant })
  }
  return points
}

/** De combien le prix espéré dépasse l'estimation (négatif dessous, 0 dedans). */
function ecartEstimation({ basse, haute, espere }: PointEstimation): number | null {
  const plafond = haute ?? basse
  const plancher = basse ?? haute
  if (espere === null || plafond === null || plancher === null) return null
  return espere > plafond ? espere - plafond : espere < plancher ? espere - plancher : 0
}

const placer = (ecart: number) =>
  ecart === 0
    ? 'dans votre estimation'
    : ecart > 0
      ? `${formaterPrix(ecart)} au-dessus de votre estimation haute`
      : `${formaterPrix(-ecart)} sous votre estimation basse`

/** La phrase de la carte ; `null` tant qu'un montant n'a pas changé (moins de deux points). */
export function phraseEstimation(points: readonly PointEstimation[]): string | null {
  const premier = points[0]
  const dernier = points.at(-1)
  if (premier === undefined || dernier === undefined || points.length < 2) return null
  const ecarts = points.map(ecartEstimation).filter((ecart) => ecart !== null)
  const depart = ecarts[0]
  const fin = ecartEstimation(dernier)
  if (depart !== undefined && fin !== null && ecarts.length >= 2) {
    if (depart === fin) return `Montants revus, le prix espéré reste ${placer(fin)}`
    if (depart > 0 && fin > 0) {
      return `L’écart est passé de ${formaterPrix(depart)} à ${placer(fin)}`
    }
    return `Le prix espéré était ${placer(depart)}, il est maintenant ${placer(fin)}`
  }
  if (fin !== null) return `Le prix espéré est ${placer(fin)}`
  if (premier.espere !== null && dernier.espere !== null && premier.espere !== dernier.espere) {
    return `Prix espéré : ${formaterPrix(premier.espere)}, puis ${formaterPrix(dernier.espere)}`
  }
  return 'Montants revus depuis le premier échange'
}

/** « 260 à 275 k€ », « pas encore ». */
export function texteEstimation({ basse, haute }: PointEstimation): string {
  if (basse !== null && haute !== null && basse !== haute) return fourchetteCourte(basse, haute)
  const seul = haute ?? basse
  return seul === null ? 'pas encore' : montantCourt(seul)
}

/** Les bornes du graphique, à des montants ronds, un peu au-delà du plus petit et du plus grand. */
export function bornesEstimation(
  points: readonly PointEstimation[],
  repere: number | null,
): { min: number; max: number } {
  const montants = points
    .flatMap(({ basse, haute, espere }) => [basse, haute, espere])
    .concat(repere)
    .filter((montant) => montant !== null)
  if (montants.length === 0) return { min: 0, max: 1 }
  const min = Math.min(...montants)
  const max = Math.max(...montants)
  const pas = 10 ** Math.floor(Math.log10(Math.max(max - min, max / 10, 10)))
  return {
    min: Math.max(0, Math.floor((min - pas / 4) / pas) * pas),
    max: Math.ceil((max + pas / 4) / pas) * pas,
  }
}

/** « Avis de valeur remis le 6 février, puis le 10 avril. » ; `null` s'il ne l'a été qu'une fois. */
export function phraseAvis(lignes: readonly LigneProjet[], aujourdhui: string): string | null {
  const dates = lignesDuChamp(lignes, 'avis_remis_le').flatMap(({ ancienne, nouvelle }, rang) => [
    ...(rang === 0 ? [texte(ancienne)] : []),
    texte(nouvelle),
  ])
  const connues = [...new Set(dates.filter((date) => date !== null))].sort()
  const derniere = connues.at(-1)
  if (derniere === undefined || connues.length < 2) return null
  const lisibles = connues.map((date) => `le ${formaterJourMois(date, aujourdhui)}`)
  return `Avis de valeur remis ${lisibles.slice(0, -1).join(', ')}, puis ${lisibles.at(-1) ?? ''}.`
}
