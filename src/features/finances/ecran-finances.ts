import { titreDossier } from '../tableau-de-bord/pilotage'
import type { Commission } from './commissions'
import type { MoisSynthese, Synthese } from './synthese'

/**
 * Ce que la Synthèse de Commissions et frais met en mots (étape H.16, maquette m01) : l'écart
 * entre l'encaissé et le prévu, les frais par catégorie avec leur part et le tableau par mois.
 * Fonctions pures.
 */

/** Un écart signé en euros : « +500 € », « −1 200 € », « 0 € ». */
export function ecartSigne(euros: number, formater: (euros: number) => string): string {
  if (euros === 0) return formater(0)
  return `${euros > 0 ? '+' : '−'}${formater(Math.abs(euros))}`
}

export type EcartCommissions = {
  /** La somme des écarts, en euros (négative : moins encaissé que prévu). */
  montant: number
  /** Les ventes concernées : « sur la vente 12 rue des Lilas », « sur 2 ventes ». */
  ou: string
}

/**
 * L'écart de l'année entre l'encaissé et le prévu, sur les ventes encaissées dont l'écart
 * n'est pas nul. `null` : aucun écart.
 */
export function ecartDesCommissions(commissions: readonly Commission[]): EcartCommissions | null {
  const ecarts = commissions.filter((c) => c.ecart !== null && c.ecart !== 0)
  if (ecarts.length === 0) return null
  const montant = ecarts.reduce((total, c) => total + (c.ecart ?? 0), 0)
  const premiere = ecarts[0]
  const ou =
    ecarts.length === 1 && premiere !== undefined
      ? `sur la vente ${titreDossier(premiere.vente)}`
      : `sur ${ecarts.length} ventes`
  return { montant, ou }
}

/** Les ventes de l'année sans montant prévu (« Honoraires à préciser »). */
export function ventesSansMontant(commissions: readonly Commission[]): number {
  return commissions.filter((c) => c.prevu === null).length
}

export type PartCategorie = {
  categorie: string
  libelle: string
  /** En centimes. */
  montant: number
  /** Part des frais de l'année, de 0 à 100, arrondie. */
  part: number
}

/** Les catégories qui ont des frais, la plus lourde d'abord, avec leur part du total. */
export function partsCategories(parCategorie: Synthese['parCategorie']): PartCategorie[] {
  const total = parCategorie.reduce((s, c) => s + c.montant, 0)
  if (total <= 0) return []
  return parCategorie
    .filter((c) => c.montant > 0)
    .map((c) => ({ ...c, part: Math.round((c.montant / total) * 100) }))
    .sort((a, b) => b.montant - a.montant)
}

/**
 * Les lignes du tableau « Par mois » : le mois le plus récent en tête ; pour l'année en
 * cours, rien après le mois d'aujourd'hui (les mois à venir sont vides).
 */
export function moisDuTableau(mois: readonly MoisSynthese[], aujourdhui: string): MoisSynthese[] {
  const moisCourant = aujourdhui.slice(0, 7)
  return mois.filter((m) => m.mois <= moisCourant).reverse()
}
