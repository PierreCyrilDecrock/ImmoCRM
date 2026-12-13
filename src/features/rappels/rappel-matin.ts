import type { SupabaseClient } from '@supabase/supabase-js'
import { enregistrerUnique, lister, type Ligne, type Resultat } from '../../lib/donnees'

/**
 * Rappel du matin (étape 4.6) : un courriel chaque matin à l'heure choisie, qui résume l'écran
 * Aujourd'hui, sans ouvrir l'application. Activable dans Réglages.
 *
 * Le site étant statique, l'envoi passe par la base : une tâche planifiée (pg_cron, toutes les
 * 5 minutes) appelle la fonction Supabase « rappel-matin » quand l'heure est venue, qui envoie
 * le courriel par le service Resend (clé rangée dans les secrets des fonctions Supabase).
 * Guide : docs/rappel-matin.md.
 */

export type RappelMatin = Ligne<'rappel_matin'>

/** Heure proposée par défaut. */
export const HEURE_PAR_DEFAUT = '07:30'

/** Les heures proposées : de 5 h à 11 h 45, par quart d'heure (la base refuse les autres). */
export const HEURES_RAPPEL: readonly { valeur: string; libelle: string }[] = Array.from(
  { length: (12 - 5) * 4 },
  (_, rang) => {
    const heures = 5 + Math.floor(rang / 4)
    const minutes = (rang % 4) * 15
    const valeur = `${String(heures).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
    return { valeur, libelle: `${heures} h${minutes === 0 ? '' : ` ${minutes}`}` }
  },
)

/** « 07:30:00 » ou « 07:30 » → « 07:30 » ; l'heure par défaut si elle est illisible. */
export function heureChoisie(heure: string | null | undefined): string {
  const valeur = (heure ?? '').slice(0, 5)
  return HEURES_RAPPEL.some((h) => h.valeur === valeur) ? valeur : HEURE_PAR_DEFAUT
}

/** L'adresse de la fonction d'envoi, sur le projet Supabase de l'application. */
export function adresseFonction(urlSupabase: string): string {
  return `${urlSupabase.replace(/\/+$/, '')}/functions/v1/rappel-matin`
}

/** L'adresse de la fonction est-elle de la forme que la base accepte ? */
export function adresseFonctionValable(adresse: string): boolean {
  return /^https:\/\/[a-z0-9]{10,40}\.supabase\.co\/functions\/v1\/rappel-matin$/.test(adresse)
}

/** Ce que la page dit de l'état du rappel. */
export type EtatRappel =
  | { genre: 'inactif' }
  | { genre: 'essai_en_attente' }
  | { genre: 'jamais_parti' }
  | { genre: 'parti'; le: string }
  | { genre: 'echec'; le: string; message: string }

export function etatRappel(rappel: RappelMatin | null): EtatRappel {
  if (rappel === null) return { genre: 'inactif' }
  if (rappel.essai_demande_le !== null) return { genre: 'essai_en_attente' }
  if (rappel.dernier_essai_le === null) {
    return rappel.actif ? { genre: 'jamais_parti' } : { genre: 'inactif' }
  }
  if (rappel.derniere_erreur.trim() !== '') {
    return { genre: 'echec', le: rappel.dernier_essai_le, message: rappel.derniere_erreur }
  }
  return { genre: 'parti', le: rappel.dernier_essai_le }
}

// ---------------------------------------------------------------------------
// Accès aux données
// ---------------------------------------------------------------------------

/** Le réglage du compte connecté ; `null` s'il n'a jamais été enregistré. */
export async function lireRappelMatin(
  client: SupabaseClient,
): Promise<Resultat<RappelMatin | null>> {
  const resultat = await lister(client, 'rappel_matin', { limite: 1 })
  return resultat.ok ? { ok: true, donnees: resultat.donnees[0] ?? null } : resultat
}

/**
 * Active ou coupe le rappel, ou change son heure. À chaque enregistrement, l'application note
 * l'adresse de son site (pour le lien du courriel) et celle de la fonction d'envoi.
 */
export function enregistrerRappelMatin(
  client: SupabaseClient,
  valeurs: { actif: boolean; heure: string; adresseSite: string; urlSupabase: string },
): Promise<Resultat<RappelMatin>> {
  const fonction = adresseFonction(valeurs.urlSupabase)
  return enregistrerUnique(
    client,
    'rappel_matin',
    {
      actif: valeurs.actif,
      heure: heureChoisie(valeurs.heure),
      adresse_site: valeurs.adresseSite,
      adresse_fonction: adresseFonctionValable(fonction) ? fonction : '',
    },
    'user_id',
  )
}

/** Demande un essai : le courriel part dans les 5 minutes, même si le rappel est coupé. */
export function demanderEssaiRappel(
  client: SupabaseClient,
  valeurs: { heure: string; adresseSite: string; urlSupabase: string },
  maintenant: Date = new Date(),
): Promise<Resultat<RappelMatin>> {
  const fonction = adresseFonction(valeurs.urlSupabase)
  return enregistrerUnique(
    client,
    'rappel_matin',
    {
      heure: heureChoisie(valeurs.heure),
      adresse_site: valeurs.adresseSite,
      adresse_fonction: adresseFonctionValable(fonction) ? fonction : '',
      essai_demande_le: maintenant.toISOString(),
    },
    'user_id',
  )
}
