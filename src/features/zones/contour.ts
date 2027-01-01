import type { Json } from '../../lib/types-base'

/**
 * Le contour d'une zone dessinée (phase I, étape I.2) : la logique pure du tracé sur la
 * carte. Elle fait les mêmes calculs, dans le même ordre, que les fonctions SQL de la
 * migration 0048 (`contour_valide`, `point_dans_contour`) : mêmes cas, mêmes résultats (voir
 * `docs/zones-dessinees.md`, « Cas fixes »), de sorte que le décompte en direct de la carte
 * rejoint celui de `zones_synthese` une fois la zone enregistrée.
 *
 * Deux formes du même contour :
 * - le **tracé** : la liste des sommets posés sur la carte, en `[latitude, longitude]` (l'ordre
 *   de Leaflet), sans répéter le premier à la fin ;
 * - le **contour** : le GeoJSON de la colonne `zones.contour`, un `Polygon` à un seul anneau
 *   fermé de positions `[longitude, latitude]` (l'ordre de GeoJSON).
 * La conversion de l'un à l'autre est faite ici, et seulement ici.
 */

/** Un sommet du tracé, comme Leaflet l'écrit : `[latitude, longitude]`. */
export type Sommet = readonly [number, number]

/** Le contour d'une zone : GeoJSON `Polygon`, positions `[longitude, latitude]`. */
export type Contour = {
  type: 'Polygon'
  coordinates: [[number, number][]]
}

/** Au plus 500 sommets, anneau fermé compris : 501 positions (voir `contour_valide`). */
export const SOMMETS_MAX = 500

/** Les messages de refus, mot pour mot ceux de `contour_valide`. */
export const MESSAGES_CONTOUR = {
  pasUnContour: "Le tracé n'est pas un contour valide.",
  troisPoints: 'Posez au moins trois points.',
  tropDePoints: 'Le tracé a trop de points (500 au plus).',
  horsDeLaCarte: 'Un point du tracé est hors de la carte.',
  croise: 'Le tracé se croise : retouchez-le pour que les côtés ne se coupent pas.',
  sansSurface: "Le tracé n'entoure aucune surface.",
} as const

/** Tolérance de la règle des bords (degrés carrés), la même qu'en SQL. */
const TOLERANCE_BORD = 1e-12

// ---------------------------------------------------------------------------
// Conversions tracé ↔ contour
// ---------------------------------------------------------------------------

/** Six décimales : environ 0,1 m, comme la base. */
function arrondir(valeur: number): number {
  return Math.round(valeur * 1e6) / 1e6
}

/**
 * Le contour GeoJSON d'un tracé : coordonnées arrondies à six décimales, deux sommets
 * consécutifs égaux fusionnés, anneau fermé (la première position est répétée à la fin).
 * Un tracé de moins de trois sommets distincts donne un anneau que `validerContour` refuse.
 */
export function traceVersContour(trace: readonly Sommet[]): Contour {
  const anneau: [number, number][] = []
  for (const [latitude, longitude] of trace) {
    const position: [number, number] = [arrondir(longitude), arrondir(latitude)]
    const derniere = anneau[anneau.length - 1]
    if (derniere !== undefined && derniere[0] === position[0] && derniere[1] === position[1]) {
      continue
    }
    anneau.push(position)
  }
  // Le dernier sommet égal au premier : le tracé était déjà fermé.
  const premiere = anneau[0]
  const derniere = anneau[anneau.length - 1]
  if (
    anneau.length > 1 &&
    premiere !== undefined &&
    derniere !== undefined &&
    premiere[0] === derniere[0] &&
    premiere[1] === derniere[1]
  ) {
    anneau.pop()
  }
  if (premiere !== undefined) anneau.push([premiere[0], premiere[1]])
  return { type: 'Polygon', coordinates: [anneau] }
}

/** L'anneau d'un contour s'il a la forme d'un polygone GeoJSON à un seul anneau, sinon `null`. */
function anneauDe(contour: unknown): unknown[] | null {
  if (contour === null || typeof contour !== 'object' || Array.isArray(contour)) return null
  const objet = contour as { type?: unknown; coordinates?: unknown }
  if (objet.type !== 'Polygon') return null
  if (!Array.isArray(objet.coordinates) || objet.coordinates.length !== 1) return null
  const anneau: unknown = objet.coordinates[0]
  return Array.isArray(anneau) ? (anneau as unknown[]) : null
}

/**
 * Le tracé d'un contour enregistré (pour le retoucher) : ses sommets en `[latitude, longitude]`,
 * sans la position de fermeture. `null` si ce n'est pas un contour lisible.
 */
export function contourVersTrace(contour: unknown): Sommet[] | null {
  const anneau = anneauDe(contour)
  if (anneau === null || anneau.length < 4) return null
  const trace: Sommet[] = []
  for (const position of anneau.slice(0, -1)) {
    if (!Array.isArray(position) || position.length !== 2) return null
    const [longitude, latitude] = position as unknown[]
    if (typeof longitude !== 'number' || typeof latitude !== 'number') return null
    trace.push([latitude, longitude])
  }
  return trace
}

// ---------------------------------------------------------------------------
// Validité
// ---------------------------------------------------------------------------

/**
 * Deux segments se croisent-ils ou se touchent-ils, même par une extrémité ou en se
 * recouvrant ? (`segments_se_touchent` de la migration 0048.)
 */
function segmentsSeTouchent(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
): boolean {
  const d1 = (x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)
  const d2 = (x4 - x3) * (y2 - y3) - (y4 - y3) * (x2 - x3)
  const d3 = (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1)
  const d4 = (x2 - x1) * (y4 - y1) - (y2 - y1) * (x4 - x1)
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true
  }
  const dans = (x: number, y: number, xa: number, ya: number, xb: number, yb: number) =>
    x >= Math.min(xa, xb) && x <= Math.max(xa, xb) && y >= Math.min(ya, yb) && y <= Math.max(yb, ya)
  if (d1 === 0 && dans(x1, y1, x3, y3, x4, y4)) return true
  if (d2 === 0 && dans(x2, y2, x3, y3, x4, y4)) return true
  if (d3 === 0 && dans(x3, y3, x1, y1, x2, y2)) return true
  if (d4 === 0 && dans(x4, y4, x1, y1, x2, y2)) return true
  return false
}

export type ResultatContour = { ok: true; contour: Contour } | { ok: false; message: string }

/**
 * Contrôle un contour (GeoJSON), dans le même ordre que `contour_valide` : forme, nombre de
 * sommets, fermeture et trois sommets distincts, coordonnées plausibles, côtés qui se croisent,
 * surface nulle. Rend le contour lu, ou le message en français du premier défaut.
 */
export function validerContour(contour: unknown): ResultatContour {
  const anneau = anneauDe(contour)
  if (anneau === null) return { ok: false, message: MESSAGES_CONTOUR.pasUnContour }
  const n = anneau.length
  if (n > SOMMETS_MAX + 1) return { ok: false, message: MESSAGES_CONTOUR.tropDePoints }
  for (const position of anneau) {
    if (!Array.isArray(position) || position.length !== 2) {
      return { ok: false, message: MESSAGES_CONTOUR.pasUnContour }
    }
  }
  const positions = anneau as unknown[][]
  const cle = (p: unknown[] | undefined) => `${String(p?.[0])},${String(p?.[1])}`
  const premiere = positions[0]
  const derniere = positions[n - 1]
  if (n < 4 || cle(premiere) !== cle(derniere) || new Set(positions.map((p) => cle(p))).size < 3) {
    return { ok: false, message: MESSAGES_CONTOUR.troisPoints }
  }

  const xs: number[] = []
  const ys: number[] = []
  for (const position of positions) {
    const [longitude, latitude] = position
    if (
      typeof longitude !== 'number' ||
      typeof latitude !== 'number' ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      longitude < -180 ||
      longitude > 180 ||
      latitude < -90 ||
      latitude > 90
    ) {
      return { ok: false, message: MESSAGES_CONTOUR.horsDeLaCarte }
    }
    xs.push(longitude)
    ys.push(latitude)
  }

  // Côtés numérotés de 0 à n-2 : le côté k va de la position k à la position k+1. Deux côtés
  // voisins (et le premier avec le dernier) partagent un sommet : ils ne sont pas comparés.
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = i + 2; j < n - 1; j += 1) {
      if (i === 0 && j === n - 2) continue
      if (
        segmentsSeTouchent(
          xs[i] as number,
          ys[i] as number,
          xs[i + 1] as number,
          ys[i + 1] as number,
          xs[j] as number,
          ys[j] as number,
          xs[j + 1] as number,
          ys[j + 1] as number,
        )
      ) {
        return { ok: false, message: MESSAGES_CONTOUR.croise }
      }
    }
  }

  let aire = 0
  for (let i = 0; i < n - 1; i += 1) {
    aire += (xs[i] as number) * (ys[i + 1] as number) - (xs[i + 1] as number) * (ys[i] as number)
  }
  if (aire === 0) return { ok: false, message: MESSAGES_CONTOUR.sansSurface }

  return { ok: true, contour: { type: 'Polygon', coordinates: [positions as [number, number][]] } }
}

/** Valide un tracé en cours de pose (sommets en `[latitude, longitude]`). */
export function validerTrace(trace: readonly Sommet[]): ResultatContour {
  return validerContour(traceVersContour(trace))
}

// ---------------------------------------------------------------------------
// Appartenance d'un point
// ---------------------------------------------------------------------------

/**
 * Un point est-il dans le contour ? La règle des bords est celle de la base : le contour compte
 * comme dedans (sommet ou côté), sinon tir de rayon vers la droite, nombre impair de côtés
 * coupés = dedans. Sans latitude, sans longitude ou sans contour lisible : faux. Le contour
 * est supposé déjà validé (comme `point_dans_contour`, qui ne contrôle que la forme).
 */
export function pointDansContour(
  latitude: number | null,
  longitude: number | null,
  contour: unknown,
): boolean {
  if (latitude === null || longitude === null || !Number.isFinite(latitude)) return false
  if (!Number.isFinite(longitude)) return false
  const anneau = anneauDe(contour)
  if (anneau === null || anneau.length < 4) return false
  const positions: [number, number][] = []
  for (const position of anneau) {
    if (!Array.isArray(position)) return false
    const [x, y] = position as unknown[]
    if (typeof x !== 'number' || typeof y !== 'number') return false
    positions.push([x, y])
  }
  return dansAnneau(latitude, longitude, positions)
}

function dansAnneau(latitude: number, longitude: number, anneau: readonly [number, number][]) {
  let dedans = false
  let [xj, yj] = anneau[0] as [number, number]
  for (let i = 1; i < anneau.length; i += 1) {
    const xi = xj
    const yi = yj
    ;[xj, yj] = anneau[i] as [number, number]
    // Sur un côté (ou un sommet) : dedans.
    if (
      Math.abs((xj - xi) * (latitude - yi) - (yj - yi) * (longitude - xi)) <= TOLERANCE_BORD &&
      longitude >= Math.min(xi, xj) &&
      longitude <= Math.max(xi, xj) &&
      latitude >= Math.min(yi, yj) &&
      latitude <= Math.max(yi, yj)
    ) {
      return true
    }
    if (
      yi > latitude !== yj > latitude &&
      longitude < ((xj - xi) * (latitude - yi)) / (yj - yi) + xi
    ) {
      dedans = !dedans
    }
  }
  return dedans
}

/** Le plus petit rectangle qui contient le contour, ou `null` si le contour est illisible. */
export type Rectangle = { minLat: number; maxLat: number; minLon: number; maxLon: number }

export function rectangleDuContour(contour: unknown): Rectangle | null {
  const anneau = anneauDe(contour)
  if (anneau === null || anneau.length < 4) return null
  let minLat = Infinity
  let maxLat = -Infinity
  let minLon = Infinity
  let maxLon = -Infinity
  for (const position of anneau) {
    if (!Array.isArray(position)) return null
    const [x, y] = position as unknown[]
    if (typeof x !== 'number' || typeof y !== 'number') return null
    minLon = Math.min(minLon, x)
    maxLon = Math.max(maxLon, x)
    minLat = Math.min(minLat, y)
    maxLat = Math.max(maxLat, y)
  }
  return { minLat, maxLat, minLon, maxLon }
}

/**
 * La surface d'un contour, pour comparer deux tracés du même endroit : les degrés de longitude
 * sont ramenés à la latitude, l'unité importe peu. `null` si le contour est illisible.
 */
export function surfaceContour(contour: unknown): number | null {
  const trace = contourVersTrace(contour)
  const premier = trace?.[0]
  if (trace === null || premier === undefined) return null
  const echelle = Math.cos((premier[0] * Math.PI) / 180)
  let double = 0
  trace.forEach(([lat, lon], rang) => {
    const [latSuivante, lonSuivante] = trace[(rang + 1) % trace.length] ?? premier
    double += lon * latSuivante - lonSuivante * lat
  })
  return (Math.abs(double) / 2) * echelle
}

// ---------------------------------------------------------------------------
// Ce que contient un contour
// ---------------------------------------------------------------------------

/** Un bien de la carte, tel que `carte_biens` le donne. */
export type PointContour = {
  id: string
  latitude: number
  longitude: number
  /** La rue du bien (zone de type rue), ou `null`. */
  zoneId: string | null
  /** Position « au centre de la commune » : le bien n'entre dans aucune zone (décision D11). */
  approximative?: boolean
}

export type ContenuContour = {
  biens: number
  /** Les identifiants des biens dedans. */
  idsBiens: string[]
  /** Les rues dont au moins un bien est dedans. */
  ruesIds: string[]
}

/** Les points qui comptent pour une zone : placés avec précision (décision D11). */
function compte(point: PointContour): boolean {
  return point.approximative !== true
}

/**
 * Les biens dedans et les rues touchées, d'après les points déjà chargés par `carte_biens`.
 * Le résultat est celui de `zone_apercu` et, une fois la zone enregistrée, de `zones_synthese`.
 * (Les contacts ne sont pas connus de la carte : ils viennent de `zone_apercu`.)
 */
export function contenuDuContour(
  contour: unknown,
  points: readonly PointContour[],
): ContenuContour {
  const vide: ContenuContour = { biens: 0, idsBiens: [], ruesIds: [] }
  const rectangle = rectangleDuContour(contour)
  if (rectangle === null) return vide
  const ids: string[] = []
  const rues = new Set<string>()
  for (const point of points) {
    if (!compte(point)) continue
    if (
      point.latitude < rectangle.minLat ||
      point.latitude > rectangle.maxLat ||
      point.longitude < rectangle.minLon ||
      point.longitude > rectangle.maxLon
    ) {
      continue
    }
    if (!pointDansContour(point.latitude, point.longitude, contour)) continue
    ids.push(point.id)
    if (point.zoneId !== null) rues.add(point.zoneId)
  }
  return { biens: ids.length, idsBiens: ids, ruesIds: [...rues] }
}

// ---------------------------------------------------------------------------
// Chevauchements
// ---------------------------------------------------------------------------

/** Une zone déjà dessinée, avec ce qu'il faut pour la comparer. */
export type ZoneDessinee = {
  id: string
  nom: string
  type: string
  contour: Json | null
  contour_a_valider: boolean
  archived_at?: string | null
}

/**
 * Les zones qui comptent sur la carte : de type « zone », actives, au contour validé et
 * lisible. Les rues et les zones sans contour validé n'y sont pas.
 */
export function zonesDessinees<Z extends ZoneDessinee>(zones: readonly Z[]): Z[] {
  return zones.filter(
    (zone) =>
      zone.type === 'zone' &&
      !zone.contour_a_valider &&
      (zone.archived_at ?? null) === null &&
      validerContour(zone.contour).ok,
  )
}

export type Chevauchement = { zoneId: string; nom: string; biensCommuns: number }

/**
 * Les zones qui partagent des biens avec le contour tracé : le nombre de biens dans les deux,
 * du plus grand au plus petit (à égalité, par nom). Une zone qui ne partage aucun bien n'est
 * pas listée (comme `zone_apercu`). `zone` est ignorée si elle est dans la liste (retouche).
 */
export function biensCommuns(
  contour: unknown,
  autres: readonly ZoneDessinee[],
  points: readonly PointContour[],
  ignorer: string | null = null,
): Chevauchement[] {
  const dedans = contenuDuContour(contour, points)
  if (dedans.biens === 0) return []
  const parId = new Map(points.map((p) => [p.id, p]))
  const resultat: Chevauchement[] = []
  for (const zone of zonesDessinees(autres)) {
    if (zone.id === ignorer) continue
    let communs = 0
    for (const id of dedans.idsBiens) {
      const point = parId.get(id)
      if (point !== undefined && pointDansContour(point.latitude, point.longitude, zone.contour)) {
        communs += 1
      }
    }
    if (communs > 0) resultat.push({ zoneId: zone.id, nom: zone.nom, biensCommuns: communs })
  }
  return resultat.sort(
    (a, b) => b.biensCommuns - a.biensCommuns || a.nom.localeCompare(b.nom, 'fr'),
  )
}

/** « Chevauche Oullins centre (12 biens en commun) ». */
export function phraseChevauchement(chevauchement: Chevauchement): string {
  const n = chevauchement.biensCommuns
  return `Chevauche ${chevauchement.nom} (${n.toLocaleString('fr-FR')} bien${n > 1 ? 's' : ''} en commun)`
}

// ---------------------------------------------------------------------------
// Couleur d'une zone
// ---------------------------------------------------------------------------

/** Les six couleurs de zone (`--zone-1` à `--zone-6` de `src/index.css`). */
export const NOMBRE_COULEURS_ZONE = 6

/**
 * La couleur d'une zone, tirée de son identifiant (décision D12) : stable, quelles que soient
 * les autres zones. Rend le rang de 1 à 6 de la couleur.
 */
export function rangCouleurZone(id: string): number {
  let somme = 0
  for (let i = 0; i < id.length; i += 1) somme = (somme * 31 + id.charCodeAt(i)) % 1_000_003
  return (somme % NOMBRE_COULEURS_ZONE) + 1
}
