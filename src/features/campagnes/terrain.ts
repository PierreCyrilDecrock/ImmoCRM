import { dateDuJour, heureDuMoment } from '../../lib/dates'
import { RESULTATS_PORTE, type Cote, type Porte, type ResultatPorte } from './campagnes'

/**
 * Le mode terrain de la nouvelle interface (étape H.14, maquette r06). Fonctions pures,
 * testées ; l'écran est `src/pages/Terrain.tsx`.
 */

/** Les côtés, dans les mots de la maquette : « Impair », « Pair » ; « Tous » est gardé. */
export const COTES_TERRAIN: readonly { valeur: Cote; libelle: string; annonce: string }[] = [
  { valeur: 'impairs', libelle: 'Impair', annonce: 'Côté impair' },
  { valeur: 'pairs', libelle: 'Pair', annonce: 'Côté pair' },
  { valeur: 'tous', libelle: 'Tous', annonce: 'Les deux côtés à la suite' },
]

/** En tête du mode terrain : « rue de Paris · côté pair », « rue de Paris · les deux côtés ». */
export function rueEtCote(rue: string, cote: Cote): string {
  const cotes: Record<Cote, string> = {
    impairs: 'côté impair',
    pairs: 'côté pair',
    tous: 'les deux côtés',
  }
  return `${rue} · ${cotes[cote]}`
}

/**
 * Depuis quand une porte a été notée, pour « Dernières portes » : « à l’instant »,
 * « il y a 3 min », « il y a 1 h », puis « il y a 2 h ».
 */
export function ilYaMinutes(instant: number, maintenant: number): string {
  const minutes = Math.floor(Math.max(0, maintenant - instant) / 60000)
  if (minutes < 1) return 'à l’instant'
  if (minutes < 60) return `il y a ${minutes} min`
  return `il y a ${Math.floor(minutes / 60)} h`
}

/** Heure de la saisie d'une porte, lue au moment du geste (jamais pendant l'affichage). */
export function horodatagePorte(): number {
  return Date.now()
}

/** Deux touchers sur un résultat dans ce délai : le second est un rebond du doigt. */
const DELAI_DOUBLE_TOUCHER_MS = 500

export function toucherTropProche(precedent: number | null, instant: number): boolean {
  return precedent !== null && instant - precedent < DELAI_DOUBLE_TOUCHER_MS
}

/** Une porte notée que la base n'a pas encore : ce qui suffit pour la renvoyer. */
export type PorteEnAttente = {
  cle: number
  rueId: string
  numero: string
  resultat: ResultatPorte
  contactId?: string
  /** Le moment de la saisie : la porte est datée de là, même renvoyée plus tard. */
  le: number
}

/**
 * Ce qui reste à garder sur le téléphone : les portes pas encore enregistrées, sans le nom
 * de la personne (il est relu avec sa fiche). `null` s'il n'y a rien à garder.
 */
export function garderEnAttente(
  saisies: readonly (PorteEnAttente & {
    etat: 'envoi' | 'ok' | 'erreur'
    nomContact?: string
    message?: string
  })[],
): string | null {
  const restantes = saisies
    .filter((s) => s.etat !== 'ok')
    .map(({ cle, rueId, numero, resultat, contactId, le }): PorteEnAttente => ({
      cle,
      rueId,
      numero,
      resultat,
      contactId,
      le,
    }))
  return restantes.length === 0 ? null : JSON.stringify(restantes)
}

function estPorteEnAttente(valeur: unknown): valeur is PorteEnAttente {
  if (typeof valeur !== 'object' || valeur === null) return false
  const p = valeur as Record<string, unknown>
  return (
    typeof p.cle === 'number' &&
    typeof p.rueId === 'string' &&
    typeof p.numero === 'string' &&
    typeof p.le === 'number' &&
    RESULTATS_PORTE.some((r) => r.valeur === p.resultat) &&
    (p.contactId === undefined || typeof p.contactId === 'string')
  )
}

/** Relit les portes gardées ; un contenu abîmé ne fait pas tomber le mode terrain. */
export function lireEnAttente(brut: string | null): PorteEnAttente[] {
  if (brut === null) return []
  try {
    const lu: unknown = JSON.parse(brut)
    return Array.isArray(lu) ? lu.filter(estPorteEnAttente) : []
  } catch {
    return []
  }
}

/**
 * La porte de la base qui répond à une porte en attente, quand la réponse s'était perdue et pas
 * la demande : même rue, même numéro, même résultat, à la même minute.
 */
export function porteCorrespondante(
  attente: PorteEnAttente,
  portes: readonly Porte[],
): Porte | undefined {
  const moment = new Date(attente.le)
  const jour = dateDuJour(moment)
  const heure = heureDuMoment(moment)
  return portes.find(
    (p) =>
      p.zone_id === attente.rueId &&
      p.porte_numero === attente.numero &&
      p.porte_resultat === attente.resultat &&
      p.date_activite === jour &&
      p.heure.slice(0, 5) === heure,
  )
}

/** La base a-t-elle déjà cette porte ? */
export function dejaEnregistree(attente: PorteEnAttente, portes: readonly Porte[]): boolean {
  return porteCorrespondante(attente, portes) !== undefined
}

/** Une porte en attente vue comme un passage : elle compte pour « déjà frappée ». */
export function porteDeSaisie(attente: PorteEnAttente): Porte {
  const moment = new Date(attente.le)
  return {
    id: `attente-${attente.cle}`,
    zone_id: attente.rueId,
    porte_numero: attente.numero,
    porte_resultat: attente.resultat,
    contact_id: attente.contactId ?? null,
    date_activite: dateDuJour(moment),
    heure: heureDuMoment(moment),
    created_at: moment.toISOString(),
  }
}
