import type { SupabaseClient } from '@supabase/supabase-js'
import {
  appeler,
  archiver,
  compter,
  creer,
  lire,
  listerPage,
  modifier,
  type Resultat,
} from '../../lib/donnees'
import type { Activite } from '../activites/activites'
import { creerActivite } from '../activites/activites'
import type { Bien } from '../biens/biens'
import type { Contact } from '../contacts/contacts'
import { lireReglages } from '../reglages/reglages'
import type { Tache } from '../taches/taches'
import {
  texteJournal,
  valeursModele,
  type BrouillonModele,
  type CanalMessage,
  type ModeleMessage,
} from './modeles'

/**
 * Modèles de messages (étape 2.8) : lecture et écriture. La base donne les modèles de
 * départ au premier besoin (migration 0030) ; l'envoi consigné est une activité du journal.
 */

async function listerModeles(
  client: SupabaseClient,
  archives: 'sans' | 'avec',
): Promise<Resultat<ModeleMessage[]>> {
  const resultat = await listerPage(client, 'modeles_messages', {
    archives,
    tri: [{ colonne: 'created_at' }, { colonne: 'id' }],
    debut: 0,
    taille: 200,
  })
  return resultat.ok ? { ok: true, donnees: resultat.donnees.lignes } : resultat
}

/**
 * Les modèles du compte (sans les modèles retirés). Un compte qui n'en a encore aucun reçoit
 * d'abord les modèles de départ ; des modèles tous retirés ne reviennent pas.
 */
export async function lireModelesMessages(
  client: SupabaseClient,
): Promise<Resultat<ModeleMessage[]>> {
  const premier = await listerModeles(client, 'sans')
  if (!premier.ok || premier.donnees.length > 0) return premier
  const tous = await listerModeles(client, 'avec')
  if (!tous.ok || tous.donnees.length > 0) return premier
  const initialise = await appeler(client, 'initialiser_modeles_messages', {})
  if (!initialise.ok) return initialise
  return listerModeles(client, 'sans')
}

export function creerModeleMessage(
  client: SupabaseClient,
  brouillon: BrouillonModele,
): Promise<Resultat<ModeleMessage>> {
  return creer(client, 'modeles_messages', valeursModele(brouillon))
}

export function modifierModeleMessage(
  client: SupabaseClient,
  id: string,
  brouillon: BrouillonModele,
): Promise<Resultat<ModeleMessage>> {
  return modifier(client, 'modeles_messages', id, valeursModele(brouillon))
}

/** Retire un modèle (archivé) : il n'est plus proposé. */
export function retirerModeleMessage(client: SupabaseClient, id: string) {
  return archiver(client, 'modeles_messages', id)
}

/** Remet un modèle de départ à son texte conseillé. */
export async function retablirModeleMessage(
  client: SupabaseClient,
  id: string,
): Promise<Resultat<ModeleMessage>> {
  const resultat = await appeler(client, 'retablir_modele_message', { p_id: id })
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  return ligne === undefined
    ? { ok: false, erreur: { genre: 'introuvable', message: 'Ce modèle est introuvable.' } }
    : { ok: true, donnees: ligne }
}

/** Le nom affiché dans les Réglages, pour signer ; vide s'il n'est pas lisible. */
export async function lireSignature(client: SupabaseClient): Promise<string> {
  const reglages = await lireReglages(client)
  return reglages.ok ? reglages.donnees.nom_affiche : ''
}

/** Ce qu'il faut pour remplir un message, au-delà du contact. */
export type DonneesMessage = {
  signature: string
  bien: Bien | null
  rendezVous: Tache | null
  nbVisites: number | null
}

/**
 * Lit ce que les variables reprennent. Depuis une tâche : son bien, et elle-même si elle a
 * une heure. Depuis une fiche : le prochain rendez-vous du contact, et son bien.
 */
export async function lireDonneesMessage(
  client: SupabaseClient,
  depart: { contact: Contact; tache: Tache | null; bien: Bien | null },
  aujourdhui: string,
): Promise<Resultat<DonneesMessage>> {
  const signature = await lireSignature(client)
  let rendezVous: Tache | null = depart.tache?.heure != null ? depart.tache : null
  if (depart.tache === null) {
    const prochain = await listerPage(client, 'taches', {
      filtres: [
        { colonne: 'contact_id', genre: 'egal', valeur: depart.contact.id },
        { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
        { colonne: 'echeance', genre: 'min', valeur: aujourdhui },
        { colonne: 'heure', genre: 'nonVide' },
      ],
      tri: [{ colonne: 'echeance' }, { colonne: 'heure' }, { colonne: 'id' }],
      debut: 0,
      taille: 1,
    })
    if (!prochain.ok) return prochain
    rendezVous = prochain.donnees.lignes[0] ?? null
  }

  let bien = depart.bien
  const bienId = bien?.id ?? depart.tache?.bien_id ?? rendezVous?.bien_id ?? null
  if (bien === null && bienId !== null) {
    const lu = await lire(client, 'biens', bienId)
    if (!lu.ok) return lu
    bien = lu.donnees
  }

  let nbVisites: number | null = null
  if (bien !== null) {
    const visites = await compter(client, 'activites', {
      filtres: [
        { colonne: 'type', genre: 'egal', valeur: 'visite' },
        { colonne: 'bien_id', genre: 'egal', valeur: bien.id },
      ],
    })
    if (!visites.ok) return visites
    nbVisites = visites.donnees
  }
  return { ok: true, donnees: { signature, bien, rendezVous, nbVisites } }
}

/**
 * Consigne un message envoyé depuis l'application du téléphone : une activité « sms » ou
 * « courriel », datée de maintenant, avec le texte, liée au contact, au bien et au projet.
 */
export function consignerMessage(
  client: SupabaseClient,
  envoi: {
    canal: CanalMessage
    objet: string
    texte: string
    contactId: string
    bienId: string | null
    projetVendeurId: string | null
    projetAcquereurId: string | null
  },
): Promise<Resultat<Activite>> {
  return creerActivite(client, {
    type: envoi.canal,
    compte_rendu: texteJournal(envoi.canal, envoi.objet, envoi.texte),
    contact_id: envoi.contactId,
    bien_id: envoi.bienId,
    // Un seul projet à la fois (règle de la table).
    projet_vendeur_id: envoi.projetVendeurId,
    projet_acquereur_id: envoi.projetVendeurId === null ? envoi.projetAcquereurId : null,
  })
}
