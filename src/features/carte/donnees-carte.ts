/**
 * L'onglet « Données et statistiques » de la carte : ce qu'une couche montre, comment on la
 * colore, et ce que dit le détail d'un élément cliqué. Fonctions pures, testées ; l'affichage est
 * dans `CarteDonnees.tsx` et `DetailElement.tsx`.
 *
 * Pour ajouter une couche (les parcelles cadastrales, les transactions…) : décrire ses éléments
 * en `ElementDonnees`, ajouter une entrée à `COUCHES_DONNEES` avec le chargeur qui les produit, et
 * ses indicateurs. Rien d'autre à changer dans la page : le choix de la couche, la coloration, la
 * légende, le clic et le panneau de détail la prennent en charge.
 */

import { contourVersTrace, validerTrace, type Sommet } from '../zones/contour'
import {
  dansRectangle,
  pointDansUnite,
  type Decoupage,
  type Polygone,
  type PointCompte,
  type RectangleLonLat,
  type UniteDecoupage,
} from './decoupages'

export type IdIndicateur =
  // Le socle (couches communes et IRIS).
  | 'habitants'
  | 'proprietaires'
  | 'densite'
  | 'biens'
  // Ventes passées (DVF).
  | 'prixAppartement'
  | 'prixMaison'
  | 'ventes'
  // Logement (Insee).
  | 'vacants'
  | 'maisons'
  | 'ancien'
  | 'stables'
  | 'fioul'
  // Passoires thermiques (DPE).
  | 'passoires'
  | 'efg'
  | 'nbDpe'
  // Mon activité (calculée dans le navigateur).
  | 'mandats'
  | 'vendus'
  | 'jamaisContactes'
  | 'couverture'
  // Parcelles cadastrales.
  | 'surface'

/** Les indicateurs du socle : toujours proposés sur les communes et les IRIS. */
export const INDICATEURS_SOCLE: readonly IdIndicateur[] = [
  'habitants',
  'proprietaires',
  'densite',
  'biens',
]

export type Indicateur = {
  id: IdIndicateur
  libelle: string
  /** Le libellé court d'une tuile du détail. */
  court: string
  /** Ce qui suit le nombre (« % », « hab./km² »). */
  unite: string
  /** Une phrase pour la légende et l'aide. */
  aide: string
}

export const INDICATEURS: Readonly<Record<IdIndicateur, Indicateur>> = {
  habitants: {
    id: 'habitants',
    libelle: 'Population',
    court: 'Habitants',
    unite: '',
    aide: 'Habitants au recensement',
  },
  proprietaires: {
    id: 'proprietaires',
    libelle: 'Part de propriétaires',
    court: 'Propriétaires occupants',
    unite: ' %',
    aide: 'Part des résidences principales occupées par leur propriétaire',
  },
  densite: {
    id: 'densite',
    libelle: 'Densité de population',
    court: 'Densité',
    unite: ' hab./km²',
    aide: 'Habitants par kilomètre carré',
  },
  biens: {
    id: 'biens',
    libelle: 'Mes biens',
    court: 'Mes biens',
    unite: '',
    aide: 'Biens connus placés dans le périmètre',
  },
  prixAppartement: {
    id: 'prixAppartement',
    libelle: 'Ventes : prix au m² des appartements',
    court: 'Prix m² appartements',
    unite: ' €/m²',
    aide: 'Prix médian au m² des appartements vendus de 2023 à 2025 (DVF) ; non affiché sous 5 ventes',
  },
  prixMaison: {
    id: 'prixMaison',
    libelle: 'Ventes : prix au m² des maisons',
    court: 'Prix m² maisons',
    unite: ' €/m²',
    aide: 'Prix médian au m² des maisons vendues de 2023 à 2025 (DVF) ; non affiché sous 5 ventes',
  },
  ventes: {
    id: 'ventes',
    libelle: 'Ventes : nombre de ventes',
    court: 'Ventes 2023-2025',
    unite: '',
    aide: 'Appartements et maisons vendus de 2023 à 2025 et retenus pour les prix (une vente = un seul logement)',
  },
  vacants: {
    id: 'vacants',
    libelle: 'Logements vacants',
    court: 'Logements vacants',
    unite: ' %',
    aide: 'Part des logements vacants (recensement)',
  },
  maisons: {
    id: 'maisons',
    libelle: 'Part de maisons',
    court: 'Maisons',
    unite: ' %',
    aide: 'Part des résidences principales qui sont des maisons',
  },
  ancien: {
    id: 'ancien',
    libelle: 'Logements d’avant 1946',
    court: 'Logements d’avant 1946',
    unite: ' %',
    aide: 'Part des résidences principales construites avant 1946',
  },
  stables: {
    id: 'stables',
    libelle: 'Ménages installés depuis 10 ans ou plus',
    court: 'Installés depuis 10 ans ou plus',
    unite: ' %',
    aide: 'Part des ménages dans leur logement depuis dix ans ou plus : propriétaires peu mobiles',
  },
  fioul: {
    id: 'fioul',
    libelle: 'Chauffage au fioul',
    court: 'Chauffage au fioul',
    unite: ' %',
    aide: 'Part des résidences principales chauffées principalement au fioul',
  },
  passoires: {
    id: 'passoires',
    libelle: 'Passoires thermiques (F et G)',
    court: 'Passoires thermiques',
    unite: ' %',
    aide: 'Part des DPE classés F ou G parmi ceux établis depuis juillet 2021',
  },
  efg: {
    id: 'efg',
    libelle: 'Logements classés E, F ou G',
    court: 'Classés E, F ou G',
    unite: ' %',
    aide: 'Part des DPE classés E, F ou G (concernés par les interdictions de location à venir)',
  },
  nbDpe: {
    id: 'nbDpe',
    libelle: 'Nombre de DPE établis',
    court: 'DPE établis',
    unite: '',
    aide: 'DPE établis depuis juillet 2021 : plus il est petit, moins la part est fiable',
  },
  mandats: {
    id: 'mandats',
    libelle: 'Mon activité : biens en mandat',
    court: 'Mes biens en mandat',
    unite: '',
    aide: 'Vos biens en mandat ou sous offre dans le périmètre',
  },
  vendus: {
    id: 'vendus',
    libelle: 'Mon activité : biens vendus',
    court: 'Mes biens vendus',
    unite: '',
    aide: 'Vos biens vendus dans le périmètre',
  },
  jamaisContactes: {
    id: 'jamaisContactes',
    libelle: 'Mon activité : biens jamais contactés',
    court: 'Jamais contactés',
    unite: '',
    aide: 'Biens repérés sans aucun échange noté : ce qui reste à prospecter',
  },
  couverture: {
    id: 'couverture',
    libelle: 'Mon activité : part déjà contactée',
    court: 'Déjà contactés',
    unite: ' %',
    aide: 'Part de vos biens du périmètre qui ont reçu au moins un échange',
  },
  surface: {
    id: 'surface',
    libelle: 'Surface cadastrale',
    court: 'Surface cadastrale',
    unite: ' m²',
    aide: 'Contenance de la parcelle au cadastre',
  },
}

/** Un élément cliquable d'une couche : une commune, un IRIS, plus tard une parcelle. */
export type ElementDonnees = {
  /** Unique dans sa couche. */
  id: string
  nom: string
  /** Une ligne grise sous le nom : « Oullins · code 693880101 ». */
  sousTitre: string
  polygones: readonly Polygone[]
  rect: RectangleLonLat
  valeurs: Readonly<Partial<Record<IdIndicateur, number | null>>>
  /** Surface en km², pour le détail. */
  surfaceKm2: number | null
  /** L'unité d'origine, quand l'élément en vient (pour créer une zone depuis son contour). */
  unite?: UniteDecoupage
}

export type DescriptionCouche = {
  id: string
  libelle: string
  description: string
  /** `bientot` : annoncée dans la liste, pas encore choisissable. */
  etat: 'disponible' | 'bientot'
  indicateurs: readonly IdIndicateur[]
  /** Le fichier de découpage qui la fournit, pour les couches faites de communes ou d'IRIS. */
  decoupage?: Decoupage
  /** Couche de parcelles cadastrales : le fichier d'une commune à la fois. */
  parcelles?: boolean
}

/** Les couches proposées, dans l'ordre d'affichage. */
export const COUCHES_DONNEES: readonly DescriptionCouche[] = [
  {
    id: 'communes',
    libelle: 'Communes',
    description: 'Contours et statistiques de la commune',
    etat: 'disponible',
    indicateurs: INDICATEURS_SOCLE,
    decoupage: 'communes',
  },
  {
    id: 'iris',
    libelle: 'IRIS',
    description: 'Découpage infracommunal de l’Insee',
    etat: 'disponible',
    indicateurs: INDICATEURS_SOCLE,
    decoupage: 'iris',
  },
  {
    id: 'parcelles',
    libelle: 'Parcelles cadastrales',
    description: 'Plan cadastral : une parcelle par élément (Oullins d’abord)',
    etat: 'disponible',
    indicateurs: ['surface'],
    parcelles: true,
  },
]

// ---------------------------------------------------------------------------
// Surface
// ---------------------------------------------------------------------------

/** Aire d'un anneau en degrés², par la formule du lacet (signe ignoré). */
function aireAnneau(anneau: readonly (readonly [number, number])[], echelle: number): number {
  let somme = 0
  for (let i = 0; i < anneau.length; i += 1) {
    const [x1, y1] = anneau[i] as readonly [number, number]
    const [x2, y2] = anneau[(i + 1) % anneau.length] as readonly [number, number]
    somme += x1 * echelle * y2 - x2 * echelle * y1
  }
  return Math.abs(somme) / 2
}

const KM_PAR_DEGRE = 111.32

/** La surface d'un ensemble de polygones, en km² (trous retirés), à environ 1 % près. */
export function surfaceKm2(polygones: readonly Polygone[], rect: RectangleLonLat): number {
  const echelle = Math.cos((((rect.minLat + rect.maxLat) / 2) * Math.PI) / 180)
  let total = 0
  for (const polygone of polygones) {
    polygone.forEach((anneau, rang) => {
      const aire = aireAnneau(anneau, echelle) * KM_PAR_DEGRE * KM_PAR_DEGRE
      total += rang === 0 ? aire : -aire
    })
  }
  return Math.max(0, total)
}

// ---------------------------------------------------------------------------
// Éléments
// ---------------------------------------------------------------------------

/** Les éléments d'une couche de découpage, avec leurs indicateurs et le nombre de biens. */
export function elementsDepuisUnites(
  unites: readonly UniteDecoupage[],
  biens: ReadonlyMap<string, number>,
  couche: Decoupage,
): ElementDonnees[] {
  return unites.map((unite) => {
    const surface = surfaceKm2(unite.polygones, unite.rect)
    const densite =
      unite.habitants !== null && surface > 0 ? Math.round(unite.habitants / surface) : null
    const sousTitre =
      couche === 'iris'
        ? `${unite.commune ?? 'IRIS'} · code ${unite.code}`
        : `Commune · code ${unite.code}`
    return {
      id: unite.code,
      nom: unite.nom,
      sousTitre,
      polygones: unite.polygones,
      rect: unite.rect,
      valeurs: {
        habitants: unite.habitants,
        proprietaires: unite.partProprietaires,
        densite,
        biens: biens.get(unite.code) ?? 0,
      },
      surfaceKm2: surface,
      unite,
    }
  })
}

// ---------------------------------------------------------------------------
// Coloration
// ---------------------------------------------------------------------------

/** Nombre de teintes de la coloration. */
export const NOMBRE_CLASSES = 5

/**
 * Les bornes de la coloration : des quantiles, pour que chaque teinte serve à peu près autant.
 * Renvoie `NOMBRE_CLASSES - 1` seuils croissants ; vide s'il n'y a aucune valeur connue.
 */
export function seuilsDeClasses(valeurs: readonly (number | null | undefined)[]): number[] {
  const connues = valeurs
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .sort((a, b) => a - b)
  if (connues.length === 0) return []
  const seuils: number[] = []
  for (let i = 1; i < NOMBRE_CLASSES; i += 1) {
    const rang = Math.min(connues.length - 1, Math.floor((i / NOMBRE_CLASSES) * connues.length))
    seuils.push(connues[rang] as number)
  }
  return seuils
}

/** La classe (0 à 4) d'une valeur, ou `null` si elle est inconnue. */
export function classeDe(
  valeur: number | null | undefined,
  seuils: readonly number[],
): number | null {
  if (typeof valeur !== 'number' || !Number.isFinite(valeur) || seuils.length === 0) return null
  let classe = 0
  for (const seuil of seuils) {
    if (valeur >= seuil) classe += 1
  }
  return Math.min(classe, NOMBRE_CLASSES - 1)
}

/** L'opacité de remplissage de chaque classe : de claire à marquée. */
export const OPACITES_CLASSES: readonly number[] = [0.1, 0.25, 0.4, 0.55, 0.7]

/** La valeur d'un indicateur pour un élément. */
export function valeurDe(element: ElementDonnees, indicateur: IdIndicateur): number | null {
  return element.valeurs[indicateur] ?? null
}

/** Les bornes de la légende : plus petite et plus grande valeurs connues. */
export function etendue(
  elements: readonly ElementDonnees[],
  indicateur: IdIndicateur,
): { min: number; max: number } | null {
  let min = Infinity
  let max = -Infinity
  for (const element of elements) {
    const v = valeurDe(element, indicateur)
    if (v === null) continue
    if (v < min) min = v
    if (v > max) max = v
  }
  return Number.isFinite(min) ? { min, max } : null
}

/** Les tuiles du socle, dans l'ordre ; les indicateurs des jeux actifs suivent. */
const TUILES_SOCLE: readonly IdIndicateur[] = ['habitants', 'densite', 'biens']

/** Les tuiles à montrer pour un élément : le socle, puis tout indicateur dont il a une valeur. */
export function tuilesDe(element: ElementDonnees): IdIndicateur[] {
  const presents = Object.keys(element.valeurs) as IdIndicateur[]
  const socle = TUILES_SOCLE.filter((id) => presents.includes(id))
  const autres = presents.filter((id) => id !== 'proprietaires' && !TUILES_SOCLE.includes(id))
  return [...socle, ...autres]
}

/** Un indicateur écrit pour le détail : « 41 % », « 12 480 », « – » s'il est inconnu. */
export function ecrireIndicateur(valeur: number | null, indicateur: Indicateur): string {
  if (valeur === null) return 'non connu'
  return `${valeur.toLocaleString('fr-FR')}${indicateur.unite}`
}

// ---------------------------------------------------------------------------
// Zones concernées
// ---------------------------------------------------------------------------

/**
 * Les zones dessinées qui touchent un élément : son centre est dans l'élément, ou l'un de ses
 * sommets y est, ou le centre de l'élément est dans la zone. Approximation de lecture (pour la
 * liste « Mes zones concernées »), pas un calcul de surface.
 */
export function zonesTouchees<Z extends { id: string; contour: unknown }>(
  element: ElementDonnees,
  zones: readonly Z[],
): Z[] {
  const unite = element.unite
  if (unite === undefined) return []
  return zones.filter((zone) => {
    const sommets = contourVersTrace(zone.contour)
    if (sommets === null || sommets.length === 0) return false
    const dedans = (s: Sommet) => pointDansUnite(s[1], s[0], unite)
    const centre: Sommet = [
      sommets.reduce((t, s) => t + s[0], 0) / sommets.length,
      sommets.reduce((t, s) => t + s[1], 0) / sommets.length,
    ]
    if (dedans(centre) || sommets.some(dedans)) return true
    // La zone peut contenir l'élément sans qu'aucun de ses sommets y soit : on teste son centre.
    const milieu: Sommet = [
      (unite.rect.minLat + unite.rect.maxLat) / 2,
      (unite.rect.minLon + unite.rect.maxLon) / 2,
    ]
    return (
      dansRectangle(milieu[1], milieu[0], {
        minLon: Math.min(...sommets.map((s) => s[1])),
        maxLon: Math.max(...sommets.map((s) => s[1])),
        minLat: Math.min(...sommets.map((s) => s[0])),
        maxLat: Math.max(...sommets.map((s) => s[0])),
      }) && pointDansSommets(milieu, sommets)
    )
  })
}

function pointDansSommets(point: Sommet, sommets: readonly Sommet[]): boolean {
  let dedans = false
  let j = sommets.length - 1
  for (let i = 0; i < sommets.length; i += 1) {
    const [yi, xi] = sommets[i] as Sommet
    const [yj, xj] = sommets[j] as Sommet
    if (
      yi > point[0] !== yj > point[0] &&
      point[1] < ((xj - xi) * (point[0] - yi)) / (yj - yi) + xi
    ) {
      dedans = !dedans
    }
    j = i
  }
  return dedans
}

// ---------------------------------------------------------------------------
// Créer une zone depuis un contour
// ---------------------------------------------------------------------------

/** Au plus ce nombre de sommets : le tracé reste maniable et la base en accepte 500. */
export const SOMMETS_VISES = 160

function distancePointSegment(p: Sommet, a: Sommet, b: Sommet, echelle: number): number {
  const ax = a[1] * echelle
  const ay = a[0]
  const bx = b[1] * echelle
  const by = b[0]
  const px = p[1] * echelle
  const py = p[0]
  const dx = bx - ax
  const dy = by - ay
  const carre = dx * dx + dy * dy
  const t = carre === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / carre))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Douglas-Peucker sur une ligne ouverte ; `tolerance` en degrés de latitude. */
function simplifierLigne(ligne: readonly Sommet[], tolerance: number, echelle: number): Sommet[] {
  if (ligne.length <= 2) return [...ligne]
  const garde = new Array<boolean>(ligne.length).fill(false)
  garde[0] = true
  garde[ligne.length - 1] = true
  const pile: [number, number][] = [[0, ligne.length - 1]]
  while (pile.length > 0) {
    const [debut, fin] = pile.pop() as [number, number]
    let pire = 0
    let rang = -1
    for (let i = debut + 1; i < fin; i += 1) {
      const d = distancePointSegment(
        ligne[i] as Sommet,
        ligne[debut] as Sommet,
        ligne[fin] as Sommet,
        echelle,
      )
      if (d > pire) {
        pire = d
        rang = i
      }
    }
    if (rang !== -1 && pire > tolerance) {
      garde[rang] = true
      pile.push([debut, rang], [rang, fin])
    }
  }
  return ligne.filter((_, i) => garde[i])
}

/** Le tracé qu'on peut proposer à partir d'un élément, et ce qui n'a pas pu être repris. */
export type ContourPropose = {
  sommets: Sommet[]
  /** Vrai si le contour a été simplifié ou si une partie n'est pas reprise (îles, trous). */
  simplifie: boolean
  /** Le texte à montrer quand tout n'est pas repris ; `null` sinon. */
  avertissement: string | null
}

/**
 * Un contour de zone depuis un élément du découpage : le plus grand polygone, sans ses trous, et
 * simplifié jusqu'à tenir en `SOMMETS_VISES` sommets sans se croiser. `null` si rien de valide
 * n'a pu en sortir.
 */
export function contourDepuisElement(element: ElementDonnees): ContourPropose | null {
  const echelle = Math.cos((((element.rect.minLat + element.rect.maxLat) / 2) * Math.PI) / 180)
  let meilleur: Polygone | null = null
  let aireMeilleure = -1
  for (const polygone of element.polygones) {
    const exterieur = polygone[0]
    if (exterieur === undefined) continue
    const aire = aireAnneau(exterieur, echelle)
    if (aire > aireMeilleure) {
      aireMeilleure = aire
      meilleur = polygone
    }
  }
  const exterieur = meilleur?.[0]
  if (meilleur === null || exterieur === undefined) return null
  // Le sommet de fermeture est retiré ; le tracé est `[latitude, longitude]`.
  const ligne: Sommet[] = exterieur.slice(0, -1).map((p) => [p[1], p[0]] as const)
  if (ligne.length < 3) return null

  let tolerance = 0
  let sommets: Sommet[] = ligne
  let essais = 0
  // On double la tolérance (en commençant à environ 2 m) tant que le tracé est trop long ou
  // se croise après simplification.
  while (essais < 24) {
    if (sommets.length <= SOMMETS_VISES) {
      const controle = validerTrace(sommets)
      if (controle.ok) {
        const reduit = sommets.length < ligne.length
        const autres = element.polygones.length > 1
        const trous = meilleur.length > 1
        const avertissement =
          autres || trous
            ? autres
              ? 'Seul le plus grand morceau de ce contour est repris : retouchez le tracé si besoin.'
              : 'Les trous de ce contour ne sont pas repris.'
            : reduit
              ? 'Le contour a été simplifié pour rester facile à retoucher.'
              : null
        return { sommets, simplifie: reduit || autres || trous, avertissement }
      }
    }
    tolerance = tolerance === 0 ? 0.00002 : tolerance * 2
    sommets = simplifierLigne(ligne, tolerance, echelle)
    essais += 1
  }
  return null
}

/** Les points de la carte comptés dans un élément (pour le détail). */
export function biensDansElement(element: ElementDonnees, points: readonly PointCompte[]): number {
  const unite = element.unite
  if (unite === undefined) return 0
  let n = 0
  for (const p of points) {
    if (p.approximative === true) continue
    if (pointDansUnite(p.longitude, p.latitude, unite)) n += 1
  }
  return n
}
