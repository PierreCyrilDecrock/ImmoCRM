import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, type Resultat } from '../../lib/donnees'
import { erreurDonnees } from '../../lib/erreurs-donnees'

/**
 * Usage de Supabase (étape 4.6) : la taille de la base et la place des fichiers, face aux
 * limites de l'offre gratuite (vérifiées dans la documentation de Supabase le 18/11/2026 et
 * le 13/12/2026). Au-delà de 500 Mo, la base passe en lecture seule : il faut le voir venir.
 */

/** Taille maximale de la base dans l'offre gratuite : 500 Mo. */
export const LIMITE_BASE = 500 * 1000 * 1000

/** Place maximale des fichiers (photos, justificatifs) dans l'offre gratuite : 1 Go. */
export const LIMITE_FICHIERS = 1000 * 1000 * 1000

/** Part d'une limite à partir de laquelle on avertit. */
export const SEUIL_AVERTISSEMENT = 80

/** Part d'une limite à partir de laquelle il devient urgent d'agir. */
export const SEUIL_URGENCE = 95

export type UsageSupabase = { baseOctets: number; fichiers: number; fichiersOctets: number }

export type MesureUsage = {
  octets: number
  limite: number
  /** Part de la limite, de 0 à 100. */
  pourcentage: number
  /** Atteint ou dépasse 80 % de la limite. */
  avertir: boolean
  niveau: 'normal' | 'alerte' | 'danger'
}

export function mesurer(octets: number, limite: number): MesureUsage {
  const pourcentage = limite <= 0 ? 100 : Math.min(100, Math.max(0, (octets / limite) * 100))
  const avertir = pourcentage >= SEUIL_AVERTISSEMENT
  const niveau = pourcentage >= SEUIL_URGENCE ? 'danger' : avertir ? 'alerte' : 'normal'
  return { octets, limite, pourcentage, avertir, niveau }
}

export async function lireUsageSupabase(client: SupabaseClient): Promise<Resultat<UsageSupabase>> {
  const resultat = await appeler(client, 'usage_supabase')
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  if (ligne === undefined) return { ok: false, erreur: erreurDonnees('inconnue') }
  return {
    ok: true,
    donnees: {
      baseOctets: Number(ligne.base_octets),
      fichiers: Number(ligne.fichiers),
      fichiersOctets: Number(ligne.fichiers_octets),
    },
  }
}
