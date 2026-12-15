import type { Cote } from './campagnes'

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
