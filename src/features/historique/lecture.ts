import type { SupabaseClient } from '@supabase/supabase-js'
import { listerPage, type Resultat } from '../../lib/donnees'
import { lireToutesLesPages } from '../sauvegarde/export-complet'
import type { LigneHistorique } from './historique'

/**
 * Lire l'historique d'une ou de plusieurs fiches (étape J.8). Toujours les seuls champs
 * affichés, et page par page : une fiche qui a beaucoup changé ne se lit pas d'un bloc.
 */

/**
 * Le jour où la base a commencé à noter les changements (migrations 0060 à 0063, passées le
 * même jour sur les deux projets). Avant, rien n'est connu : l'écran le dit, sans deviner.
 */
export const DEBUT_HISTORIQUE = '2026-12-31'

/** Lignes lues par demande. */
export const TAILLE_PAGE_HISTORIQUE = 200

/** Ce qu'on veut lire : une table suivie, une ou plusieurs de ses fiches, quelques champs. */
export type CibleHistorique = {
  objet:
    | 'contacts'
    | 'biens'
    | 'projets_vendeurs'
    | 'projets_acquereurs'
    | 'transactions'
    | 'transactions_echeances'
    | 'taches'
    | 'annonces_pige'
    | 'zones'
    | 'objectifs'
  ids: readonly string[]
  champs: readonly string[]
}

/** Les lignes de la cible, de la plus ancienne à la plus récente. */
export async function lireHistorique(
  client: SupabaseClient,
  { objet, ids, champs }: CibleHistorique,
): Promise<Resultat<LigneHistorique[]>> {
  if (ids.length === 0) return { ok: true, donnees: [] }
  const lues = await lireToutesLesPages(async (debut, taille) => {
    const page = await listerPage(client, 'historique', {
      filtres: [
        { colonne: 'objet', genre: 'egal', valeur: objet },
        { colonne: 'objet_id', genre: 'parmi', valeur: [...ids] },
        { colonne: 'champ', genre: 'parmi', valeur: [...champs] },
      ],
      tri: [{ colonne: 'change_le' }, { colonne: 'id' }],
      debut,
      taille,
    })
    return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
  }, TAILLE_PAGE_HISTORIQUE)
  return lues.ok ? { ok: true, donnees: lues.donnees as LigneHistorique[] } : lues
}
