import { moisDeLAnnee, type Commission } from './commissions'
import { CATEGORIES_DEPENSE, type CategorieDepense, type Depense } from './depenses'
import { sommeKilometres } from './montants'
import type { Trajet } from './trajets'

/**
 * La synthèse de l'année (étape 4.4) : par mois, l'encaissé, les frais, ce qui reste
 * (encaissé moins frais) et les kilomètres. Une aide, pas une comptabilité : ni TVA, ni
 * charges sociales, ni impôt ; les kilomètres ne sont pas convertis en euros.
 *
 * Les montants sont en centimes, pour additionner les commissions (en euros) et les
 * dépenses (au centime) sans erreur d'arrondi.
 */

export type MoisSynthese = {
  mois: string
  /** En centimes. */
  encaisse: number
  /** En centimes. */
  frais: number
  /** Encaissé moins frais, en centimes. */
  solde: number
  kilometres: number
}

export type Synthese = {
  annee: number
  mois: MoisSynthese[]
  total: Omit<MoisSynthese, 'mois'>
  /** Les frais de l'année par catégorie, en centimes, dans l'ordre des catégories. */
  parCategorie: { categorie: CategorieDepense; libelle: string; montant: number }[]
}

export function synthese(
  annee: number,
  commissions: readonly Commission[],
  depenses: readonly Pick<Depense, 'depense_le' | 'montant' | 'categorie'>[],
  trajets: readonly Pick<Trajet, 'trajet_le' | 'distance'>[],
): Synthese {
  const mois = moisDeLAnnee(annee).map((cle) => {
    const encaisse = commissions
      .filter((c) => c.encaisseLe?.slice(0, 7) === cle)
      .reduce((total, c) => total + (c.encaisse ?? 0) * 100, 0)
    const frais = depenses
      .filter((d) => d.depense_le.slice(0, 7) === cle)
      .reduce((total, d) => total + d.montant, 0)
    const kilometres = sommeKilometres(
      trajets.filter((t) => t.trajet_le.slice(0, 7) === cle).map((t) => t.distance),
    )
    return { mois: cle, encaisse, frais, solde: encaisse - frais, kilometres }
  })
  const total = {
    encaisse: mois.reduce((s, m) => s + m.encaisse, 0),
    frais: mois.reduce((s, m) => s + m.frais, 0),
    solde: mois.reduce((s, m) => s + m.solde, 0),
    kilometres: sommeKilometres(mois.map((m) => m.kilometres)),
  }
  const debut = `${annee}-`
  const parCategorie = CATEGORIES_DEPENSE.map(({ valeur, libelle }) => ({
    categorie: valeur,
    libelle,
    montant: depenses
      .filter((d) => d.categorie === valeur && d.depense_le.startsWith(debut))
      .reduce((s, d) => s + d.montant, 0),
  }))
  return { annee, mois, total, parCategorie }
}
