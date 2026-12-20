import type { SupabaseClient } from '@supabase/supabase-js'
import { ecartJours } from '../../lib/dates'
import { appeler, type Resultat } from '../../lib/donnees'
import type { Json } from '../../lib/types-base'

/**
 * La carte du secteur (étape 3.7) : chaque bien connu y apparaît avec la couleur de sa
 * situation (jamais contacté, en veille, en mandat, vendu…). Elle montre où prospecter. Les
 * règles sont ici, en fonctions pures testées ; l'affichage est dans `CarteSecteur.tsx` (la
 * carte, avec Leaflet) et la page `src/pages/CarteSecteur.tsx`.
 */

// ---------------------------------------------------------------------------
// Catégories de couleur
// ---------------------------------------------------------------------------

export type CategorieCarte =
  'jamais' | 'contacte' | 'veille' | 'estimation' | 'mandat' | 'vendu' | 'retire'

/**
 * Les catégories, dans l'ordre de la légende. La couleur est un nom défini dans
 * `src/index.css` (`--carte-…`), la même en clair et en sombre (le fond de carte reste clair).
 * `classe` sert à la légende ; la carte lit la variable (`variable`) pour dessiner les points.
 */
export const CATEGORIES_CARTE: readonly {
  valeur: CategorieCarte
  libelle: string
  detail: string
  classe: string
  variable: string
}[] = [
  {
    valeur: 'jamais',
    libelle: 'Jamais contacté',
    detail: 'Repéré, aucun échange noté',
    classe: 'bg-carte-jamais',
    variable: '--carte-jamais',
  },
  {
    valeur: 'contacte',
    libelle: 'Déjà contacté',
    detail: 'Repéré, au moins un échange',
    classe: 'bg-carte-contacte',
    variable: '--carte-contacte',
  },
  {
    valeur: 'veille',
    libelle: 'Propriétaire en veille',
    detail: 'Statut « En veille », ou propriétaire en veille',
    classe: 'bg-carte-veille',
    variable: '--carte-veille',
  },
  {
    valeur: 'estimation',
    libelle: 'En estimation',
    detail: 'Statut « En estimation »',
    classe: 'bg-carte-estimation',
    variable: '--carte-estimation',
  },
  {
    valeur: 'mandat',
    libelle: 'En mandat',
    detail: 'En mandat ou sous offre',
    classe: 'bg-carte-mandat',
    variable: '--carte-mandat',
  },
  {
    valeur: 'vendu',
    libelle: 'Vendu',
    detail: 'Statut « Vendu »',
    classe: 'bg-carte-vendu',
    variable: '--carte-vendu',
  },
  {
    valeur: 'retire',
    libelle: 'Retiré',
    detail: 'Statut « Retiré »',
    classe: 'bg-carte-retire',
    variable: '--carte-retire',
  },
]

/**
 * La catégorie d'un bien : son statut, sauf pour un bien simplement repéré, qui est
 * « propriétaire en veille » quand l'un de ses propriétaires est en température « Veille »
 * (recette de la version 3), sinon « jamais contacté » tant qu'aucun échange n'est noté (sur
 * le bien, avec un propriétaire, ou une porte frappée à son numéro où quelqu'un a répondu),
 * « déjà contacté » ensuite. Un statut inconnu est traité comme repéré.
 */
export function categorieBien(
  statut: string,
  dernierEchange: string | null,
  proprietaireVeille = false,
): CategorieCarte {
  switch (statut) {
    case 'en_veille':
      return 'veille'
    case 'en_estimation':
      return 'estimation'
    case 'en_mandat':
    case 'sous_offre':
      return 'mandat'
    case 'vendu':
      return 'vendu'
    case 'retire':
      return 'retire'
    default:
      if (proprietaireVeille) return 'veille'
      return dernierEchange === null ? 'jamais' : 'contacte'
  }
}

export function libelleCategorie(categorie: CategorieCarte): string {
  return CATEGORIES_CARTE.find((c) => c.valeur === categorie)?.libelle ?? categorie
}

// ---------------------------------------------------------------------------
// Les points (fonction carte_biens de la migration 0041)
// ---------------------------------------------------------------------------

export type PointCarte = {
  id: string
  latitude: number
  longitude: number
  statut: string
  type: string
  /** La rue du bien (zone), ou `null`. */
  zoneId: string | null
  /** Dernier échange, `AAAA-MM-JJ`, ou `null` (jamais). */
  dernierEchange: string | null
  /** Un propriétaire du bien est en température « Veille ». */
  proprietaireVeille: boolean
  /**
   * Position « au centre de la commune », faute d'adresse précise : le bien n'entre dans
   * aucune zone dessinée (décision D11).
   */
  approximative: boolean
  categorie: CategorieCarte
}

export type DonneesCarte = { points: PointCarte[]; aPlacer: number }

const estTexte = (valeur: Json | undefined): valeur is string => typeof valeur === 'string'
const estNombre = (valeur: Json | undefined): valeur is number =>
  typeof valeur === 'number' && Number.isFinite(valeur)

/**
 * Lit la réponse de `carte_biens` : chaque point est une ligne compacte
 * `[id, latitude, longitude, statut, type, rue, dernier échange, propriétaire en veille, position approximative]`
 * (le dernier élément depuis la migration 0042 ; absent : faux). Une ligne illisible est
 * écartée ; une réponse inattendue donne une carte vide.
 */
export function lireDonneesCarte(valeur: Json): DonneesCarte {
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) {
    return { points: [], aPlacer: 0 }
  }
  const lignes = Array.isArray(valeur.points) ? valeur.points : []
  const points: PointCarte[] = []
  for (const ligne of lignes) {
    if (!Array.isArray(ligne)) continue
    const [id, latitude, longitude, statut, type, zone, jour, veille, approximative] = ligne
    if (!estTexte(id) || !estNombre(latitude) || !estNombre(longitude)) continue
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue
    const statutLu = estTexte(statut) ? statut : 'repere'
    const dernierEchange = estTexte(jour) ? jour : null
    const proprietaireVeille = veille === true
    points.push({
      id,
      latitude,
      longitude,
      statut: statutLu,
      type: estTexte(type) ? type : '',
      zoneId: estTexte(zone) ? zone : null,
      dernierEchange,
      proprietaireVeille,
      approximative: approximative === true,
      categorie: categorieBien(statutLu, dernierEchange, proprietaireVeille),
    })
  }
  const aPlacer = estNombre(valeur.a_placer) ? valeur.a_placer : 0
  return { points, aPlacer }
}

/** Lit les points de la carte : tous les biens placés, en une seule réponse. */
export async function lireCarte(client: SupabaseClient): Promise<Resultat<DonneesCarte>> {
  const resultat = await appeler(client, 'carte_biens')
  if (!resultat.ok) return resultat
  return { ok: true, donnees: lireDonneesCarte(resultat.donnees) }
}

// ---------------------------------------------------------------------------
// Filtres
// ---------------------------------------------------------------------------

export type AncienneteEchange = 'toutes' | 'recent' | 'moyen' | 'ancien' | 'jamais'

export const ANCIENNETES_ECHANGE: readonly { valeur: AncienneteEchange; libelle: string }[] = [
  { valeur: 'toutes', libelle: 'Tous' },
  { valeur: 'recent', libelle: 'Moins de 3 mois' },
  { valeur: 'moyen', libelle: '3 à 12 mois' },
  { valeur: 'ancien', libelle: "Plus d'un an" },
  { valeur: 'jamais', libelle: 'Aucun échange' },
]

/** Bornes de l'ancienneté du dernier échange, en jours. */
export const JOURS_RECENT = 91
export const JOURS_ANCIEN = 365

export type FiltresCarte = {
  /** Catégories montrées ; vide : toutes. */
  categories: readonly CategorieCarte[]
  /** Types de bien montrés (appartement, maison…) ; vide : tous. */
  types: readonly string[]
  /** Zone (secteur, quartier ou rue) ; `null` : toutes. */
  zoneId: string | null
  anciennete: AncienneteEchange
}

export const FILTRES_CARTE_VIDES: FiltresCarte = {
  categories: [],
  types: [],
  zoneId: null,
  anciennete: 'toutes',
}

/** Nombre de filtres actifs, pour le bouton « Filtres (2) ». */
export function nombreFiltres(filtres: FiltresCarte): number {
  return (
    (filtres.categories.length > 0 ? 1 : 0) +
    (filtres.types.length > 0 ? 1 : 0) +
    (filtres.zoneId !== null ? 1 : 0) +
    (filtres.anciennete !== 'toutes' ? 1 : 0)
  )
}

/** L'ancienneté du dernier échange d'un bien, au jour donné. */
export function ancienneteDe(dernierEchange: string | null, aujourdhui: string): AncienneteEchange {
  if (dernierEchange === null) return 'jamais'
  const jours = ecartJours(dernierEchange, aujourdhui)
  if (jours < JOURS_RECENT) return 'recent'
  if (jours < JOURS_ANCIEN) return 'moyen'
  return 'ancien'
}

/**
 * Les zones contenues dans une zone, elle comprise : un secteur contient ses quartiers et ses
 * rues, un quartier ses rues. Les zones archivées ne sont pas parcourues.
 */
export function zonesContenues(
  zones: readonly { id: string; parent_id: string | null }[],
  zoneId: string,
): Set<string> {
  const enfants = new Map<string, string[]>()
  for (const zone of zones) {
    if (zone.parent_id === null) continue
    const liste = enfants.get(zone.parent_id) ?? []
    liste.push(zone.id)
    enfants.set(zone.parent_id, liste)
  }
  const contenues = new Set<string>([zoneId])
  const aVoir = [zoneId]
  while (aVoir.length > 0) {
    const courante = aVoir.pop()
    if (courante === undefined) break
    for (const enfant of enfants.get(courante) ?? []) {
      if (contenues.has(enfant)) continue
      contenues.add(enfant)
      aVoir.push(enfant)
    }
  }
  return contenues
}

/**
 * Toucher une situation dans la colonne des filtres (étape H.14, maquette r01) : sans filtre,
 * elle est **isolée** (seule montrée) ; une situation déjà montrée se retire, une autre
 * s'ajoute. Retirer la dernière remontre tout. L'ordre suit la légende.
 */
export function toucherCategorie(
  actuelles: readonly CategorieCarte[],
  categorie: CategorieCarte,
): CategorieCarte[] {
  const suivantes = actuelles.includes(categorie)
    ? actuelles.filter((c) => c !== categorie)
    : [...actuelles, categorie]
  return CATEGORIES_CARTE.map((c) => c.valeur).filter((c) => suivantes.includes(c))
}

/** En tête de la carte : « 64 biens placés · 3 sans position ». */
export function resumePlacement(places: number, aPlacer: number): string {
  const nombre = (n: number) => n.toLocaleString('fr-FR')
  const debut =
    places === 0
      ? 'Aucun bien placé'
      : `${nombre(places)} bien${places > 1 ? 's' : ''} placé${places > 1 ? 's' : ''}`
  return aPlacer === 0 ? debut : `${debut} · ${nombre(aPlacer)} sans position`
}

/** Les points qui passent tous les filtres. */
export function filtrerPoints(
  points: readonly PointCarte[],
  filtres: FiltresCarte,
  options: { aujourdhui: string; zonesRetenues: Set<string> | null },
): PointCarte[] {
  const categories = new Set(filtres.categories)
  const types = new Set(filtres.types)
  return points.filter(
    (point) =>
      (categories.size === 0 || categories.has(point.categorie)) &&
      (types.size === 0 || types.has(point.type)) &&
      (options.zonesRetenues === null ||
        (point.zoneId !== null && options.zonesRetenues.has(point.zoneId))) &&
      (filtres.anciennete === 'toutes' ||
        ancienneteDe(point.dernierEchange, options.aujourdhui) === filtres.anciennete),
  )
}

/** Nombre de points par catégorie, pour la légende. */
export function compterParCategorie(
  points: readonly { categorie: CategorieCarte }[],
): Record<CategorieCarte, number> {
  const comptes: Record<CategorieCarte, number> = {
    jamais: 0,
    contacte: 0,
    veille: 0,
    estimation: 0,
    mandat: 0,
    vendu: 0,
    retire: 0,
  }
  for (const point of points) comptes[point.categorie] += 1
  return comptes
}

// ---------------------------------------------------------------------------
// Regroupement des points proches
// ---------------------------------------------------------------------------

/** Un point placé à l'écran, en pixels de la carte au zoom courant. */
export type PointEcran = { x: number; y: number; indice: number }

/** Un groupe de points proches : sa position (le centre de ses points) et ses membres. */
export type Groupe = { x: number; y: number; indices: number[] }

/**
 * Regroupe les points à moins de `rayon` pixels les uns des autres, comme on le voit à
 * l'écran : chaque point non encore pris rassemble ceux qui l'entourent (grille de cases de
 * la taille du rayon, on ne regarde que les neuf cases voisines). Linéaire en nombre de
 * points : quelques millisecondes pour plusieurs milliers. Le résultat ne dépend que des
 * positions et de l'ordre des points.
 */
export function regrouper(points: readonly PointEcran[], rayon: number): Groupe[] {
  const cases = new Map<string, number[]>()
  const cle = (cx: number, cy: number) => `${cx}:${cy}`
  points.forEach((point, rang) => {
    const k = cle(Math.floor(point.x / rayon), Math.floor(point.y / rayon))
    const liste = cases.get(k) ?? []
    liste.push(rang)
    cases.set(k, liste)
  })
  const pris = new Uint8Array(points.length)
  const rayon2 = rayon * rayon
  const groupes: Groupe[] = []
  points.forEach((point, rang) => {
    if (pris[rang] === 1) return
    pris[rang] = 1
    const membres = [rang]
    const cx = Math.floor(point.x / rayon)
    const cy = Math.floor(point.y / rayon)
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (const autre of cases.get(cle(cx + dx, cy + dy)) ?? []) {
          if (pris[autre] === 1) continue
          const voisin = points[autre]
          if (voisin === undefined) continue
          const ex = voisin.x - point.x
          const ey = voisin.y - point.y
          if (ex * ex + ey * ey > rayon2) continue
          pris[autre] = 1
          membres.push(autre)
        }
      }
    }
    let sx = 0
    let sy = 0
    const indices: number[] = []
    for (const membre of membres) {
      const p = points[membre]
      if (p === undefined) continue
      sx += p.x
      sy += p.y
      indices.push(p.indice)
    }
    groupes.push({ x: sx / indices.length, y: sy / indices.length, indices })
  })
  return groupes
}

/**
 * Le dégradé circulaire d'un groupe : une part par catégorie, dans l'ordre de la légende,
 * proportionnelle à son nombre de biens. Les couleurs sont des variables CSS.
 */
export function partsGroupe(
  comptes: Record<CategorieCarte, number>,
): { variable: string; debut: number; fin: number }[] {
  const total = CATEGORIES_CARTE.reduce((somme, c) => somme + comptes[c.valeur], 0)
  if (total === 0) return []
  const parts: { variable: string; debut: number; fin: number }[] = []
  let cumul = 0
  for (const categorie of CATEGORIES_CARTE) {
    const nombre = comptes[categorie.valeur]
    if (nombre === 0) continue
    const debut = cumul / total
    cumul += nombre
    parts.push({ variable: categorie.variable, debut, fin: cumul / total })
  }
  return parts
}

/** Libellé d'un groupe : « 1 234 biens », lu par les lecteurs d'écran. */
export function libelleGroupe(nombre: number): string {
  return `${nombre.toLocaleString('fr-FR')} bien${nombre > 1 ? 's' : ''} — toucher pour approcher`
}

/** Écrit un nombre court pour une bulle : 1 234 → « 1,2 k ». */
export function nombreCourt(nombre: number): string {
  if (nombre < 1000) return String(nombre)
  const milliers = Math.round(nombre / 100) / 10
  return `${milliers.toLocaleString('fr-FR')} k`
}
