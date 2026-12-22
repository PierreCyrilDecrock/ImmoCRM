/**
 * Les parties pures du script qui prépare les jeux de données supplémentaires de la carte
 * (« Données et statistiques ») : ventes passées (DVF), indicateurs de logement (Insee), DPE.
 * Aucune lecture de fichier ici : `preparer.ts` s'en charge.
 *
 * Règle : on ne publie **que des agrégats** (médianes, parts, nombres) par IRIS ou commune, jamais
 * une vente, une adresse ou une parcelle (conditions d'utilisation de DVF : pas de
 * ré-identification, pas d'indexation par les moteurs de recherche).
 */

import {
  simplifierGeometrie,
  type CollectionEntites,
  type Geometrie,
  type Position,
  type TableCsv,
} from '../donnees-territoire/lib.ts'

// ---------------------------------------------------------------------------
// Statistiques
// ---------------------------------------------------------------------------

/** Médiane d'une liste de nombres ; `null` si elle est vide. */
export function mediane(valeurs: readonly number[]): number | null {
  if (valeurs.length === 0) return null
  const tri = [...valeurs].sort((a, b) => a - b)
  const milieu = Math.floor(tri.length / 2)
  const centre = tri[milieu] as number
  return tri.length % 2 === 1 ? centre : ((tri[milieu - 1] as number) + centre) / 2
}

/** Part en % arrondie à l'entier ; `null` si le total manque ou est nul. */
export function pourcentage(partie: number | null, total: number | null): number | null {
  if (partie === null || total === null || total <= 0) return null
  return Math.round((100 * partie) / total)
}

function nombre(valeur: string | undefined): number | null {
  if (valeur === undefined || valeur.trim() === '') return null
  const n = Number(valeur.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

// ---------------------------------------------------------------------------
// Placer un point dans une unité (IRIS ou commune)
// ---------------------------------------------------------------------------

type Anneaux = readonly (readonly Position[])[]
export type UniteIndexee = {
  code: string
  polygones: readonly Anneaux[]
  rect: [number, number, number, number]
}

function polygonesDe(geometrie: Geometrie): Anneaux[] {
  return geometrie.type === 'Polygon' ? [geometrie.coordinates] : geometrie.coordinates
}

/** Les unités d'une couche GeoJSON, avec leur rectangle englobant (pour aller vite). */
export function indexerUnites(couche: CollectionEntites): UniteIndexee[] {
  return couche.features.map((e) => {
    const polygones = polygonesDe(e.geometry)
    let minLon = Infinity
    let minLat = Infinity
    let maxLon = -Infinity
    let maxLat = -Infinity
    for (const polygone of polygones) {
      for (const [lon, lat] of polygone[0] ?? []) {
        if (lon < minLon) minLon = lon
        if (lon > maxLon) maxLon = lon
        if (lat < minLat) minLat = lat
        if (lat > maxLat) maxLat = lat
      }
    }
    return { code: String(e.properties.code), polygones, rect: [minLon, minLat, maxLon, maxLat] }
  })
}

function dansAnneau(lon: number, lat: number, anneau: readonly Position[]): boolean {
  let dedans = false
  let j = anneau.length - 1
  for (let i = 0; i < anneau.length; i += 1) {
    const [xi, yi] = anneau[i] as Position
    const [xj, yj] = anneau[j] as Position
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dedans = !dedans
    j = i
  }
  return dedans
}

/** Le code de l'unité qui contient le point, ou `null`. */
export function uniteDuPoint(
  lon: number,
  lat: number,
  unites: readonly UniteIndexee[],
): string | null {
  for (const u of unites) {
    if (lon < u.rect[0] || lon > u.rect[2] || lat < u.rect[1] || lat > u.rect[3]) continue
    for (const polygone of u.polygones) {
      const exterieur = polygone[0]
      if (exterieur === undefined || !dansAnneau(lon, lat, exterieur)) continue
      if (polygone.slice(1).some((trou) => dansAnneau(lon, lat, trou))) continue
      return u.code
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Ventes passées (DVF)
// ---------------------------------------------------------------------------

export type TypeBien = 'appartement' | 'maison'

/** Une vente retenue pour les statistiques. Jamais écrite dans un fichier publié. */
export type Vente = {
  type: TypeBien
  /** Prix au m² bâti, en euros. */
  prixM2: number
  longitude: number
  latitude: number
  commune: string
}

/** Bornes de bon sens du prix au m² : au-delà, c'est presque sûrement une erreur de saisie. */
export const PRIX_M2_MIN = 500
export const PRIX_M2_MAX = 20000
/** En dessous de ce nombre de ventes, un chiffre n'est pas publié (trop peu fiable, et ré-identifiable). */
export const VENTES_MINIMUM = 5

/**
 * Les ventes « propres » d'un fichier DVF géolocalisé d'une commune : une mutation de nature
 * « Vente » qui porte **un seul** appartement ou **une seule** maison (les ventes de plusieurs lots
 * ou de plusieurs logements ne se ramènent pas à un prix au m²), avec prix, surface bâtie et
 * position, et un prix au m² plausible.
 */
export function ventesDuFichier(table: TableCsv): Vente[] {
  const parMutation = new Map<string, Record<string, string>[]>()
  for (const ligne of table.lignes) {
    const id = ligne.id_mutation
    if (id === undefined || id === '') continue
    const liste = parMutation.get(id)
    if (liste === undefined) parMutation.set(id, [ligne])
    else liste.push(ligne)
  }
  const ventes: Vente[] = []
  for (const lignes of parMutation.values()) {
    if (lignes.some((l) => l.nature_mutation !== 'Vente')) continue
    const locaux = lignes.filter((l) => l.type_local === 'Appartement' || l.type_local === 'Maison')
    if (locaux.length !== 1) continue
    const local = locaux[0] as Record<string, string>
    const valeur = nombre(local.valeur_fonciere)
    const surface = nombre(local.surface_reelle_bati)
    const longitude = nombre(local.longitude)
    const latitude = nombre(local.latitude)
    if (valeur === null || surface === null || longitude === null || latitude === null) continue
    if (valeur <= 0 || surface < 9) continue
    const prixM2 = valeur / surface
    if (prixM2 < PRIX_M2_MIN || prixM2 > PRIX_M2_MAX) continue
    ventes.push({
      type: local.type_local === 'Maison' ? 'maison' : 'appartement',
      prixM2,
      longitude,
      latitude,
      commune: local.code_commune ?? '',
    })
  }
  return ventes
}

/** `[prix médian au m² des appartements, prix médian au m² des maisons, nombre de ventes]`. */
export type StatistiquesVentes = [number | null, number | null, number]

/**
 * Agrège les ventes par unité. Un prix médian n'est publié qu'à partir de `VENTES_MINIMUM` ventes
 * du même type ; le nombre de ventes, lui, l'est toujours (c'est un compte).
 */
export function agregerVentes(
  ventes: readonly { type: TypeBien; prixM2: number; unite: string }[],
): Map<string, StatistiquesVentes> {
  const groupes = new Map<string, { appartement: number[]; maison: number[] }>()
  for (const v of ventes) {
    const g = groupes.get(v.unite) ?? { appartement: [], maison: [] }
    g[v.type].push(v.prixM2)
    groupes.set(v.unite, g)
  }
  const resultat = new Map<string, StatistiquesVentes>()
  for (const [unite, g] of groupes) {
    const prix = (liste: number[]) => {
      const m = liste.length >= VENTES_MINIMUM ? mediane(liste) : null
      return m === null ? null : Math.round(m / 10) * 10
    }
    resultat.set(unite, [
      prix(g.appartement),
      prix(g.maison),
      g.appartement.length + g.maison.length,
    ])
  }
  return resultat
}

// ---------------------------------------------------------------------------
// Indicateurs de logement (Insee, base infracommunale)
// ---------------------------------------------------------------------------

export const COLONNES_LOGEMENT = {
  iris: 'Code géographique',
  logements: 'Logements (princ)',
  vacants: 'Logements vacants (princ)',
  maisons: 'Maisons (princ)',
  appartements: 'Appartements (princ)',
  residencesPrincipales: 'Résid principales (princ)',
  avant1946: ['Résid princ avt 1919 (princ)', 'Résid princ 1919 à 1945 (princ)'],
  avant2021: 'Résid princ avt 2021 (princ)',
  menages: 'Ménages (princ)',
  stables: 'Ménages emménagés depuis 10 ans ou plus (princ)',
  fioul: 'Résid princ combustible principal chauffage fioul (princ)',
} as const

/** Les sommes brutes d'un IRIS, qu'on peut additionner pour obtenir une commune. */
export type SommesLogement = {
  logements: number | null
  vacants: number | null
  maisons: number | null
  appartements: number | null
  residencesPrincipales: number | null
  avant1946: number | null
  avant2021: number | null
  menages: number | null
  stables: number | null
  fioul: number | null
}

const CLES_SOMMES = [
  'logements',
  'vacants',
  'maisons',
  'appartements',
  'residencesPrincipales',
  'avant1946',
  'avant2021',
  'menages',
  'stables',
  'fioul',
] as const

export function sommesLogement(ligne: Record<string, string>): SommesLogement {
  const c = COLONNES_LOGEMENT
  const [a, b] = c.avant1946
  const av1919 = nombre(ligne[a])
  const av1945 = nombre(ligne[b])
  return {
    logements: nombre(ligne[c.logements]),
    vacants: nombre(ligne[c.vacants]),
    maisons: nombre(ligne[c.maisons]),
    appartements: nombre(ligne[c.appartements]),
    residencesPrincipales: nombre(ligne[c.residencesPrincipales]),
    avant1946: av1919 === null || av1945 === null ? null : av1919 + av1945,
    avant2021: nombre(ligne[c.avant2021]),
    menages: nombre(ligne[c.menages]),
    stables: nombre(ligne[c.stables]),
    fioul: nombre(ligne[c.fioul]),
  }
}

/** Additionne des IRIS ; une somme est `null` si l'un des IRIS n'a pas son chiffre. */
export function additionner(liste: readonly SommesLogement[]): SommesLogement {
  const somme = Object.fromEntries(
    CLES_SOMMES.map((k) => [k, 0 as number | null]),
  ) as SommesLogement
  for (const s of liste) {
    for (const k of CLES_SOMMES) {
      const v = s[k]
      somme[k] = v === null || somme[k] === null ? null : (somme[k] as number) + v
    }
  }
  return somme
}

/**
 * Les cinq indicateurs publiés, dans cet ordre :
 * logements vacants (% des logements), maisons (% des logements), logements d'avant 1946
 * (% des résidences principales), ménages installés depuis 10 ans ou plus (% des ménages),
 * résidences chauffées au fioul (% des résidences principales).
 */
export function indicateursLogement(s: SommesLogement): (number | null)[] {
  return [
    pourcentage(s.vacants, s.logements),
    pourcentage(s.maisons, (s.maisons ?? 0) + (s.appartements ?? 0) || null),
    pourcentage(s.avant1946, s.avant2021),
    pourcentage(s.stables, s.menages),
    pourcentage(s.fioul, s.residencesPrincipales),
  ]
}

// ---------------------------------------------------------------------------
// Diagnostics de performance énergétique (agrégats par commune)
// ---------------------------------------------------------------------------

/** `[part de passoires thermiques F et G en %, part des logements E, F et G en %, nombre de DPE]`. */
export type StatistiquesDpe = [number | null, number | null, number]

/**
 * Lit les colonnes d'un fichier d'agrégats DPE par commune. Les noms exacts sont cherchés sans
 * tenir compte de la casse ; une colonne introuvable est une erreur claire.
 */
export function colonneDpe(table: TableCsv, candidats: readonly string[]): string {
  const trouvee = table.colonnes.find((c) => candidats.includes(c.toLowerCase()))
  if (trouvee === undefined) {
    throw new Error(
      `Colonne introuvable (${candidats.join(' ou ')}). Colonnes du fichier : ${table.colonnes.join(', ')}.`,
    )
  }
  return trouvee
}

// ---------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------

export type FichierJeu = {
  id: string
  millesime: string
  /** Les identifiants des indicateurs, dans l'ordre des valeurs de chaque ligne. */
  indicateurs: string[]
  communes: Record<string, (number | null)[]>
  iris: Record<string, (number | null)[]>
}

/** Le fichier d'un jeu de données : compact, trié par code, une ligne par unité. */
export function ecrireJeu(jeu: FichierJeu): string {
  const trier = (t: Record<string, (number | null)[]>) =>
    Object.fromEntries(Object.entries(t).sort(([a], [b]) => a.localeCompare(b)))
  const corps = {
    id: jeu.id,
    millesime: jeu.millesime,
    indicateurs: jeu.indicateurs,
    communes: trier(jeu.communes),
    iris: trier(jeu.iris),
  }
  return `${JSON.stringify(corps)}\n`
}

// ---------------------------------------------------------------------------
// Parcelles cadastrales
// ---------------------------------------------------------------------------

/**
 * Allège un fichier de parcelles du Plan cadastral (Etalab) : on ne garde que la référence
 * (section et numéro, « AB 264 »), la contenance en m² et le contour simplifié. Aucun nom de
 * propriétaire n'existe dans ce fichier ; aucun n'est ajouté.
 */
export function alleger(parcelles: CollectionEntites, toleranceMetres: number): CollectionEntites {
  const features: CollectionEntites['features'] = []
  for (const e of parcelles.features) {
    const p = e.properties
    const section = typeof p.section === 'string' ? p.section : ''
    const numero = typeof p.numero === 'string' ? p.numero.replace(/^0+(?=\d)/, '') : ''
    if (section === '' || numero === '') continue
    const geometry = simplifierGeometrie(e.geometry, toleranceMetres)
    if (geometry === null) continue
    const contenance = typeof p.contenance === 'number' && p.contenance > 0 ? p.contenance : null
    features.push({
      type: 'Feature',
      properties: { ref: `${section} ${numero}`, surface: contenance },
      geometry,
    })
  }
  return { type: 'FeatureCollection', features }
}

/** Le fichier d'une commune : une parcelle par ligne, pour que git en montre les changements. */
export function ecrireParcelles(couche: CollectionEntites): string {
  const lignes = couche.features.map((e) => JSON.stringify(e))
  return `{"type":"FeatureCollection","features":[\n${lignes.join(',\n')}\n]}\n`
}
