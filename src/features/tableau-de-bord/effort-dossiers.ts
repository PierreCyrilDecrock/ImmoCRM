import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, dateDuJour, instantDeParis } from '../../lib/dates'
import { listerPage, type Filtre, type Resultat } from '../../lib/donnees'
import { completerActivites, type Activite, type ActiviteAffichee } from '../activites/activites'
import type { Contact } from '../contacts/contacts'
import type { CleIndicateur, SemainesPeriode } from './effort'

/**
 * Les dossiers derrière les tuiles de l'onglet Effort (étape H.15) : chaque chiffre de la
 * période ouvre la liste de ce qu'il compte. Les règles sont celles de la fonction
 * `effort_hebdomadaire` (migration 0036), redites ici pour lister les lignes une à une :
 * - un appel de prospection est un appel sans projet lié, à une personne qui n'est pas notaire
 *   et n'avait ni projet de vente ni projet d'achat ouvert ce jour-là (ou sans contact) ;
 * - une porte frappée est une activité « porte-à-porte » ; une estimation, une activité
 *   « estimation » (lues comme le journal, `lirePageActivites`) ;
 * - un nouveau contact est une fiche créée dans la période, archivée ou non, hors fiches
 *   absorbées par une fusion.
 * Une semaine va du lundi au dimanche, à l'heure de Paris.
 */

/** Au plus autant de lignes lues pour une liste (cinq lectures de 1 000). */
export const BORNE_DOSSIERS_EFFORT = 5000

const TAILLE_LECTURE = 1000

/** Un projet ouvert pour un contact : à partir de ce jour, l'appeler est du suivi. */
export type ProjetOuvert = { contactId: string; ouvertLe: string }

/**
 * Vrai si cet appel compte comme appel de prospection (la règle d'`effort_hebdomadaire`).
 * `roles` : les rôles du contact appelé (`null` s'il n'a pu être lu).
 */
export function estAppelProspection(
  activite: Pick<
    Activite,
    'type' | 'contact_id' | 'projet_vendeur_id' | 'projet_acquereur_id' | 'date_activite'
  >,
  roles: readonly string[] | null,
  projets: readonly ProjetOuvert[],
): boolean {
  if (activite.type !== 'appel') return false
  if (activite.projet_vendeur_id !== null || activite.projet_acquereur_id !== null) return false
  const contactId = activite.contact_id
  if (contactId === null) return true
  if (roles?.includes('notaire') === true) return false
  return !projets.some((p) => p.contactId === contactId && p.ouvertLe <= activite.date_activite)
}

/** Garde les appels de prospection parmi des appels lus avec leurs fiches. */
export function appelsDeProspection(
  appels: readonly ActiviteAffichee[],
  projets: readonly ProjetOuvert[],
): ActiviteAffichee[] {
  return appels.filter((a) => estAppelProspection(a.activite, a.contact?.roles ?? null, projets))
}

/** Lit toutes les lignes d'une requête, mille par mille, jusqu'à la borne. */
async function lireTout<T>(
  lirePage: (debut: number) => Promise<Resultat<{ lignes: T[] }>>,
): Promise<Resultat<T[]>> {
  const lignes: T[] = []
  for (let debut = 0; debut < BORNE_DOSSIERS_EFFORT; debut += TAILLE_LECTURE) {
    const page = await lirePage(debut)
    if (!page.ok) return page
    lignes.push(...page.donnees.lignes)
    if (page.donnees.lignes.length < TAILLE_LECTURE) break
  }
  return { ok: true, donnees: lignes }
}

/** Les ids par paquets, pour garder les adresses des requêtes courtes. */
function paquets(ids: readonly string[], taille = 150): string[][] {
  const resultat: string[][] = []
  for (let i = 0; i < ids.length; i += taille) resultat.push(ids.slice(i, i + taille))
  return resultat
}

const TRI_JOURNAL = [
  { colonne: 'date_activite', croissant: false },
  { colonne: 'heure', croissant: false },
  { colonne: 'created_at', croissant: false },
  { colonne: 'id', croissant: false },
] as const

/** Les projets (vente et achat, non archivés) des contacts donnés, avec leur jour d'ouverture. */
async function lireProjetsOuverts(
  client: SupabaseClient,
  contactIds: readonly string[],
): Promise<Resultat<ProjetOuvert[]>> {
  const projets: ProjetOuvert[] = []
  for (const ids of paquets(contactIds)) {
    for (const table of ['projets_vendeurs', 'projets_acquereurs'] as const) {
      const page = await listerPage(client, table, {
        filtres: [{ colonne: 'contact_id', genre: 'parmi', valeur: ids }],
        tri: [{ colonne: 'id' }],
        debut: 0,
        taille: TAILLE_LECTURE,
      })
      if (!page.ok) return page
      for (const p of page.donnees.lignes) {
        if (p.contact_id === null) continue
        projets.push({ contactId: p.contact_id, ouvertLe: dateDuJour(new Date(p.created_at)) })
      }
    }
  }
  return { ok: true, donnees: projets }
}

/** Les appels de prospection d'une période, du plus récent au plus ancien, avec leurs fiches. */
export async function lireAppelsProspection(
  client: SupabaseClient,
  semaines: Pick<SemainesPeriode, 'debut' | 'fin'>,
): Promise<Resultat<ActiviteAffichee[]>> {
  const filtres: Filtre<'activites'>[] = [
    { colonne: 'type', genre: 'egal', valeur: 'appel' },
    { colonne: 'date_activite', genre: 'min', valeur: semaines.debut },
    { colonne: 'date_activite', genre: 'max', valeur: semaines.fin },
    { colonne: 'projet_vendeur_id', genre: 'vide' },
    { colonne: 'projet_acquereur_id', genre: 'vide' },
  ]
  const appels = await lireTout((debut) =>
    listerPage(client, 'activites', { filtres, tri: TRI_JOURNAL, debut, taille: TAILLE_LECTURE }),
  )
  if (!appels.ok) return appels
  const affichees = await completerActivites(client, appels.donnees)
  if (!affichees.ok) return affichees
  const contactIds = [
    ...new Set(appels.donnees.flatMap((a) => (a.contact_id === null ? [] : [a.contact_id]))),
  ]
  const projets = await lireProjetsOuverts(client, contactIds)
  if (!projets.ok) return projets
  return { ok: true, donnees: appelsDeProspection(affichees.donnees, projets.donnees) }
}

/**
 * Les contacts créés dans la période (du lundi 0 h au lundi suivant 0 h, heure de Paris),
 * archivés compris, hors fiches absorbées par une fusion ; les plus récents d'abord.
 */
export function lireNouveauxContacts(
  client: SupabaseClient,
  semaines: Pick<SemainesPeriode, 'debut' | 'fin'>,
): Promise<Resultat<Contact[]>> {
  const filtres: Filtre<'contacts'>[] = [
    { colonne: 'created_at', genre: 'min', valeur: instantDeParis(semaines.debut, '00:00') },
    {
      colonne: 'created_at',
      genre: 'max',
      valeur: new Date(
        Date.parse(instantDeParis(ajouterJours(semaines.fin, 1), '00:00')) - 1,
      ).toISOString(),
    },
    { colonne: 'fusionne_dans_id', genre: 'vide' },
  ]
  return lireTout((debut) =>
    listerPage(client, 'contacts', {
      archives: 'avec',
      filtres,
      tri: [
        { colonne: 'created_at', croissant: false },
        { colonne: 'id', croissant: false },
      ],
      debut,
      taille: TAILLE_LECTURE,
    }),
  )
}

/** Les clés des listes de l'onglet Effort, dans l'adresse (`/tableau-de-bord/effort-appels`). */
export const CLES_EFFORT: readonly CleIndicateur[] = ['appels', 'portes', 'contacts', 'estimations']

/** Le type d'activité compté par une tuile qui se lit comme le journal. */
export const TYPE_DU_JOURNAL: Partial<Record<CleIndicateur, 'porte_a_porte' | 'estimation'>> = {
  portes: 'porte_a_porte',
  estimations: 'estimation',
}
