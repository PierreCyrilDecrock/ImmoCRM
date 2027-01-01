import { texteMotifPrix } from '../../lib/propositions'
import type { LigneHistorique } from '../historique/historique'
import { lignePrix, type PrixBien } from './biens'

/**
 * L'historique des prix d'un bien tel qu'il s'affiche (lignes 7 et 56) : chaque prix avec son
 * écart, son motif et son origine, et les prix effacés, que seule la table `historique`
 * connaît. Une correction d'erreur ne compte jamais comme une baisse.
 */
export type LigneDePrix = {
  id: string
  le: string
  /** `null` : le prix a été effacé ce jour-là. */
  prix: number | null
  detail: string
}

export type PrixEfface = { id: string; le: string }

/** D'où vient un prix. Une valeur de la fiche ne se précise que si rien d'autre ne l'explique. */
const ORIGINES: Record<string, string> = {
  mandat: 'à la signature du mandat',
  avenant: 'par avenant',
}

/** Les jours où le prix a été effacé, d'après l'historique du bien. */
export function prixEffaces(
  lignes: readonly Pick<LigneHistorique, 'id' | 'champ' | 'nouvelle' | 'change_le'>[],
): PrixEfface[] {
  return lignes
    .filter((ligne) => ligne.champ === 'prix' && ligne.nouvelle === null)
    .map((ligne) => ({ id: ligne.id, le: ligne.change_le }))
}

/** Le plus récent d'abord. `prix` arrive déjà dans cet ordre (`listerPrixBien`). */
export function lignesDePrix(
  prix: readonly PrixBien[],
  effaces: readonly PrixEfface[] = [],
): LigneDePrix[] {
  const notees = prix.map((ligne, rang): LigneDePrix => {
    const origine =
      ligne.origine === null
        ? undefined
        : (ORIGINES[ligne.origine] ??
          (texteMotifPrix(ligne.motif, ligne.motif_detail) === '' && rang === prix.length - 1
            ? 'noté sur la fiche'
            : undefined))
    return {
      id: ligne.id,
      le: ligne.created_at,
      prix: ligne.prix,
      detail: [lignePrix(prix, rang), origine].filter(Boolean).join(' · '),
    }
  })
  const absentes = effaces.map(({ id, le }): LigneDePrix => ({ id, le, prix: null, detail: '' }))
  return [...notees, ...absentes].sort((a, b) =>
    new Date(a.le).getTime() < new Date(b.le).getTime() ? 1 : -1,
  )
}
