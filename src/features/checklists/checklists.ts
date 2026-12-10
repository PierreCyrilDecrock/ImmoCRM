import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, archiver, creer, listerPage, modifier, type Resultat } from '../../lib/donnees'
import type {
  LigneChecklist,
  LigneModele,
  NomModele,
  ValeursLigne,
  ValeursLigneModele,
} from './regles-checklist'

/**
 * Checklists (étape 2.5) : lecture et écriture. La base crée la checklist de mise en vente à
 * la signature d'un mandat et celle des pièces à l'ouverture d'une vente, d'après les modèles
 * du compte ; elle crée la tâche de chaque ligne datée et refuse de cocher une annonce
 * incomplète ou une diffusion pendant la rétractation (migration 0024).
 */

/** La checklist de mise en vente d'un mandat, dans l'ordre (sans les lignes retirées). */
export async function lireChecklistMandat(
  client: SupabaseClient,
  mandatId: string,
): Promise<Resultat<LigneChecklist[]>> {
  const resultat = await listerPage(client, 'mandats_checklist', {
    filtres: [{ colonne: 'mandat_id', genre: 'egal', valeur: mandatId }],
    tri: [{ colonne: 'rang' }, { colonne: 'created_at' }, { colonne: 'id' }],
    debut: 0,
    taille: 100,
  })
  return resultat.ok ? { ok: true, donnees: resultat.donnees.lignes } : resultat
}

/** Ajoute une ligne à la checklist d'un mandat ; datée, elle reçoit sa tâche. */
export function ajouterLigneChecklist(
  client: SupabaseClient,
  mandatId: string,
  rang: number,
  valeurs: ValeursLigne,
): Promise<Resultat<LigneChecklist>> {
  return creer(client, 'mandats_checklist', { ...valeurs, mandat_id: mandatId, rang })
}

/** Modifie une ligne (nom, date, fait le, note) ; sa tâche suit. */
export function modifierLigneChecklist(
  client: SupabaseClient,
  id: string,
  valeurs: Partial<ValeursLigne>,
): Promise<Resultat<LigneChecklist>> {
  return modifier(client, 'mandats_checklist', id, valeurs)
}

/** Retire une ligne de la checklist (archivée) ; sa tâche est annulée. */
export function retirerLigneChecklist(client: SupabaseClient, id: string) {
  return archiver(client, 'mandats_checklist', id)
}

/** Ce qui manque à l'annonce du bien d'un mandat, selon la base. */
export async function lireManquesAnnonce(
  client: SupabaseClient,
  mandatId: string,
): Promise<Resultat<string[]>> {
  const resultat = await appeler(client, 'manques_annonce', { p_mandat: mandatId })
  return resultat.ok ? { ok: true, donnees: resultat.donnees ?? [] } : resultat
}

// ---------------------------------------------------------------------------
// Modèles (Réglages)
// ---------------------------------------------------------------------------

/**
 * Les lignes d'un modèle, dans l'ordre. Un compte sans modèle reçoit d'abord les modèles
 * conseillés (la base le fait aussi à la première signature).
 */
export async function lireModele(
  client: SupabaseClient,
  modele: NomModele,
): Promise<Resultat<LigneModele[]>> {
  const lire = () =>
    listerPage(client, 'checklists_modeles', {
      filtres: [{ colonne: 'modele', genre: 'egal', valeur: modele }],
      tri: [{ colonne: 'rang' }, { colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: 200,
    })
  const premier = await lire()
  if (!premier.ok) return premier
  if (premier.donnees.lignes.length > 0) return { ok: true, donnees: premier.donnees.lignes }
  const {
    data: { user },
  } = await client.auth.getUser()
  if (user === null) return { ok: true, donnees: [] }
  const initialise = await appeler(client, 'initialiser_modeles_checklists', { p_user: user.id })
  if (!initialise.ok) return initialise
  const second = await lire()
  return second.ok ? { ok: true, donnees: second.donnees.lignes } : second
}

export function ajouterLigneModele(
  client: SupabaseClient,
  modele: NomModele,
  rang: number,
  valeurs: ValeursLigneModele,
): Promise<Resultat<LigneModele>> {
  return creer(client, 'checklists_modeles', { ...valeurs, modele, rang })
}

export function modifierLigneModele(
  client: SupabaseClient,
  id: string,
  valeurs: Partial<ValeursLigneModele> & { rang?: number },
): Promise<Resultat<LigneModele>> {
  return modifier(client, 'checklists_modeles', id, valeurs)
}

/** Retire une ligne du modèle (archivée). Les lignes de contrôle ne se retirent pas. */
export function retirerLigneModele(client: SupabaseClient, id: string) {
  return archiver(client, 'checklists_modeles', id)
}

/** Enregistre un nouvel ordre : les rangs des lignes qui changent, l'un après l'autre. */
export async function ordonnerModele(
  client: SupabaseClient,
  rangs: readonly { id: string; rang: number }[],
): Promise<Resultat<null>> {
  for (const { id, rang } of rangs) {
    const resultat = await modifierLigneModele(client, id, { rang })
    if (!resultat.ok) return resultat
  }
  return { ok: true, donnees: null }
}

/** Revient au modèle conseillé ; les checklists déjà créées ne changent pas. */
export function retablirModele(
  client: SupabaseClient,
  modele: NomModele,
): Promise<Resultat<number>> {
  return appeler(client, 'retablir_modele_checklist', { p_modele: modele })
}
