import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, lister, type Ligne, type Resultat } from '../../lib/donnees'
import { adresseRendezVous } from '../aujourdhui/journee'
import { ficheDuRendezVous } from '../aujourdhui/maintenant'
import type { TacheAffichee } from '../taches/taches'
import { calendrierIcs, type EvenementAgenda } from './ics'

/**
 * Synchronisation de l'agenda (étape 2.9), dans un seul sens : du CRM vers l'agenda du
 * téléphone. Deux façons :
 * - un rendez-vous à la fois : « Ajouter à mon agenda » fabrique un fichier .ics ;
 * - tous les rendez-vous : un flux d'agenda (lien secret) auquel le téléphone s'abonne une
 *   fois, servi par la fonction Supabase « agenda ».
 */

export type FluxAgenda = Ligne<'agenda_flux'>

/** Nom de l'agenda dans l'application d'agenda. */
export const NOM_AGENDA = 'ImmoCRM'

/** Le sens unique, dit partout où l'agenda apparaît. */
export const SENS_UNIQUE =
  'Sens unique : du CRM vers votre agenda. Modifiez vos rendez-vous dans ImmoCRM ; un changement fait dans l’agenda n’y revient pas.'

/** Un rendez-vous est une tâche qui a une heure. */
export function estRendezVous(affichee: Pick<TacheAffichee, 'tache'>): boolean {
  return affichee.tache.heure !== null
}

/**
 * L'adresse publique du site, sans l'ancre : « https://exemple.github.io/ImmoCRM/ ». Les
 * liens vers les fiches s'y ajoutent (`#/biens/…`).
 */
export function adresseDuSite(origine: string, cheminBase: string): string {
  const chemin = cheminBase.startsWith('/') ? cheminBase : `/${cheminBase}`
  return `${origine.replace(/\/+$/, '')}${chemin.endsWith('/') ? chemin : `${chemin}/`}`
}

/** Le lien qui ouvre une page de l'application : `chemin` sans barre au début (`biens/…`). */
export function lienApplication(site: string, chemin: string): string {
  return `${site}#/${chemin.replace(/^\/+/, '')}`
}

/**
 * Le rendez-vous tel qu'il part vers l'agenda : titre, catégorie, date, heure, durée, lieu
 * (celui de l'écran Aujourd'hui : le lieu saisi, sinon l'adresse du bien, sinon celle du
 * contact) et lien vers la fiche du bien, sinon du contact, sinon la page Tâches. Ni motif,
 * ni téléphone. `null` : une tâche sans heure n'est pas un rendez-vous.
 */
export function evenementDepuisTache(
  affichee: TacheAffichee,
  site: string,
): EvenementAgenda | null {
  const { tache, bien, contact } = affichee
  if (tache.heure === null) return null
  const fiche = ficheDuRendezVous(affichee)
  return {
    id: tache.id,
    titre: tache.titre,
    categorie: tache.categorie,
    date: tache.echeance,
    heure: tache.heure,
    duree: tache.duree,
    lieu: adresseRendezVous(tache, bien, contact) ?? '',
    lien: lienApplication(site, fiche ?? '/taches'),
    modifieLe: tache.updated_at,
  }
}

/** Le contenu du fichier .ics d'un rendez-vous, ou `null` pour une tâche sans heure. */
export function fichierRendezVous(
  affichee: TacheAffichee,
  site: string,
  maintenant: Date,
): string | null {
  const evenement = evenementDepuisTache(affichee, site)
  if (evenement === null) return null
  return calendrierIcs([evenement], { nom: NOM_AGENDA, maintenant, flux: false })
}

/** Nom du fichier : « rendez-vous-2026-12-14-14h30.ics ». */
export function nomFichierRendezVous(tache: { echeance: string; heure: string | null }): string {
  const heure = (tache.heure ?? '').slice(0, 5).replace(':', 'h')
  return `rendez-vous-${tache.echeance}${heure === '' ? '' : `-${heure}`}.ics`
}

/** L'adresse du flux : la fonction Supabase « agenda », suivie du jeton. */
export function adresseFlux(urlSupabase: string, jeton: string): string {
  return `${urlSupabase.replace(/\/+$/, '')}/functions/v1/agenda/${jeton}.ics`
}

/** La même adresse en « webcal:// » : un toucher sur iPhone ou Mac propose l'abonnement. */
export function adresseWebcal(adresse: string): string {
  return adresse.replace(/^https?:\/\//, 'webcal://')
}

/** Lit le flux du compte connecté : `null` s'il n'a jamais été créé. */
export async function lireFluxAgenda(client: SupabaseClient): Promise<Resultat<FluxAgenda | null>> {
  const resultat = await lister(client, 'agenda_flux', { limite: 1 })
  return resultat.ok ? { ok: true, donnees: resultat.donnees[0] ?? null } : resultat
}

/** Tire un nouveau jeton : l'ancien lien cesse aussitôt de fonctionner. */
export function regenererJetonAgenda(
  client: SupabaseClient,
  site: string,
): Promise<Resultat<FluxAgenda>> {
  return appeler(client, 'regenerer_jeton_agenda', { p_adresse_site: site })
}

/** Coupe le flux : plus aucun lien ne fonctionne, jusqu'à la création d'un nouveau. */
export function couperFluxAgenda(client: SupabaseClient): Promise<Resultat<FluxAgenda>> {
  return appeler(client, 'couper_flux_agenda')
}

/** Le flux est-il actif (un lien fonctionne) ? */
export function fluxActif(flux: FluxAgenda | null): flux is FluxAgenda & { jeton: string } {
  return flux !== null && flux.jeton !== null
}
