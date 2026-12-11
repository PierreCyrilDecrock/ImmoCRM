import type { SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { enregistrerUnique, type Resultat } from '../../lib/donnees'

/**
 * Alertes traitées ou reportées (table `alertes_reportees`, étape 2.10) : une alerte masquée
 * ne revient pas avant le jour indiqué, et jamais le jour même. L'alerte revient d'elle-même
 * si elle tient toujours ; si elle est réglée entre-temps (échéance tenue, avenant signé…),
 * elle ne revient pas.
 */
export async function masquerAlerte(
  client: SupabaseClient,
  cle: string,
  jusquAu: string,
  motif: 'traitee' | 'reportee',
): Promise<Resultat<null>> {
  const resultat = await enregistrerUnique(
    client,
    'alertes_reportees',
    { cle, jusqu_au: jusquAu, motif },
    ['user_id', 'cle'],
  )
  return resultat.ok ? { ok: true, donnees: null } : resultat
}

/**
 * Le nombre d'alertes en retard, publié par l'écran Aujourd'hui à chaque lecture et porté
 * par la pastille de son entrée dans la navigation. `null` : pas encore connu, pas de
 * pastille. L'écran Aujourd'hui étant la page d'accueil, il est lu dès l'ouverture.
 */
let alertesEnRetard: number | null = null
const abonnes = new Set<() => void>()

export function publierAlertesEnRetard(nombre: number | null): void {
  if (nombre === alertesEnRetard) return
  alertesEnRetard = nombre
  for (const prevenir of abonnes) prevenir()
}

function sAbonner(prevenir: () => void): () => void {
  abonnes.add(prevenir)
  return () => abonnes.delete(prevenir)
}

export function useAlertesEnRetard(): number | null {
  return useSyncExternalStore(
    sAbonner,
    () => alertesEnRetard,
    () => null,
  )
}
