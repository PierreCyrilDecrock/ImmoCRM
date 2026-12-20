import { describe, expect, it } from 'vitest'
import {
  biensCommuns,
  contenuDuContour,
  contourVersTrace,
  MESSAGES_CONTOUR,
  phraseChevauchement,
  pointDansContour,
  rangCouleurZone,
  traceVersContour,
  validerContour,
  validerTrace,
  zonesDessinees,
  type Contour,
  type PointContour,
  type Sommet,
} from './contour'

/**
 * Les mêmes cas, avec les mêmes résultats, que `supabase/tests/zones-contours.sql`
 * (docs/zones-dessinees.md, « Cas fixes »). Les points sont écrits (x, y) = (longitude,
 * latitude), comme dans le document.
 */
function polygone(...positions: [number, number][]): Contour {
  const premiere = positions[0] as [number, number]
  return { type: 'Polygon', coordinates: [[...positions, premiere]] }
}

const CARRE_A = polygone([0, 0], [10, 0], [10, 10], [0, 10])
const CARRE_B = polygone([5, 5], [15, 5], [15, 15], [5, 15])
const ZONE_U = polygone([0, 0], [9, 0], [9, 9], [6, 9], [6, 3], [3, 3], [3, 9], [0, 9])

/** Un point (x, y) de la documentation : longitude x, latitude y. */
const dans = (contour: Contour, x: number, y: number) => pointDansContour(y, x, contour)

describe('pointDansContour, carré A', () => {
  it.each([
    [1, 5, 5, true, 'intérieur'],
    [2, 15, 5, false, 'extérieur'],
    [3, 0, 0, true, 'sommet'],
    [4, 10, 10, true, 'sommet'],
    [5, 5, 0, true, 'arête horizontale'],
    [6, 10, 5, true, 'arête verticale'],
    [7, -0.0000001, 5, false, "juste hors de l'arête"],
    [8, 5, 10.0000001, false, "juste hors de l'arête"],
    [9, -5, 10, false, 'rayon aligné sur un côté, point en dehors'],
  ])('cas %i (%f, %f) : %s', (_n, x, y, attendu) => {
    expect(dans(CARRE_A, x as number, y as number)).toBe(attendu)
  })
})

describe('pointDansContour, zone en U', () => {
  it.each([
    [10, 1, 5, true, 'bras gauche'],
    [11, 7, 5, true, 'bras droit'],
    [12, 4, 1, true, 'fond du U'],
    [13, 4, 5, false, "dans l'encoche (concave)"],
    [14, 4, 3, true, "arête du fond de l'encoche"],
    [15, 3, 6, true, "arête verticale de l'encoche"],
    [16, 4, 9, false, 'rayon passant par des sommets'],
    [17, 1, 9, true, 'arête haute'],
    [18, 4, 9.5, false, "au-dessus de l'encoche"],
  ])('cas %i (%f, %f) : %s', (_n, x, y, attendu) => {
    expect(dans(ZONE_U, x as number, y as number)).toBe(attendu)
  })

  it("sans position ou sans contour, un point n'est dans aucune zone", () => {
    expect(pointDansContour(null, 5, CARRE_A)).toBe(false)
    expect(pointDansContour(5, null, CARRE_A)).toBe(false)
    expect(pointDansContour(5, 5, null)).toBe(false)
    expect(pointDansContour(5, 5, { type: 'Point' })).toBe(false)
  })
})

describe('validerContour', () => {
  it('accepte un carré et un U, quel que soit le sens', () => {
    expect(validerContour(CARRE_A).ok).toBe(true)
    expect(validerContour(ZONE_U).ok).toBe(true)
    expect(validerContour(polygone([0, 0], [0, 10], [10, 10], [10, 0])).ok).toBe(true)
  })

  const refus = (contour: unknown) => {
    const resultat = validerContour(contour)
    return resultat.ok ? null : resultat.message
  }

  it('refuse un tracé en « 8 » (nœud papillon)', () => {
    expect(refus(polygone([0, 0], [10, 10], [10, 0], [0, 10]))).toBe(MESSAGES_CONTOUR.croise)
  })

  it('refuse des points alignés : aucune surface', () => {
    expect(refus(polygone([0, 0], [5, 5], [10, 10]))).toBe(MESSAGES_CONTOUR.sansSurface)
  })

  it('refuse deux sommets seulement', () => {
    expect(refus(polygone([0, 0], [5, 5]))).toBe(MESSAGES_CONTOUR.troisPoints)
  })

  it('refuse un point hors de la terre (latitude 95)', () => {
    expect(refus(polygone([0, 0], [10, 0], [10, 95]))).toBe(MESSAGES_CONTOUR.horsDeLaCarte)
    expect(refus(polygone([0, 0], [190, 0], [10, 10]))).toBe(MESSAGES_CONTOUR.horsDeLaCarte)
  })

  it('refuse un anneau non fermé', () => {
    expect(
      refus({
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
          ],
        ],
      }),
    ).toBe(MESSAGES_CONTOUR.troisPoints)
  })

  it("refuse ce qui n'est pas un polygone à un seul anneau", () => {
    expect(refus(null)).toBe(MESSAGES_CONTOUR.pasUnContour)
    expect(refus({ type: 'Point', coordinates: [1, 2] })).toBe(MESSAGES_CONTOUR.pasUnContour)
    expect(refus({ type: 'Polygon', coordinates: [] })).toBe(MESSAGES_CONTOUR.pasUnContour)
    expect(refus({ type: 'Polygon', coordinates: [[[0, 0, 1]], [[1, 1]]] })).toBe(
      MESSAGES_CONTOUR.pasUnContour,
    )
  })

  it('refuse plus de 500 sommets', () => {
    const sommets: [number, number][] = []
    for (let i = 0; i < 501; i += 1) {
      const angle = (i / 501) * 2 * Math.PI
      sommets.push([Math.cos(angle), Math.sin(angle)])
    }
    expect(refus(polygone(...sommets))).toBe(MESSAGES_CONTOUR.tropDePoints)
  })

  it('refuse un côté qui en touche un autre par un sommet', () => {
    // Le sommet (5, 5) tombe sur le côté (0,0)-(10,10)... ici sur le côté du bas.
    expect(refus(polygone([0, 0], [10, 0], [10, 10], [5, 0], [0, 10]))).toBe(
      MESSAGES_CONTOUR.croise,
    )
  })
})

describe('conversions tracé et contour', () => {
  const trace: Sommet[] = [
    [45.7, 4.8],
    [45.7, 4.81],
    [45.71, 4.81],
  ]

  it("range les positions en [longitude, latitude] et ferme l'anneau", () => {
    const contour = traceVersContour(trace)
    expect(contour.coordinates[0]).toEqual([
      [4.8, 45.7],
      [4.81, 45.7],
      [4.81, 45.71],
      [4.8, 45.7],
    ])
  })

  it('arrondit à six décimales et fusionne deux sommets égaux consécutifs', () => {
    const contour = traceVersContour([
      [45.7000004, 4.8000004],
      [45.7000001, 4.8000001],
      [45.7, 4.81],
      [45.71, 4.81],
    ])
    expect(contour.coordinates[0]).toHaveLength(4)
    expect(contour.coordinates[0]?.[0]).toEqual([4.8, 45.7])
  })

  it('ne répète pas le premier sommet quand le tracé revient dessus', () => {
    const contour = traceVersContour([...trace, trace[0] as Sommet])
    expect(contour.coordinates[0]).toHaveLength(4)
  })

  it('revient au tracé de départ', () => {
    expect(contourVersTrace(traceVersContour(trace))).toEqual(trace)
  })

  it('ne lit pas un contour illisible', () => {
    expect(contourVersTrace(null)).toBeNull()
    expect(contourVersTrace({ type: 'Polygon', coordinates: [[[0, 0]]] })).toBeNull()
  })

  it('valide directement un tracé', () => {
    expect(validerTrace(trace).ok).toBe(true)
    expect(validerTrace(trace.slice(0, 2)).ok).toBe(false)
    expect(
      validerTrace([
        [0, 0],
        [10, 10],
        [0, 10],
        [10, 0],
      ]),
    ).toEqual({ ok: false, message: MESSAGES_CONTOUR.croise })
  })
})

describe('contenu et chevauchements', () => {
  // Les biens b1 à b6 de la documentation, plus b7 sans position (absent des points), b8 archivé
  // (absent des points) et un bien en position approximative.
  const point = (id: string, x: number, y: number, rue: string | null = null): PointContour => ({
    id,
    latitude: y,
    longitude: x,
    zoneId: rue,
  })
  const points: PointContour[] = [
    point('b1', 2, 2, 'rue1'),
    point('b2', 7, 7, 'rue1'),
    point('b3', 12, 12, 'rue2'),
    point('b4', 20, 20),
    point('b5', 5, 5, 'rue1'),
    point('b6', 10, 10, 'rue1'),
    { id: 'b9', latitude: 3, longitude: 3, zoneId: 'rue1', approximative: true },
  ]
  const zoneA = {
    id: 'A',
    nom: 'Zone A',
    type: 'zone',
    contour: CARRE_A as unknown as never,
    contour_a_valider: false,
  }
  const zoneB = { ...zoneA, id: 'B', nom: 'Zone B', contour: CARRE_B as unknown as never }

  it('compte 4 biens dans A et 4 dans B, et 5 biens distincts', () => {
    const a = contenuDuContour(CARRE_A, points)
    const b = contenuDuContour(CARRE_B, points)
    expect(a.idsBiens.sort()).toEqual(['b1', 'b2', 'b5', 'b6'])
    expect(b.idsBiens.sort()).toEqual(['b2', 'b3', 'b5', 'b6'])
    expect(new Set([...a.idsBiens, ...b.idsBiens]).size).toBe(5)
    expect(a.biens + b.biens).toBe(8)
  })

  it('compte les rues touchées et écarte les positions approximatives', () => {
    const a = contenuDuContour(CARRE_A, points)
    expect(a.ruesIds).toEqual(['rue1'])
    expect(a.idsBiens).not.toContain('b9')
    expect(contenuDuContour(CARRE_B, points).ruesIds.sort()).toEqual(['rue1', 'rue2'])
  })

  it('ne compte rien pour un contour illisible', () => {
    expect(contenuDuContour(null, points)).toEqual({ biens: 0, idsBiens: [], ruesIds: [] })
  })

  it('A chevauche B avec 3 biens en commun (b2, b5, b6)', () => {
    expect(biensCommuns(CARRE_A, [zoneB], points)).toEqual([
      { zoneId: 'B', nom: 'Zone B', biensCommuns: 3 },
    ])
    expect(phraseChevauchement({ zoneId: 'B', nom: 'Zone B', biensCommuns: 3 })).toBe(
      'Chevauche Zone B (3 biens en commun)',
    )
  })

  it('ignore la zone retouchée, une zone sans bien en commun et une zone à valider', () => {
    expect(biensCommuns(CARRE_A, [zoneA, zoneB], points, 'A')).toHaveLength(1)
    const loin = polygone([50, 50], [60, 50], [60, 60], [50, 60])
    expect(biensCommuns(CARRE_A, [{ ...zoneB, id: 'L', contour: loin as never }], points)).toEqual(
      [],
    )
    expect(biensCommuns(CARRE_A, [{ ...zoneB, contour_a_valider: true }], points)).toEqual([])
  })

  it('ne montre que les zones dessinées actives au contour valide', () => {
    const secteur = { ...zoneA, id: 'S', type: 'secteur', contour: null }
    const archivee = { ...zoneA, id: 'X', archived_at: '2026-12-01T00:00:00Z' }
    const croisee = {
      ...zoneA,
      id: 'C',
      contour: polygone([0, 0], [10, 10], [10, 0], [0, 10]) as never,
    }
    expect(zonesDessinees([zoneA, secteur, archivee, croisee, zoneB]).map((z) => z.id)).toEqual([
      'A',
      'B',
    ])
  })

  it('un quadrilatère tracé de 1 à 11 entoure b1, b2, b5 et b6', () => {
    const trace: Sommet[] = [
      [1, 1],
      [1, 11],
      [11, 11],
      [11, 1],
    ]
    const valide = validerTrace(trace)
    expect(valide.ok).toBe(true)
    if (valide.ok) expect(contenuDuContour(valide.contour, points).biens).toBe(4)
  })
})

describe('rangCouleurZone', () => {
  it('donne un rang de 1 à 6, stable pour un même identifiant', () => {
    const ids = ['a', 'b', '0c9e4a62-1d2f-4f5b-9a11-3b7e55aa0001', 'zone-xyz']
    for (const id of ids) {
      const rang = rangCouleurZone(id)
      expect(rang).toBeGreaterThanOrEqual(1)
      expect(rang).toBeLessThanOrEqual(6)
      expect(rangCouleurZone(id)).toBe(rang)
    }
  })
})
