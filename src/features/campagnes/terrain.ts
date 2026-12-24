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
 * La base a-t-elle déjà cette porte ? (La réponse s'était perdue, pas la demande.) Même rue,
 * même numéro, même résultat, à la même minute.
 */
export function dejaEnregistree(attente: PorteEnAttente, portes: readonly Porte[]): boolean {
  const moment = new Date(attente.le)
  const jour = dateDuJour(moment)
  const heure = heureDuMoment(moment)
  return portes.some(
    (p) =>
      p.zone_id === attente.rueId &&
      p.porte_numero === attente.numero &&
      p.porte_resultat === attente.resultat &&
      p.date_activite === jour &&
      p.heure.slice(0, 5) === heure,
  )
}
