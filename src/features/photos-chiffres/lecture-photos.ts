import type { SupabaseClient } from '@supabase/supabase-js'
import { listerColonnes, type Ligne, type Resultat } from '../../lib/donnees'

/** Relire les photos régulières (étape J.10) : un genre, depuis une période, de la plus ancienne. */
export type PhotoLue = Pick<Ligne<'photos_chiffres'>, 'periode' | 'created_at' | 'chiffres'>

export function lirePhotos(
  client: SupabaseClient,
  genre: 'revenu' | 'hygiene' | 'zone',
  depuis: string,
  zoneId?: string,
): Promise<Resultat<PhotoLue[]>> {
  return listerColonnes(client, 'photos_chiffres', ['periode', 'created_at', 'chiffres'], {
    filtres: [
      { colonne: 'genre', genre: 'egal', valeur: genre },
      { colonne: 'periode', genre: 'min', valeur: depuis },
      ...(zoneId === undefined
        ? []
        : [{ colonne: 'zone_id', genre: 'egal', valeur: zoneId } as const]),
    ],
    tri: [{ colonne: 'periode' }, { colonne: 'id' }],
  })
}
