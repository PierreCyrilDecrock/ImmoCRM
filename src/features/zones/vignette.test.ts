import { describe, expect, it } from 'vitest'
import type { Contour } from './contour'
import { dessinerVignette, type BienPlace } from './vignette'

// Des positions fictives autour de (45,00 ; 4,00) : 0,001° de latitude ≈ 111 m.
const A: [number, number] = [45.0, 4.0]
const B: [number, number] = [45.0, 4.002]
const C: [number, number] = [45.002, 4.002]
const D: [number, number] = [45.002, 4.0]
const MILIEU: [number, number] = [45.001, 4.001]

let numero = 0
function bien(position: [number, number], approximative = false): BienPlace {
  numero += 1
  return { id: `b${numero}`, latitude: position[0], longitude: position[1], approximative }
}

/** Le carré A-B-C-D, en GeoJSON `[longitude, latitude]`, fermé. */
const contour: Contour = {
  type: 'Polygon',
  coordinates: [[...[A, B, C, D, A].map(([lat, lon]) => [lon, lat] as [number, number])]],
}

describe('dessinerVignette', () => {
  const propres = [bien(A), bien(B), bien(C), bien(D)]
  const ids = new Set(propres.map((b) => b.id))

  it('garde tous les points et le contour dans la boîte', () => {
    const dessin = dessinerVignette(contour, propres, ids, 240, 150)
    expect(dessin.points).toHaveLength(4)
    for (const p of dessin.points) {
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(240)
      expect(p.y).toBeGreaterThanOrEqual(0)
      expect(p.y).toBeLessThanOrEqual(150)
      expect(p.propre).toBe(true)
    }
    const sommets = (dessin.contour ?? '').split(' ').map((c) => c.split(',').map(Number))
    expect(sommets).toHaveLength(4)
    for (const [x, y] of sommets) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(240)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(150)
    }
  })

  it('met le nord en haut : le bien le plus au nord a le plus petit y', () => {
    const dessin = dessinerVignette(null, propres, ids)
    const nord = dessin.points[2] as { y: number }
    const sud = dessin.points[0] as { y: number }
    expect(nord.y).toBeLessThan(sud.y)
  })

  it('dessine les autres biens du cadre en clair, pas ceux au centre de la commune ni hors cadre', () => {
    const autres = [bien(MILIEU), bien([46, 5]), bien([45.0005, 4.0005], true)]
    const dessin = dessinerVignette(contour, [...propres, ...autres], ids)
    expect(dessin.points.filter((p) => !p.propre)).toHaveLength(1)
  })

  it('ne dessine rien sans contour ni bien de la zone', () => {
    expect(dessinerVignette(null, propres, new Set())).toEqual({ contour: null, points: [] })
  })

  it('dessine un contour seul, sans bien', () => {
    const dessin = dessinerVignette(contour, [], new Set(), 64, 48)
    expect(dessin.contour).not.toBeNull()
    expect(dessin.points).toEqual([])
  })

  it('reste lisible pour des biens superposés', () => {
    const un = bien(A)
    const dessin = dessinerVignette(null, [un], new Set([un.id]))
    expect(dessin.points).toHaveLength(1)
    expect(Number.isFinite(dessin.points[0]?.x)).toBe(true)
  })
})
