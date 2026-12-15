import type { SupabaseClient } from '@supabase/supabase-js'
import { archiver, creer, listerPage, modifier, type Resultat } from '../../lib/donnees'
import type {
  EcheanceVente,
  PieceVente,
  ValeursEcheance,
  ValeursPiece,
  ValeursVigilance,
} from './echeancier'
import type { Transaction } from './regles-transaction'

/**
 * Le dossier d'une vente (étape 2.4) : son échéancier, sa checklist de pièces et la vigilance
 * sur l'origine des fonds. La base génère l'échéancier à la signature du compromis et la
 * checklist à l'ouverture de la vente, crée la tâche de chaque échéance et la tient à jour
 * (migration 0023).
 */

export type DossierVente = { echeances: EcheanceVente[]; pieces: PieceVente[] }

/** L'échéancier et la checklist d'une vente (sans les lignes retirées). */
export async function lireDossierVente(
  client: SupabaseClient,
  transactionId: string,
): Promise<Resultat<DossierVente>> {
  const [echeances, pieces] = await Promise.all([
    listerPage(client, 'transactions_echeances', {
      filtres: [{ colonne: 'transaction_id', genre: 'egal', valeur: transactionId }],
      tri: [{ colonne: 'echeance_le' }, { colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: 100,
    }),
    listerPage(client, 'transactions_pieces', {
      filtres: [{ colonne: 'transaction_id', genre: 'egal', valeur: transactionId }],
      tri: [{ colonne: 'rang' }, { colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: 200,
    }),
  ])
  if (!echeances.ok) return echeances
  if (!pieces.ok) return pieces
  return {
    ok: true,
    donnees: { echeances: echeances.donnees.lignes, pieces: pieces.donnees.lignes },
  }
}

/** Ajoute une condition suspensive (saisie libre) à l'échéancier ; sa tâche est créée par la base. */
export function ajouterConditionSuspensive(
  client: SupabaseClient,
  transactionId: string,
  valeurs: ValeursEcheance,
): Promise<Resultat<EcheanceVente>> {
  return creer(client, 'transactions_echeances', {
    ...valeurs,
    transaction_id: transactionId,
    nature: 'condition_suspensive',
  })
}

/** Modifie une échéance (libellé, date, fait le, note) ; sa tâche suit. */
export function modifierEcheance(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursEcheance,
): Promise<Resultat<EcheanceVente>> {
  return modifier(client, 'transactions_echeances', id, valeurs)
}

/** Retire une échéance de l'échéancier (archivée) ; sa tâche est annulée. */
export function retirerEcheance(client: SupabaseClient, id: string) {
  return archiver(client, 'transactions_echeances', id)
}

/** Ajoute une pièce à la checklist. */
export function ajouterPiece(
  client: SupabaseClient,
  transactionId: string,
  rang: number,
  valeurs: ValeursPiece,
): Promise<Resultat<PieceVente>> {
  return creer(client, 'transactions_pieces', { ...valeurs, transaction_id: transactionId, rang })
}

/** Modifie une pièce (nom, réception, note). */
export function modifierPiece(
  client: SupabaseClient,
  id: string,
  valeurs: Partial<ValeursPiece>,
): Promise<Resultat<PieceVente>> {
  return modifier(client, 'transactions_pieces', id, valeurs)
}

/** Retire une pièce de la checklist (archivée). */
export function retirerPiece(client: SupabaseClient, id: string) {
  return archiver(client, 'transactions_pieces', id)
}

/** Coche ou décoche la vigilance sur l'origine des fonds. */
export function enregistrerVigilance(
  client: SupabaseClient,
  transactionId: string,
  valeurs: ValeursVigilance,
): Promise<Resultat<Transaction>> {
  return modifier(client, 'transactions', transactionId, valeurs)
}

/** Au plus autant d'échéances et de pièces lues pour la page Ventes (une lecture chacune). */
export const MAX_LIGNES_SUIVI_VENTES = 1000

/**
 * Les échéanciers et les checklists de plusieurs ventes à la fois (page Ventes, étape H.13) :
 * deux lectures, quel que soit le nombre de ventes, rangées par vente.
 */
export async function lireSuiviVentes(
  client: SupabaseClient,
  transactionIds: readonly string[],
): Promise<Resultat<Map<string, DossierVente>>> {
  const parVente = new Map<string, DossierVente>(
    transactionIds.map((id) => [id, { echeances: [], pieces: [] }]),
  )
  if (transactionIds.length === 0) return { ok: true, donnees: parVente }
  const ids = [...transactionIds]
  const [echeances, pieces] = await Promise.all([
    listerPage(client, 'transactions_echeances', {
      filtres: [{ colonne: 'transaction_id', genre: 'parmi', valeur: ids }],
      tri: [{ colonne: 'echeance_le' }, { colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: MAX_LIGNES_SUIVI_VENTES,
    }),
    listerPage(client, 'transactions_pieces', {
      filtres: [{ colonne: 'transaction_id', genre: 'parmi', valeur: ids }],
      tri: [{ colonne: 'rang' }, { colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: MAX_LIGNES_SUIVI_VENTES,
    }),
  ])
  if (!echeances.ok) return echeances
  if (!pieces.ok) return pieces
  for (const echeance of echeances.donnees.lignes) {
    parVente.get(echeance.transaction_id)?.echeances.push(echeance)
  }
  for (const piece of pieces.donnees.lignes) {
    parVente.get(piece.transaction_id)?.pieces.push(piece)
  }
  return { ok: true, donnees: parVente }
}
