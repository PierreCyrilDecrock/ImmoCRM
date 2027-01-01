import { ajouterJours, dateDuJour, ecartJours } from '../../lib/dates'
import type { Json } from '../../lib/types-base'
import { decalerMois, moisDe, moisJusqua } from './mois'
import { montantEncaisse, type Dossier } from './pilotage'
import type { MoisProjection } from './revenu'

/**
 * Les prévisions passées face aux encaissements réels (étape J.10, ligne 39) : ce que l'onglet
 * Revenu annonçait pour un mois, un mois et trois mois avant qu'il commence, d'après les photos
 * de chaque semaine. Fonctions pures.
 */

/** Une photo de la prévision, au jour (à Paris) où elle a été prise. */
export type ReleveRevenu = { jour: string; mois: MoisProjection[] }

/** Une photo est retenue si elle est à quinze jours au plus du moment visé. */
export const TOLERANCE_RELEVE = 15

export function lireReleveRevenu(photo: {
  created_at: string
  chiffres: Json
}): ReleveRevenu | null {
  const { chiffres } = photo
  if (chiffres === null || typeof chiffres !== 'object' || Array.isArray(chiffres)) return null
  if (!Array.isArray(chiffres.mois)) return null
  const mois: MoisProjection[] = []
  for (const ligne of chiffres.mois) {
    if (ligne === null || typeof ligne !== 'object' || Array.isArray(ligne)) return null
    const { mois: cle, signe, potentiel } = ligne
    if (typeof cle !== 'string' || typeof signe !== 'number' || typeof potentiel !== 'number') {
      return null
    }
    mois.push({ mois: cle, signe, potentiel })
  }
  return { jour: dateDuJour(new Date(photo.created_at)), mois }
}

export type Prevision = { signe: number; potentiel: number; total: number; releveLe: string }

export type MoisPrevu = {
  mois: string
  /** `null` : aucun relevé assez proche. Un trou, pas un zéro. */
  unMoisAvant: Prevision | null
  troisMoisAvant: Prevision | null
  encaisse: number
  ventes: Dossier[]
  /** Ventes encaissées sans montant connu. */
  sansMontant: number
  /** Le mois n'est pas fini : il ne compte pas dans le bilan. */
  enCours: boolean
}

export type PrevisionsPassees = {
  /** Depuis le premier mois comparable, douze au plus ; vide s'il n'est pas encore arrivé. */
  mois: MoisPrevu[]
  /** Le premier mois que l'on pourra comparer ; `null` sans aucun relevé. */
  premierMois: string | null
  /** Mois finis et prévus, et leurs totaux. */
  comparables: number
  prevu: number
  encaisse: number
}

/** Ce qui était prévu pour un mois, `avance` mois avant son premier jour. */
function previsionPour(
  releves: readonly ReleveRevenu[],
  mois: string,
  avance: number,
): Prevision | null {
  const vise = `${decalerMois(mois, -avance)}-01`
  let proche: ReleveRevenu | null = null
  for (const releve of releves) {
    const ecart = Math.abs(ecartJours(vise, releve.jour))
    if (ecart > TOLERANCE_RELEVE) continue
    if (proche === null || ecart < Math.abs(ecartJours(vise, proche.jour))) proche = releve
  }
  const ligne = proche?.mois.find((m) => m.mois === mois)
  if (proche === null || ligne === undefined) return null
  const { signe, potentiel } = ligne
  return { signe, potentiel, total: signe + potentiel, releveLe: proche.jour }
}

/** Le premier mois dont la veille d'un mois tombe après le premier relevé, à la tolérance près. */
function premierComparable(releves: readonly ReleveRevenu[]): string | null {
  const premier = releves.map(({ jour }) => jour).sort()[0]
  if (premier === undefined) return null
  const auPlusTot = ajouterJours(premier, -TOLERANCE_RELEVE)
  const moisVise =
    `${moisDe(auPlusTot)}-01` >= auPlusTot ? moisDe(auPlusTot) : decalerMois(moisDe(auPlusTot), 1)
  return decalerMois(moisVise, 1)
}

export function previsionsPassees(
  releves: readonly ReleveRevenu[],
  dossiers: readonly Dossier[],
  aujourdhui: string,
): PrevisionsPassees {
  const courant = moisDe(aujourdhui)
  const premierMois = premierComparable(releves)
  const encaissees = dossiers.filter(
    (d) => d.genre === 'vente' && d.etat !== 'annulee' && d.encaisseLe !== null,
  )
  const mois = (premierMois === null ? [] : moisJusqua(premierMois, courant)).map(
    (cle): MoisPrevu => {
      const ventes = encaissees.filter((d) => moisDe(d.encaisseLe ?? '') === cle)
      const montants = ventes.map(montantEncaisse)
      return {
        mois: cle,
        unMoisAvant: previsionPour(releves, cle, 1),
        troisMoisAvant: previsionPour(releves, cle, 3),
        encaisse: montants.reduce<number>((total, montant) => total + (montant ?? 0), 0),
        ventes,
        sansMontant: montants.filter((montant) => montant === null).length,
        enCours: cle === courant,
      }
    },
  )
  const finis = mois.filter((m) => !m.enCours && m.unMoisAvant !== null)
  return {
    mois,
    premierMois,
    comparables: finis.length,
    prevu: finis.reduce((total, m) => total + (m.unMoisAvant?.total ?? 0), 0),
    encaisse: finis.reduce((total, m) => total + m.encaisse, 0),
  }
}
