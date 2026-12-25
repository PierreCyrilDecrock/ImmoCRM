/**
 * Les jeux de données supplémentaires de l'onglet « Données et statistiques » : ce que chacun
 * apporte, comment on lit son fichier (`public/donnees-couches/`) et comment ses chiffres
 * s'ajoutent aux éléments de la carte. Fonctions pures, testées. Chaque jeu s'active ou se
 * désactive à part : un jeu désactivé n'est pas même téléchargé.
 *
 * Rien ici ne vient des fiches d'ImmoCRM, sauf le jeu « Mon activité », qui est **calculé dans le
 * navigateur** à partir des points de la carte et n'est écrit nulle part.
 */

import type { PointCarte } from './carte'
import type { Polygone, RectangleLonLat } from './decoupages'
import { pointDansUnite, type UniteDecoupage } from './decoupages'
import type { ElementDonnees, IdIndicateur } from './donnees-carte'
import { surfaceKm2 } from './donnees-carte'

export type IdJeu = 'dvf' | 'logement' | 'dpe' | 'activite'
export type EchelleJeu = 'communes' | 'iris'

export type JeuDonnees = {
  id: IdJeu
  libelle: string
  /** Ce que le jeu apporte, en une phrase. */
  description: string
  /** Pourquoi il intéresse un mandataire. */
  interet: string
  /** Les couches sur lesquelles il existe. */
  echelles: readonly EchelleJeu[]
  /** Poids du fichier (Ko), `null` s'il n'y en a pas (jeu calculé). */
  tailleKo: number | null
  /** Le fichier de `public/donnees-couches/`, ou `null` pour un jeu calculé. */
  fichier: string | null
  /** Dans l'ordre des valeurs du fichier. */
  indicateurs: readonly IdIndicateur[]
  /** Source à citer dans l'attribution de la carte. */
  mention: string
}

export const JEUX_DONNEES: readonly JeuDonnees[] = [
  {
    id: 'dvf',
    libelle: 'Ventes passées (DVF)',
    description: 'Prix médian au m² des appartements et des maisons vendus de 2023 à 2025.',
    interet: 'Le plus utile pour estimer un bien et argumenter un prix.',
    echelles: ['communes', 'iris'],
    tailleKo: 15,
    fichier: 'dvf.json',
    indicateurs: ['prixAppartement', 'prixMaison', 'ventes'],
    mention:
      'Ventes : DGFiP, Demandes de valeurs foncières 2023-2025 (Licence Ouverte 2.0, médianes calculées par ImmoCRM)',
  },
  {
    id: 'logement',
    libelle: 'Logement (Insee)',
    description:
      'Logements vacants, part de maisons, logements d’avant 1946, ménages installés depuis dix ans, chauffage au fioul.',
    interet:
      'Repère les quartiers où les propriétaires vendent peu, ou ont un parc ancien à rénover.',
    echelles: ['communes', 'iris'],
    tailleKo: 15,
    fichier: 'logement.json',
    indicateurs: ['vacants', 'maisons', 'ancien', 'stables', 'fioul'],
    mention: 'Logement : Insee, recensement 2023, base infracommunale (calculs ImmoCRM)',
  },
  {
    id: 'dpe',
    libelle: 'Passoires thermiques (DPE)',
    description:
      'Part des logements classés F ou G (et E, F, G) parmi les DPE établis depuis 2021.',
    interet:
      'Un bon argument de prospection : ces logements sont interdits ou le seront à la location.',
    echelles: ['communes'],
    tailleKo: 2,
    fichier: 'dpe.json',
    indicateurs: ['passoires', 'efg', 'nbDpe'],
    mention: 'DPE : ADEME (Licence Ouverte 2.0), agrégats par commune 2026',
  },
  {
    id: 'activite',
    libelle: 'Mon activité',
    description: 'Vos biens en mandat, vendus, jamais contactés, et la part déjà contactée.',
    interet: 'Montre les secteurs où vous êtes présent et ceux qui restent à prospecter.',
    echelles: ['communes', 'iris'],
    tailleKo: null,
    fichier: null,
    indicateurs: ['mandats', 'vendus', 'jamaisContactes', 'couverture'],
    mention: '',
  },
]

export function trouverJeu(id: string): JeuDonnees | undefined {
  return JEUX_DONNEES.find((j) => j.id === id)
}

/** Les jeux actifs qui existent sur cette échelle, dans l'ordre du catalogue. */
export function jeuxSurEchelle(
  actifs: ReadonlySet<IdJeu>,
  echelle: EchelleJeu,
): readonly JeuDonnees[] {
  return JEUX_DONNEES.filter((j) => actifs.has(j.id) && j.echelles.includes(echelle))
}

// ---------------------------------------------------------------------------
// Lecture d'un fichier de jeu
// ---------------------------------------------------------------------------

export type FichierJeu = {
  id: string
  millesime: string
  indicateurs: readonly string[]
  communes: Readonly<Record<string, readonly (number | null)[]>>
  iris: Readonly<Record<string, readonly (number | null)[]>>
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function lireTable(brut: unknown): Record<string, readonly (number | null)[]> {
  const table: Record<string, readonly (number | null)[]> = {}
  if (!estObjet(brut)) return table
  for (const [code, ligne] of Object.entries(brut)) {
    if (!Array.isArray(ligne)) continue
    table[code] = ligne.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null))
  }
  return table
}

/** Lit le fichier d'un jeu ; `null` s'il est illisible. */
export function lireJeu(valeur: unknown): FichierJeu | null {
  if (!estObjet(valeur) || !Array.isArray(valeur.indicateurs)) return null
  return {
    id: typeof valeur.id === 'string' ? valeur.id : '',
    millesime: typeof valeur.millesime === 'string' ? valeur.millesime : '',
    indicateurs: valeur.indicateurs.filter((i): i is string => typeof i === 'string'),
    communes: lireTable(valeur.communes),
    iris: lireTable(valeur.iris),
  }
}

/**
 * Ajoute les chiffres d'un jeu aux éléments d'une couche (communes ou IRIS). Les éléments ne
 * sont pas modifiés : on en rend de nouveaux. Un chiffre absent du fichier devient `null`
 * (« non connu »), jamais zéro.
 */
export function ajouterJeu(
  elements: readonly ElementDonnees[],
  jeu: JeuDonnees,
  fichier: FichierJeu,
  echelle: EchelleJeu,
): ElementDonnees[] {
  const table = echelle === 'communes' ? fichier.communes : fichier.iris
  return elements.map((element) => {
    const ligne = table[element.id]
    const valeurs: Partial<Record<IdIndicateur, number | null>> = { ...element.valeurs }
    jeu.indicateurs.forEach((indicateur, rang) => {
      const position = fichier.indicateurs.indexOf(indicateur)
      const attendu = position === -1 ? rang : position
      valeurs[indicateur] = ligne?.[attendu] ?? null
    })
    return { ...element, valeurs }
  })
}

// ---------------------------------------------------------------------------
// Mon activité (calculée dans le navigateur)
// ---------------------------------------------------------------------------

export type ActiviteUnite = {
  mandats: number
  vendus: number
  jamaisContactes: number
  /** Part des biens placés qui ont reçu au moins un échange, en %, ou `null` sans bien. */
  couverture: number | null
}

/**
 * Compte, par unité, les biens en mandat, vendus, jamais contactés. Un point « au centre de la
 * commune » (position approximative) n'est compté nulle part. Chaque point va dans la première
 * unité qui le contient.
 */
export function activiteParUnite(
  unites: readonly UniteDecoupage[],
  points: readonly Pick<PointCarte, 'longitude' | 'latitude' | 'approximative' | 'categorie'>[],
): Map<string, ActiviteUnite> {
  const brut = new Map<string, { mandats: number; vendus: number; jamais: number; total: number }>()
  for (const u of unites) brut.set(u.code, { mandats: 0, vendus: 0, jamais: 0, total: 0 })
  for (const point of points) {
    if (point.approximative) continue
    for (const unite of unites) {
      if (!pointDansUnite(point.longitude, point.latitude, unite)) continue
      const c = brut.get(unite.code)
      if (c === undefined) break
      c.total += 1
      if (point.categorie === 'mandat') c.mandats += 1
      if (point.categorie === 'vendu') c.vendus += 1
      if (point.categorie === 'jamais') c.jamais += 1
      break
    }
  }
  const resultat = new Map<string, ActiviteUnite>()
  for (const [code, c] of brut) {
    resultat.set(code, {
      mandats: c.mandats,
      vendus: c.vendus,
      jamaisContactes: c.jamais,
      couverture: c.total === 0 ? null : Math.round((100 * (c.total - c.jamais)) / c.total),
    })
  }
  return resultat
}

/** Ajoute « Mon activité » aux éléments d'une couche de communes ou d'IRIS. */
export function ajouterActivite(
  elements: readonly ElementDonnees[],
  activite: ReadonlyMap<string, ActiviteUnite>,
): ElementDonnees[] {
  return elements.map((element) => {
    const a = activite.get(element.id)
    return {
      ...element,
      valeurs: {
        ...element.valeurs,
        mandats: a?.mandats ?? null,
        vendus: a?.vendus ?? null,
        jamaisContactes: a?.jamaisContactes ?? null,
        couverture: a?.couverture ?? null,
      },
    }
  })
}

// ---------------------------------------------------------------------------
// Parcelles cadastrales
// ---------------------------------------------------------------------------

/** Une commune dont les parcelles sont préparées (`public/donnees-couches/parcelles/index.json`). */
export type CommuneParcelles = { code: string; nom: string }

export function lireIndexParcelles(valeur: unknown): CommuneParcelles[] {
  if (!estObjet(valeur) || !Array.isArray(valeur.communes)) return []
  const communes: CommuneParcelles[] = []
  for (const c of valeur.communes as unknown[]) {
    if (!estObjet(c) || typeof c.code !== 'string' || typeof c.nom !== 'string') continue
    communes.push({ code: c.code, nom: c.nom })
  }
  return communes
}

function rectangle(polygones: readonly Polygone[]): RectangleLonLat {
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const polygone of polygones) {
    for (const [lon, lat] of polygone[0] ?? []) {
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
  }
  return { minLon, maxLon, minLat, maxLat }
}

/**
 * Deux parcelles peuvent porter la même référence (commune née d'une fusion) : leur nom dit
 * alors laquelle est laquelle, par leur place l'une par rapport à l'autre.
 */
function distinguerHomonymes(elements: ElementDonnees[]): ElementDonnees[] {
  const parNom = new Map<string, ElementDonnees[]>()
  for (const e of elements) parNom.set(e.nom, [...(parNom.get(e.nom) ?? []), e])
  const reperes = new Map<string, string>()
  for (const homonymes of parNom.values()) {
    if (homonymes.length < 2) continue
    homonymes.forEach((e, i) => reperes.set(e.id, `${i + 1} sur ${homonymes.length}`))
    const [a, b] = homonymes
    if (homonymes.length > 2 || a === undefined || b === undefined) continue
    const nord = (a.rect.minLat + a.rect.maxLat - b.rect.minLat - b.rect.maxLat) / 2
    const est =
      ((a.rect.minLon + a.rect.maxLon - b.rect.minLon - b.rect.maxLon) / 2) *
      Math.cos((a.rect.minLat * Math.PI) / 180)
    if (nord === 0 && est === 0) continue
    const enLatitude = Math.abs(nord) >= Math.abs(est)
    const premierDevant = enLatitude ? nord > 0 : est > 0
    const [devant, derriere] = enLatitude ? ['au nord', 'au sud'] : ['à l’est', 'à l’ouest']
    reperes.set(a.id, premierDevant ? devant : derriere)
    reperes.set(b.id, premierDevant ? derriere : devant)
  }
  return elements.map((e) => {
    const repere = reperes.get(e.id)
    return repere === undefined ? e : { ...e, nom: `${e.nom} (${repere})` }
  })
}

/**
 * Les parcelles d'un fichier de commune sous forme d'éléments de la carte. Une parcelle sans
 * contour lisible est écartée ; deux parcelles de même référence gardent des identifiants et des
 * noms distincts.
 */
export function lireParcelles(valeur: unknown, commune: string): ElementDonnees[] {
  if (!estObjet(valeur) || !Array.isArray(valeur.features)) return []
  const elements: ElementDonnees[] = []
  const vus = new Map<string, number>()
  for (const entite of valeur.features as unknown[]) {
    if (!estObjet(entite) || !estObjet(entite.geometry)) continue
    const proprietes = estObjet(entite.properties) ? entite.properties : {}
    const ref = typeof proprietes.ref === 'string' ? proprietes.ref : null
    if (ref === null) continue
    const g = entite.geometry
    const coordonnees = g.coordinates as unknown
    const polygones: Polygone[] =
      g.type === 'Polygon'
        ? [coordonnees as Polygone]
        : g.type === 'MultiPolygon'
          ? (coordonnees as Polygone[])
          : []
    if (polygones.length === 0 || polygones.some((p) => !Array.isArray(p) || p[0] === undefined)) {
      continue
    }
    const rect = rectangle(polygones)
    if (!Number.isFinite(rect.minLon)) continue
    const n = vus.get(ref) ?? 0
    vus.set(ref, n + 1)
    const surface =
      typeof proprietes.surface === 'number' && Number.isFinite(proprietes.surface)
        ? proprietes.surface
        : null
    elements.push({
      id: n === 0 ? `${commune}-${ref}` : `${commune}-${ref}-${n + 1}`,
      nom: `Parcelle ${ref}`,
      sousTitre: `Cadastre · commune ${commune}`,
      polygones,
      rect,
      valeurs: { surface },
      surfaceKm2: surfaceKm2(polygones, rect),
    })
  }
  return distinguerHomonymes(elements)
}
