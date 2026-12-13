import type { SupabaseClient } from '@supabase/supabase-js'
import { listerPage, modifier, type Resultat } from '../../lib/donnees'
import type { Bien } from '../biens/biens'
import {
  colonnesPosition,
  PAUSE_ENTRE_RECHERCHES_MS,
  trouverPosition,
  type Position,
} from './adresses'

/**
 * Enregistrer la position d'un bien (étape 3.7). Elle est trouvée une fois à partir de
 * l'adresse, puis gardée sur le bien ; on la corrige à la main depuis la fiche. Quand
 * l'adresse change, la base efface l'ancienne position (migration 0041) et le bien redevient
 * « à placer ».
 */

/** Enregistre (ou efface, avec `null`) la position d'un bien. */
export function enregistrerPosition(
  client: SupabaseClient,
  bienId: string,
  position: Position | null,
): Promise<Resultat<Bien>> {
  return modifier(client, 'biens', bienId, colonnesPosition(position))
}

export type IssuePlacement = 'place' | 'introuvable' | { erreur: string }

/**
 * Cherche la position d'un bien d'après son adresse (numéro et voie, code postal, ville :
 * rien d'autre ne part vers le service d'adresses) et l'enregistre si elle est trouvée.
 */
export async function placerDapresAdresse(
  client: SupabaseClient,
  bien: Pick<Bien, 'id' | 'adresse' | 'code_postal' | 'ville'>,
): Promise<IssuePlacement> {
  const recherche = await trouverPosition({
    adresse: bien.adresse,
    code_postal: bien.code_postal,
    ville: bien.ville,
  })
  if (!recherche.ok) return { erreur: recherche.message }
  if (recherche.position === null) return 'introuvable'
  const enregistrement = await enregistrerPosition(client, bien.id, recherche.position)
  return enregistrement.ok ? 'place' : { erreur: enregistrement.erreur.message }
}

/** Nombre de biens placés d'un coup, au plus (environ deux minutes au rythme permis). */
export const BIENS_A_PLACER_MAX = 500

/** Les biens actifs pas encore placés sur la carte, les plus anciens d'abord. */
export async function lireBiensAPlacer(client: SupabaseClient): Promise<Resultat<Bien[]>> {
  const resultat = await listerPage(client, 'biens', {
    filtres: [{ colonne: 'latitude', genre: 'vide' }],
    tri: [{ colonne: 'created_at', croissant: true }, { colonne: 'id' }],
    debut: 0,
    taille: BIENS_A_PLACER_MAX,
  })
  if (!resultat.ok) return resultat
  return { ok: true, donnees: resultat.donnees.lignes }
}

export type BilanPlacement = {
  places: number
  introuvables: Pick<Bien, 'id' | 'adresse' | 'code_postal' | 'ville'>[]
  /** Le service ou la base a refusé : le placement s'est arrêté là. */
  erreur: string | null
}

/**
 * Place les biens l'un après l'autre, à cinq par seconde au plus (le service en permet 50) ;
 * `onAvance` reçoit le nombre de biens traités. S'arrête à la première erreur du service ou de
 * la base, ou quand `signal` est annulé.
 */
export async function placerLesBiens(
  client: SupabaseClient,
  biens: readonly Pick<Bien, 'id' | 'adresse' | 'code_postal' | 'ville'>[],
  options: {
    onAvance?: (traites: number) => void
    signal?: AbortSignal
    attendre?: (ms: number) => Promise<void>
  } = {},
): Promise<BilanPlacement> {
  const attendre =
    options.attendre ?? ((ms: number) => new Promise<void>((fin) => globalThis.setTimeout(fin, ms)))
  const bilan: BilanPlacement = { places: 0, introuvables: [], erreur: null }
  for (const [rang, bien] of biens.entries()) {
    if (options.signal?.aborted === true) break
    if (rang > 0) await attendre(PAUSE_ENTRE_RECHERCHES_MS)
    const issue = await placerDapresAdresse(client, bien)
    if (issue === 'place') bilan.places += 1
    else if (issue === 'introuvable') bilan.introuvables.push(bien)
    else {
      bilan.erreur = issue.erreur
      break
    }
    options.onAvance?.(rang + 1)
  }
  return bilan
}

/** Attente maximale de la recherche de position juste après un enregistrement. */
export const ATTENTE_PLACEMENT_MS = 3000

/**
 * Juste après l'enregistrement d'un bien sans position (adresse tapée à la main, ou changée) :
 * cherche sa position d'après l'adresse, sans faire attendre plus de 3 secondes. Si le service
 * ne répond pas à temps ou ne reconnaît pas l'adresse, le bien reste « à placer » : la fiche et
 * la carte le disent, et on le place plus tard.
 */
export async function placerApresEnregistrement(
  client: SupabaseClient,
  bien: Pick<Bien, 'id' | 'adresse' | 'code_postal' | 'ville' | 'latitude'>,
): Promise<IssuePlacement | 'deja_place' | 'trop_long'> {
  if (bien.latitude !== null) return 'deja_place'
  let minuterie: ReturnType<typeof setTimeout> | undefined
  const delai = new Promise<'trop_long'>((fin) => {
    minuterie = globalThis.setTimeout(() => fin('trop_long'), ATTENTE_PLACEMENT_MS)
  })
  const issue = await Promise.race([placerDapresAdresse(client, bien), delai])
  globalThis.clearTimeout(minuterie)
  return issue
}
