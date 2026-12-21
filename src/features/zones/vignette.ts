import type { Contour, Sommet } from './contour'

/**
 * Le dessin d'un contour dans une boîte, sans fond de carte ni appel au réseau : la miniature
 * d'une zone (liste des zones, campagnes). Les positions sont des sommets `[latitude, longitude]` ;
 * le contour GeoJSON est en `[longitude, latitude]`.
 */

/** Un bien placé sur la carte : sa position, et s'il est au centre de la commune (D11). */
export type BienPlace = {
  id: string
  latitude: number
  longitude: number
  /** Position « au centre de la commune » : le bien ne compte pour aucune zone (D11). */
  approximative?: boolean
}

function cosinusMoyen(sommets: readonly Sommet[]): number {
  if (sommets.length === 0) return 1
  const moyenne = sommets.reduce((somme, s) => somme + s[0], 0) / sommets.length
  return Math.max(Math.cos((moyenne * Math.PI) / 180), 1e-6)
}

export type DessinVignette = {
  /** Les sommets du contour, `x,y x,y …`, pour un polygone SVG ; `null` sans contour. */
  contour: string | null
  /** Les biens à dessiner. `propre` : un bien de la zone ; sinon, un autre bien du cadre. */
  points: { x: number; y: number; propre: boolean }[]
}

const AUTRES_BIENS_MAX = 300

/**
 * Dessin d'une proposition dans une boîte de `largeur` × `hauteur` : le contour et les biens
 * placés (ceux de la zone en plein, les autres seulement s'ils sont dans le cadre). Le
 * cadre est celui du contour et des biens de la zone, avec une marge ; l'échelle est la même
 * dans les deux sens (un carré reste un carré). Pur, testé.
 */
export function dessinerVignette(
  contour: Contour | null,
  biens: readonly BienPlace[],
  propres: ReadonlySet<string>,
  largeur = 240,
  hauteur = 150,
): DessinVignette {
  const sommets: Sommet[] =
    contour === null
      ? []
      : contour.coordinates[0].map(([longitude, latitude]) => [latitude, longitude] as Sommet)
  const cadre = [
    ...sommets,
    ...biens.filter((b) => propres.has(b.id)).map((b) => [b.latitude, b.longitude] as Sommet),
  ]
  if (cadre.length === 0) return { contour: null, points: [] }
  const cos = cosinusMoyen(cadre)
  const xs = cadre.map((s) => s[1] * cos)
  const ys = cadre.map((s) => s[0])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const marge = 0.08
  const etendueX = Math.max(maxX - minX, 1e-9)
  const etendueY = Math.max(maxY - minY, 1e-9)
  const echelle = Math.min(
    (largeur * (1 - 2 * marge)) / etendueX,
    (hauteur * (1 - 2 * marge)) / etendueY,
  )
  const decalX = (largeur - etendueX * echelle) / 2
  const decalY = (hauteur - etendueY * echelle) / 2
  const placer = (latitude: number, longitude: number) => ({
    x: Math.round((decalX + (longitude * cos - minX) * echelle) * 10) / 10,
    y: Math.round((hauteur - (decalY + (latitude - minY) * echelle)) * 10) / 10,
  })

  const points: DessinVignette['points'] = []
  let autres = 0
  for (const bien of biens) {
    const propre = propres.has(bien.id)
    if (!propre) {
      if (bien.approximative === true || autres >= AUTRES_BIENS_MAX) continue
      const x = bien.longitude * cos
      if (x < minX || x > maxX || bien.latitude < minY || bien.latitude > maxY) continue
      autres += 1
    }
    points.push({ ...placer(bien.latitude, bien.longitude), propre })
  }
  return {
    contour:
      contour === null
        ? null
        : sommets
            .slice(0, -1)
            .map(([latitude, longitude]) => {
              const { x, y } = placer(latitude, longitude)
              return `${x},${y}`
            })
            .join(' '),
    points,
  }
}
