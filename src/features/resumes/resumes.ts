import type { SupabaseClient } from '@supabase/supabase-js'
import { enregistrerUnique, listerPage, type Resultat } from '../../lib/donnees'
import type { Activite } from '../activites/activites'
import { nettoyerReponse, type EtatJournal, type ResumeContact } from './resume-contact'

/**
 * Accès aux résumés des contacts (table `resumes_contacts`, migration 0043) : une ligne par
 * contact, remplacée à chaque nouveau résumé.
 */

/** Le résumé enregistré d'un contact, ou `null` s'il n'y en a pas. */
export async function lireResumeContact(
  client: SupabaseClient,
  contactId: string,
): Promise<Resultat<ResumeContact | null>> {
  const page = await listerPage(client, 'resumes_contacts', {
    filtres: [{ colonne: 'contact_id', genre: 'egal', valeur: contactId }],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  if (!page.ok) return page
  return { ok: true, donnees: page.donnees.lignes[0] ?? null }
}

/**
 * L'état du journal du contact maintenant : le nombre de ses activités (retirées comprises)
 * et la plus récente modification, en une lecture d'une ligne.
 */
export async function lireEtatJournal(
  client: SupabaseClient,
  contactId: string,
): Promise<Resultat<EtatJournal>> {
  const page = await listerPage(client, 'activites', {
    archives: 'avec',
    filtres: [{ colonne: 'contact_id', genre: 'egal', valeur: contactId }],
    tri: [
      { colonne: 'updated_at', croissant: false },
      { colonne: 'id', croissant: false },
    ],
    debut: 0,
    taille: 1,
    compter: true,
  })
  if (!page.ok) return page
  return {
    ok: true,
    donnees: {
      nombre: page.donnees.total ?? page.donnees.lignes.length,
      majLe: page.donnees.lignes[0]?.updated_at ?? null,
    },
  }
}

/** Les activités dont un résumé est tiré, dans l'ordre de leurs repères (retirées comprises). */
export async function lireActivitesSources(
  client: SupabaseClient,
  ids: readonly string[],
): Promise<Resultat<Map<string, Activite>>> {
  if (ids.length === 0) return { ok: true, donnees: new Map() }
  const page = await listerPage(client, 'activites', {
    archives: 'avec',
    filtres: [{ colonne: 'id', genre: 'parmi', valeur: [...ids] }],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: ids.length,
  })
  if (!page.ok) return page
  return { ok: true, donnees: new Map(page.donnees.lignes.map((a) => [a.id, a])) }
}

/**
 * Enregistre la réponse de l'IA comme résumé du contact, avec les activités fournies et
 * l'état du journal au moment où la demande a été préparée.
 */
export function enregistrerResumeContact(
  client: SupabaseClient,
  contactId: string,
  reponse: string,
  demande: { activitesIds: readonly string[]; journal: EtatJournal },
): Promise<Resultat<ResumeContact>> {
  return enregistrerUnique(
    client,
    'resumes_contacts',
    {
      contact_id: contactId,
      texte: nettoyerReponse(reponse) ?? '',
      activites_ids: [...demande.activitesIds],
      activites_nombre: demande.journal.nombre,
      activites_maj_le: demande.journal.majLe,
    },
    ['user_id', 'contact_id'],
  )
}
