/**
 * La couche des découpages officiels (étape I.6) : communes, quartiers et IRIS, montrés sur la
 * carte comme un fond, avec quelques chiffres. Ce fichier ne contient que des fonctions pures :
 * lecture des fichiers de `public/donnees-territoire/`, comptage des biens, placement des
 * libellés et estimation des habitants d'une zone. Rien n'est écrit en base : une zone ne
 * dépend jamais de ces découpages.
 */

import { accorder } from '../../lib/nombres'
import { contourVersTrace } from '../zones/contour'

export type Decoupage = 'communes' | 'quartiers' | 'iris'
export type ChoixDecoupage = 'aucune' | Decoupage

export const DECOUPAGES: readonly { valeur: Decoupage; libelle: string }[] = [
  { valeur: 'communes', libelle: 'Communes' },
  { valeur: 'quartiers', libelle: 'Quartiers' },
  { valeur: 'iris', libelle: 'IRIS' },
]

/** Position `[longitude, latitude]`, comme dans un fichier GeoJSON. */
export type Position = readonly [number, number]
/** Un polygone : son contour extérieur, puis ses trous éventuels. */
export type Polygone = readonly (readonly Position[])[]

export type RectangleLonLat = { minLon: number; maxLon: number; minLat: number; maxLat: number }

/** Une unité du découpage (une commune, un quartier ou un IRIS), prête à dessiner et à compter. */
export type UniteDecoupage = {
  code: string
  nom: string
  /** Le nom de la commune, pour un IRIS ; `null` sinon. */
  commune: string | null
  polygones: readonly Polygone[]
  rect: RectangleLonLat
  /** Habitants (recensement), `null` si le chiffre manque. */
  habitants: number | null
  /** Part des résidences principales occupées par leur propriétaire, en %, ou `null`. */
  partProprietaires: number | null
}

/** Le fichier des chiffres : `code → [habitants, part de propriétaires en %]`. */
export type ChiffresTerritoire = {
  millesime: string
  communes: Readonly<Record<string, readonly [number | null, number | null]>>
  iris: Readonly<Record<string, readonly [number | null, number | null]>>
}

/** Le petit fichier d'index : ce qui est disponible, et les mentions à afficher. */
export type IndexTerritoire = {
  couches: readonly Decoupage[]
  millesime: string
  /** Mention affichée dans l'attribution de la carte. */
  mention: string
}

// ---------------------------------------------------------------------------
// Lecture des fichiers
// ---------------------------------------------------------------------------

const estObjet = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)

function lirePosition(valeur: unknown): Position | null {
  if (!Array.isArray(valeur) || valeur.length < 2) return null
  const [lon, lat] = valeur as unknown[]
  if (typeof lon !== 'number' || typeof lat !== 'number') return null
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  return [lon, lat]
}

function lirePolygone(valeur: unknown): Polygone | null {
  if (!Array.isArray(valeur) || valeur.length === 0) return null
  const anneaux: Position[][] = []
  for (const brut of valeur as unknown[]) {
    if (!Array.isArray(brut)) return null
    const anneau: Position[] = []
    for (const p of brut as unknown[]) {
      const position = lirePosition(p)
      if (position === null) return null
      anneau.push(position)
    }
    if (anneau.length < 4) return null
    anneaux.push(anneau)
  }
  return anneaux
}

function rectangleDe(polygones: readonly Polygone[]): RectangleLonLat {
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const polygone of polygones) {
    const exterieur = polygone[0]
    if (exterieur === undefined) continue
    for (const [lon, lat] of exterieur) {
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
  }
  return { minLon, maxLon, minLat, maxLat }
}

function texte(valeur: unknown): string | null {
  return typeof valeur === 'string' && valeur.trim() !== '' ? valeur.trim() : null
}

/**
 * Lit un fichier GeoJSON de couche (`properties.code`, `properties.nom`, et `commune` pour un
 * IRIS) et y joint les chiffres. Une unité illisible est écartée ; un fichier inattendu donne
 * une liste vide.
 */
export function lireUnites(
  geojson: unknown,
  chiffres: ChiffresTerritoire | null,
  couche: Decoupage,
): UniteDecoupage[] {
  if (!estObjet(geojson) || !Array.isArray(geojson.features)) return []
  const unites: UniteDecoupage[] = []
  for (const element of geojson.features as unknown[]) {
    if (!estObjet(element) || !estObjet(element.geometry)) continue
    const proprietes = estObjet(element.properties) ? element.properties : {}
    const code = texte(proprietes.code)
    if (code === null) continue
    const geometrie = element.geometry
    let polygones: Polygone[] = []
    if (geometrie.type === 'Polygon') {
      const polygone = lirePolygone(geometrie.coordinates)
      if (polygone !== null) polygones = [polygone]
    } else if (geometrie.type === 'MultiPolygon' && Array.isArray(geometrie.coordinates)) {
      for (const brut of geometrie.coordinates as unknown[]) {
        const polygone = lirePolygone(brut)
        if (polygone !== null) polygones.push(polygone)
      }
    }
    if (polygones.length === 0) continue
    const lignes =
      couche === 'iris' ? chiffres?.iris : couche === 'communes' ? chiffres?.communes : undefined
    const ligne = lignes?.[code]
    unites.push({
      code,
      nom: texte(proprietes.nom) ?? code,
      commune: texte(proprietes.commune),
      polygones,
      rect: rectangleDe(polygones),
      habitants: ligne?.[0] ?? null,
      partProprietaires: ligne?.[1] ?? null,
    })
  }
  return unites
}

/** Lit le fichier des chiffres ; `null` s'il est illisible. */
export function lireChiffres(valeur: unknown): ChiffresTerritoire | null {
  if (!estObjet(valeur)) return null
  const lireTable = (brut: unknown): Record<string, readonly [number | null, number | null]> => {
    const table: Record<string, readonly [number | null, number | null]> = {}
    if (!estObjet(brut)) return table
    for (const [code, ligne] of Object.entries(brut)) {
      if (!Array.isArray(ligne)) continue
      const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
      table[code] = [nombre(ligne[0]), nombre(ligne[1])]
    }
    return table
  }
  return {
    millesime: texte(valeur.millesime) ?? '',
    communes: lireTable(valeur.communes),
    iris: lireTable(valeur.iris),
  }
}

/** Lit le fichier d'index ; `null` s'il est illisible. */
export function lireIndex(valeur: unknown): IndexTerritoire | null {
  if (!estObjet(valeur) || !Array.isArray(valeur.couches)) return null
  const couches = (valeur.couches as unknown[]).filter(
    (c): c is Decoupage => c === 'communes' || c === 'quartiers' || c === 'iris',
  )
  return { couches, millesime: texte(valeur.millesime) ?? '', mention: texte(valeur.mention) ?? '' }
}

// ---------------------------------------------------------------------------
// Géométrie
// ---------------------------------------------------------------------------

/** Tir de rayon (nombre impair de côtés coupés = dedans) sur tous les anneaux : trous compris. */
function dansPolygone(lon: number, lat: number, polygone: Polygone): boolean {
  let dedans = false
  for (const anneau of polygone) {
    let j = anneau.length - 1
    for (let i = 0; i < anneau.length; i += 1) {
      const [xi, yi] = anneau[i] as Position
      const [xj, yj] = anneau[j] as Position
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
        dedans = !dedans
      }
      j = i
    }
  }
  return dedans
}

export function dansRectangle(lon: number, lat: number, r: RectangleLonLat): boolean {
  return lon >= r.minLon && lon <= r.maxLon && lat >= r.minLat && lat <= r.maxLat
}

/** Le point est-il dans l'unité ? Les unités de même couche ne se chevauchent pas. */
export function pointDansUnite(lon: number, lat: number, unite: UniteDecoupage): boolean {
  if (!dansRectangle(lon, lat, unite.rect)) return false
  return unite.polygones.some((p) => dansPolygone(lon, lat, p))
}

// ---------------------------------------------------------------------------
// Comptage des biens
// ---------------------------------------------------------------------------

/** Un bien de la carte, tel que le compte la couche. */
export type PointCompte = { latitude: number; longitude: number; approximative?: boolean }

/**
 * Le nombre de biens dans chaque unité, compté sur les points de la carte. Les biens placés
 * « au centre de la commune » n'ont pas de vraie position : ils ne comptent pas (décision D11).
 * Les contacts ne figurent pas dans les points de la carte, ils ne sont donc pas comptés ici.
 */
export function compterBiensParUnite(
  unites: readonly UniteDecoupage[],
  points: readonly PointCompte[],
): Map<string, number> {
  const comptes = new Map<string, number>()
  for (const unite of unites) comptes.set(unite.code, 0)
  for (const point of points) {
    if (point.approximative === true) continue
    for (const unite of unites) {
      if (pointDansUnite(point.longitude, point.latitude, unite)) {
        comptes.set(unite.code, (comptes.get(unite.code) ?? 0) + 1)
        break
      }
    }
  }
  return comptes
}

// ---------------------------------------------------------------------------
// Libellés : angle haut-gauche, niveau de détail, non-recouvrement
// ---------------------------------------------------------------------------

/**
 * L'angle haut-gauche d'une unité : le sommet de son contour le plus proche du coin nord-ouest
 * de son rectangle (donc toujours sur l'unité, jamais dans le vide d'une forme en L).
 */
export function angleHautGauche(unite: UniteDecoupage): Position {
  const { minLon, maxLat } = unite.rect
  const echelle = Math.cos((((unite.rect.minLat + unite.rect.maxLat) / 2) * Math.PI) / 180)
  let meilleur: Position = [minLon, maxLat]
  let distance = Infinity
  for (const polygone of unite.polygones) {
    const exterieur = polygone[0]
    if (exterieur === undefined) continue
    for (const position of exterieur) {
      const d = ((position[0] - minLon) * echelle) ** 2 + (position[1] - maxLat) ** 2
      if (d < distance) {
        distance = d
        meilleur = position
      }
    }
  }
  return meilleur
}

export type NiveauLibelle = 'aucun' | 'nom' | 'complet'

/** Les tailles estimées d'un libellé, en pixels (le texte est petit et court). */
export const LIBELLE = {
  nomHauteur: 20,
  completHauteur: 62,
  /** Largeur par caractère du nom. */
  largeurCaractere: 7,
  largeurMin: 64,
  largeurCompletMin: 120,
} as const

export function largeurNom(nom: string): number {
  return Math.max(LIBELLE.largeurMin, nom.length * LIBELLE.largeurCaractere + 14)
}

/**
 * Le niveau de détail d'une unité d'après la place qu'elle prend à l'écran : rien si elle est
 * trop petite pour son nom, le nom seul au zoom faible, le nom et tous les chiffres quand
 * l'unité est assez grande.
 */
export function niveauLibelle(nom: string, largeurPx: number, hauteurPx: number): NiveauLibelle {
  const largeurNomPx = largeurNom(nom)
  if (largeurPx < largeurNomPx * 1.1 || hauteurPx < LIBELLE.nomHauteur * 1.6) return 'aucun'
  if (
    largeurPx >= Math.max(LIBELLE.largeurCompletMin, largeurNomPx) * 1.3 &&
    hauteurPx >= LIBELLE.completHauteur * 1.5
  ) {
    return 'complet'
  }
  return 'nom'
}

export type RectanglePixels = { x: number; y: number; largeur: number; hauteur: number }

export function rectanglesSeRecouvrent(a: RectanglePixels, b: RectanglePixels, marge = 2): boolean {
  return (
    a.x < b.x + b.largeur + marge &&
    b.x < a.x + a.largeur + marge &&
    a.y < b.y + b.hauteur + marge &&
    b.y < a.y + a.hauteur + marge
  )
}

export type CandidatLibelle = { id: string; rect: RectanglePixels }

/**
 * Les libellés à montrer : dans l'ordre des candidats, chacun est gardé s'il ne recouvre aucun
 * libellé déjà gardé. Ainsi aucun texte ne se superpose, quel que soit le zoom.
 */
export function libellesSansRecouvrement(candidats: readonly CandidatLibelle[]): Set<string> {
  const gardes: CandidatLibelle[] = []
  for (const candidat of candidats) {
    if (gardes.every((g) => !rectanglesSeRecouvrent(g.rect, candidat.rect))) gardes.push(candidat)
  }
  return new Set(gardes.map((g) => g.id))
}

// ---------------------------------------------------------------------------
// Habitants d'une zone dessinée
// ---------------------------------------------------------------------------

/** Nombre de points par côté de la grille d'échantillonnage d'un IRIS. */
export const PAS_ECHANTILLONNAGE = 36
/** Un IRIS dont la zone ne couvre pas au moins cette part est ignoré (bruit de l'échantillonnage). */
export const PART_MINIMALE = 0.02

export type PartIris = {
  code: string
  nom: string
  commune: string | null
  habitants: number | null
  partProprietaires: number | null
  /** Part de la surface de l'IRIS dans la zone, entre 0 et 1. */
  part: number
}

function rectanglesSeTouchent(a: RectangleLonLat, b: RectangleLonLat): boolean {
  return (
    a.minLon <= b.maxLon && b.minLon <= a.maxLon && a.minLat <= b.maxLat && b.minLat <= a.maxLat
  )
}

/**
 * Les IRIS touchés par une zone et la part de chacun dans la zone, estimée par échantillonnage :
 * une grille de points régulière couvre le rectangle de l'IRIS ; la part est la proportion des
 * points de l'IRIS qui tombent aussi dans le contour (donc la part de sa surface). Estimation,
 * pas un calcul exact : la grille est fixe, le résultat est toujours le même.
 */
export function irisDeLaZone(contour: unknown, iris: readonly UniteDecoupage[]): PartIris[] {
  const sommets = contourVersTrace(contour)
  if (sommets === null || sommets.length < 3) return []
  const anneau: Position[] = sommets.map((s) => [s[1], s[0]] as const)
  // `contourVersTrace` retire la position de fermeture : on la remet.
  anneau.push(anneau[0] as Position)
  const zone: Polygone = [anneau]
  const rectZone = rectangleDe([zone])
  const resultat: PartIris[] = []
  for (const unite of iris) {
    if (!rectanglesSeTouchent(unite.rect, rectZone)) continue
    const { minLon, maxLon, minLat, maxLat } = unite.rect
    let dansIris = 0
    let dansLesDeux = 0
    for (let i = 0; i < PAS_ECHANTILLONNAGE; i += 1) {
      const lon = minLon + ((i + 0.5) / PAS_ECHANTILLONNAGE) * (maxLon - minLon)
      for (let j = 0; j < PAS_ECHANTILLONNAGE; j += 1) {
        const lat = minLat + ((j + 0.5) / PAS_ECHANTILLONNAGE) * (maxLat - minLat)
        if (!unite.polygones.some((p) => dansPolygone(lon, lat, p))) continue
        dansIris += 1
        if (dansPolygone(lon, lat, zone)) dansLesDeux += 1
      }
    }
    if (dansIris === 0) continue
    const part = dansLesDeux / dansIris
    if (part < PART_MINIMALE) continue
    resultat.push({
      code: unite.code,
      nom: unite.nom,
      commune: unite.commune,
      habitants: unite.habitants,
      partProprietaires: unite.partProprietaires,
      part,
    })
  }
  return resultat.sort((a, b) => b.part - a.part)
}

/** Arrondit à la dizaine la plus proche : une estimation ne se donne pas à l'unité. */
export function arrondirALaDizaine(nombre: number): number {
  return Math.round(nombre / 10) * 10
}

/**
 * Les habitants estimés d'une zone : la somme, sur les IRIS touchés, des habitants de l'IRIS
 * multipliés par sa part dans la zone, arrondie à 10 près. `null` si aucun IRIS n'est touché ou
 * si le chiffre d'un IRIS touché manque (on ne donne pas un total faux).
 */
export function habitantsEstimes(parts: readonly PartIris[]): number | null {
  if (parts.length === 0) return null
  let total = 0
  for (const p of parts) {
    if (p.habitants === null) return null
    total += p.habitants * p.part
  }
  return arrondirALaDizaine(total)
}

/** « ≈ 3 280 habitants » : le texte à montrer pour une estimation. */
export function phraseHabitants(habitants: number): string {
  return `≈ ${accorder(habitants, 'habitant')}`
}
