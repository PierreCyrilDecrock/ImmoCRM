import { dateDuJour, ecartJours, estDateValide, formaterDate } from '../../lib/dates'
import type { Ligne } from '../../lib/donnees'
import { accorder, formaterPrix } from '../../lib/nombres'
import { lireMontant } from '../projets/pipeline-vendeur'
import { LONGUEURS_MAX_TRANSACTION, offreOuverte, type Offre } from './regles-transaction'

/**
 * Les tours de négociation d'une offre (étape J.5) : le premier est l'offre, puis le vendeur et
 * l'acquéreur proposent chacun leur tour. La base vérifie les mêmes règles (migration 0064) et
 * tient à jour les colonnes de l'offre. Voir docs/donnees.md, « Tours de négociation ».
 */

export type TourOffre = Ligne<'offres_tours'>
export type AuteurTour = 'acquereur' | 'vendeur'

export const libelleAuteur = (auteur: string) => (auteur === 'vendeur' ? 'Vendeur' : 'Acquéreur')

export function toursDuPlusRecent(tours: readonly TourOffre[]): TourOffre[] {
  return [...tours].sort((a, b) => b.rang - a.rang)
}

/** Qui parle au tour suivant : l'autre partie. `tours` : du plus récent au plus ancien. */
export function auteurSuivant(tours: readonly Pick<TourOffre, 'auteur'>[]): AuteurTour {
  return tours[0]?.auteur === 'vendeur' ? 'acquereur' : 'vendeur'
}

/** Un tour ne se corrige que le jour de sa saisie (à Paris), sur une offre sans réponse. */
export function tourCorrigeable(
  offre: Pick<Offre, 'etat' | 'archived_at'>,
  tour: Pick<TourOffre, 'created_at'>,
  aujourdhui: string,
): boolean {
  return offreOuverte(offre) && dateDuJour(new Date(tour.created_at)) === aujourdhui
}

/** Le jour du dernier tour : la réponse ne peut pas le précéder. */
export function dernierTourLe(
  offre: Pick<Offre, 'offre_le'>,
  tours: readonly Pick<TourOffre, 'tour_le'>[],
): string {
  return tours[0]?.tour_le ?? offre.offre_le
}

/**
 * La fin de validité encore en vigueur : celle de la première offre, tant que l'acquéreur n'a
 * pas proposé un autre montant.
 */
export function validiteOffre(
  offre: Pick<Offre, 'validite_le'>,
  tours: readonly Pick<TourOffre, 'rang' | 'auteur'>[],
): string | null {
  return tours.some((tour) => tour.auteur === 'acquereur' && tour.rang > 1)
    ? null
    : offre.validite_le
}

/**
 * L'offre en une ligne, d'après son dernier tour : « 235 000 € le 3 décembre 2026 · valable
 * jusqu’au … », « 241 000 € demandés par le vendeur le … · refusée le … ».
 */
export function resumeOffre(
  offre: Pick<Offre, 'etat' | 'montant' | 'offre_le' | 'validite_le' | 'reponse_le'>,
  tours: readonly TourOffre[],
): string {
  const dernier = tours[0]
  const par = dernier?.auteur === 'vendeur' ? ' demandés par le vendeur' : ''
  const morceaux = [
    `${formaterPrix(dernier?.montant ?? offre.montant)}${par} le ${formaterDate(dernierTourLe(offre, tours))}`,
  ]
  const validite = validiteOffre(offre, tours)
  if (offre.reponse_le !== null) {
    const reponse = offre.etat === 'refusee' ? 'refusée' : 'acceptée'
    morceaux.push(`${reponse} le ${formaterDate(offre.reponse_le)}`)
  } else if (validite !== null) {
    morceaux.push(`valable jusqu’au ${formaterDate(validite)}`)
  }
  return morceaux.join(' · ')
}

/** Où en est la négociation, selon l'état de l'offre. */
const ARRIVEES: Record<string, string> = { acceptee: 'conclu à', refusee: 'arrêté à' }

/**
 * La négociation en une phrase (ligne 20) : « 4 tours en 4 jours : parti de 270 000 €, conclu
 * à 278 000 € ». Le premier et le dernier jour comptent. `null` pour une offre à un seul tour.
 * `tours` : du plus récent au plus ancien.
 */
export function resumeTours(
  offre: Pick<Offre, 'etat'>,
  tours: readonly Pick<TourOffre, 'montant' | 'tour_le'>[],
): string | null {
  const dernier = tours[0]
  const premier = tours.at(-1)
  if (dernier === undefined || premier === undefined || tours.length < 2) return null
  const jours = ecartJours(premier.tour_le, dernier.tour_le) + 1
  const duree = jours === 1 ? 'le même jour' : `en ${accorder(jours, 'jour')}`
  return `${accorder(tours.length, 'tour')} ${duree} : parti de ${formaterPrix(premier.montant)}, ${
    ARRIVEES[offre.etat] ?? 'maintenant à'
  } ${formaterPrix(dernier.montant)}`
}

export type BrouillonTour = { montant: string; le: string; conditions: string; details: string }
export type ErreursTour = Partial<Record<keyof BrouillonTour, string>>
export type ValeursTour = { montant: number; tour_le: string; conditions: string; details: string }

/**
 * Vérifie un nouveau tour, ou la correction d'un tour (`corrige`), et prépare l'enregistrement.
 * `tours` : du plus récent au plus ancien. Les dates se suivent ; le vendeur ne demande pas
 * moins que l'offre, l'acquéreur n'offre pas plus que la demande.
 */
export function preparerTour(
  offre: Pick<Offre, 'validite_le'>,
  tours: readonly TourOffre[],
  corrige: TourOffre | null,
  saisie: BrouillonTour,
  aujourdhui: string,
): { ok: true; valeurs: ValeursTour } | { ok: false; erreurs: ErreursTour } {
  const erreurs: ErreursTour = {}
  const auteur = corrige?.auteur ?? auteurSuivant(tours)
  const rang = corrige?.rang ?? (tours[0]?.rang ?? 0) + 1
  const voisins = tours.filter((tour) => Math.abs(tour.rang - rang) === 1)

  const montant = lireMontant(saisie.montant)
  if (montant === null) erreurs.montant = 'Indiquez le montant proposé.'
  else if (montant === 'invalide' || montant <= 0) erreurs.montant = 'Montant illisible.'
  else {
    for (const voisin of voisins) {
      if (auteur === 'vendeur' && montant < voisin.montant) {
        erreurs.montant = `Le vendeur ne demande pas moins que l’offre, de ${formaterPrix(voisin.montant)}.`
      }
      if (auteur === 'acquereur' && montant > voisin.montant) {
        erreurs.montant = `L’acquéreur n’offre pas plus que la demande du vendeur, de ${formaterPrix(voisin.montant)}.`
      }
    }
  }

  if (!estDateValide(saisie.le)) erreurs.le = 'Indiquez la date de la proposition.'
  else if (saisie.le > aujourdhui) erreurs.le = 'Une proposition ne se date pas dans le futur.'
  else {
    for (const voisin of voisins) {
      if (voisin.rang < rang && saisie.le < voisin.tour_le) {
        erreurs.le = `Le tour précédent est du ${formaterDate(voisin.tour_le)}.`
      }
      if (voisin.rang > rang && saisie.le > voisin.tour_le) {
        erreurs.le = `Le tour suivant est du ${formaterDate(voisin.tour_le)}.`
      }
    }
    if (rang === 1 && offre.validite_le !== null && saisie.le > offre.validite_le) {
      erreurs.le = `L’offre était valable jusqu’au ${formaterDate(offre.validite_le)}.`
    }
  }

  const conditions = saisie.conditions.trim()
  const details = saisie.details.trim()
  if (conditions.length > LONGUEURS_MAX_TRANSACTION.conditions) {
    erreurs.conditions = `${LONGUEURS_MAX_TRANSACTION.conditions} caractères au plus.`
  }
  if (details.length > LONGUEURS_MAX_TRANSACTION.details) {
    erreurs.details = `${LONGUEURS_MAX_TRANSACTION.details} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0 || typeof montant !== 'number') return { ok: false, erreurs }
  return { ok: true, valeurs: { montant, tour_le: saisie.le, conditions, details } }
}
