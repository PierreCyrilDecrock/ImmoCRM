import { describe, expect, it } from 'vitest'
import { traceVersContour } from '../zones/contour'
import {
  angleHautGauche,
  arrondirALaDizaine,
  compterBiensParUnite,
  habitantsEstimes,
  irisDeLaZone,
  lireChiffres,
  lireIndex,
  lireUnites,
  libellesSansRecouvrement,
  niveauLibelle,
  phraseHabitants,
  pointDansUnite,
  rectanglesSeRecouvrent,
  type PartIris,
} from './decoupages'

/** Un carré fictif : `[lon, lat]`, de (x, y) à (x + c, y + c). */
function carre(x: number, y: number, c: number) {
  return [
    [
      [x, y],
      [x + c, y],
      [x + c, y + c],
      [x, y + c],
      [x, y],
    ],
  ]
}

const geojson = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { code: '000000001', nom: 'Iris fictif A', commune: 'Ville fictive' },
      geometry: { type: 'Polygon', coordinates: carre(4.0, 45.0, 0.01) },
    },
    {
      type: 'Feature',
      properties: { code: '000000002', nom: 'Iris fictif B', commune: 'Ville fictive' },
      geometry: { type: 'MultiPolygon', coordinates: [carre(4.01, 45.0, 0.01)] },
    },
    { type: 'Feature', properties: { nom: 'Sans code' }, geometry: { type: 'Polygon' } },
  ],
}
const chiffres = lireChiffres({
  millesime: '2023',
  communes: {},
  iris: { '000000001': [2000, 60], '000000002': [1000, null] },
})

describe('lireUnites', () => {
  it('lit les polygones, joint les chiffres et écarte ce qui est illisible', () => {
    const unites = lireUnites(geojson, chiffres, 'iris')
    expect(unites.map((u) => u.code)).toEqual(['000000001', '000000002'])
    expect(unites[0]).toMatchObject({
      nom: 'Iris fictif A',
      habitants: 2000,
      partProprietaires: 60,
    })
    expect(unites[1]?.partProprietaires).toBeNull()
    expect(unites[0]?.rect).toEqual({ minLon: 4, maxLon: 4.01, minLat: 45, maxLat: 45.01 })
  })
  it('donne une liste vide pour un fichier inattendu', () => {
    expect(lireUnites(null, null, 'iris')).toEqual([])
    expect(lireUnites({ features: 3 }, null, 'iris')).toEqual([])
  })
  it('lit sans chiffres : les chiffres manquent, pas les limites', () => {
    expect(lireUnites(geojson, null, 'iris')[0]?.habitants).toBeNull()
  })
})

describe('lireIndex et lireChiffres', () => {
  it('ne garde que les couches connues', () => {
    expect(
      lireIndex({ couches: ['communes', 'x', 'iris'], millesime: '2023', mention: 'M' }),
    ).toEqual({
      couches: ['communes', 'iris'],
      millesime: '2023',
      mention: 'M',
    })
    expect(lireIndex('non')).toBeNull()
    expect(lireChiffres(3)).toBeNull()
  })
})

describe('pointDansUnite', () => {
  const [a] = lireUnites(geojson, chiffres, 'iris')
  it('distingue dedans et dehors', () => {
    expect(pointDansUnite(4.005, 45.005, a!)).toBe(true)
    expect(pointDansUnite(4.015, 45.005, a!)).toBe(false)
  })
  it('respecte un trou', () => {
    const avecTrou = lireUnites(
      {
        features: [
          {
            properties: { code: 'T' },
            geometry: {
              type: 'Polygon',
              coordinates: [...carre(4, 45, 0.01), ...carre(4.004, 45.004, 0.002)],
            },
          },
        ],
      },
      null,
      'iris',
    )[0]!
    expect(pointDansUnite(4.005, 45.005, avecTrou)).toBe(false)
    expect(pointDansUnite(4.001, 45.001, avecTrou)).toBe(true)
  })
})

describe('compterBiensParUnite', () => {
  it('compte les biens placés, pas ceux au centre de la commune', () => {
    const unites = lireUnites(geojson, chiffres, 'iris')
    const comptes = compterBiensParUnite(unites, [
      { latitude: 45.005, longitude: 4.005 },
      { latitude: 45.002, longitude: 4.002 },
      { latitude: 45.005, longitude: 4.015 },
      { latitude: 45.005, longitude: 4.005, approximative: true },
      { latitude: 46, longitude: 5 },
    ])
    expect(comptes.get('000000001')).toBe(2)
    expect(comptes.get('000000002')).toBe(1)
  })
})

describe('libellés', () => {
  it("place le libellé à l'angle haut-gauche, sur un sommet de l'unité", () => {
    const [a] = lireUnites(geojson, null, 'iris')
    expect(angleHautGauche(a!)).toEqual([4, 45.01])
  })
  it('adapte le détail à la place disponible', () => {
    expect(niveauLibelle('Iris fictif A', 40, 30)).toBe('aucun')
    expect(niveauLibelle('Iris fictif A', 140, 40)).toBe('nom')
    expect(niveauLibelle('Iris fictif A', 260, 160)).toBe('complet')
    expect(niveauLibelle('Iris fictif A', 260, 40)).toBe('nom')
  })
  it('ne garde jamais deux libellés qui se recouvrent', () => {
    const a = { x: 0, y: 0, largeur: 100, hauteur: 20 }
    expect(rectanglesSeRecouvrent(a, { x: 50, y: 10, largeur: 100, hauteur: 20 })).toBe(true)
    expect(rectanglesSeRecouvrent(a, { x: 120, y: 0, largeur: 100, hauteur: 20 })).toBe(false)
    const gardes = libellesSansRecouvrement([
      { id: 'a', rect: a },
      { id: 'b', rect: { x: 50, y: 10, largeur: 100, hauteur: 20 } },
      { id: 'c', rect: { x: 120, y: 0, largeur: 100, hauteur: 20 } },
    ])
    expect([...gardes]).toEqual(['a', 'c'])
  })
})

describe('habitants estimés', () => {
  const unites = lireUnites(geojson, chiffres, 'iris')
  // Une zone fictive : la moitié ouest de l'IRIS A, rien d'autre.
  const moitie = traceVersContour([
    [44.999, 3.999],
    [45.011, 3.999],
    [45.011, 4.005],
    [44.999, 4.005],
  ])
  it('trouve la part de chaque IRIS touché', () => {
    const parts = irisDeLaZone(moitie, unites)
    expect(parts).toHaveLength(1)
    expect(parts[0]?.code).toBe('000000001')
    expect(parts[0]?.part).toBeGreaterThan(0.45)
    expect(parts[0]?.part).toBeLessThan(0.55)
    expect(habitantsEstimes(parts)).toBe(1000)
  })
  it('couvre deux IRIS entiers', () => {
    const grande = traceVersContour([
      [44.99, 3.99],
      [45.02, 3.99],
      [45.02, 4.03],
      [44.99, 4.03],
    ])
    const parts = irisDeLaZone(grande, unites)
    expect(parts.map((p) => p.part)).toEqual([1, 1])
    // L'IRIS B n'a pas son chiffre de population... il en a un (1 000) : 3 000 au total.
    expect(habitantsEstimes(parts)).toBe(3000)
  })
  it('ne touche aucun IRIS : pas de chiffre', () => {
    const loin = traceVersContour([
      [46, 5],
      [46.01, 5],
      [46.01, 5.01],
    ])
    expect(irisDeLaZone(loin, unites)).toEqual([])
    expect(habitantsEstimes([])).toBeNull()
  })
  it('ne donne pas un total faux quand un chiffre manque', () => {
    const parts: PartIris[] = [
      { code: 'A', nom: 'A', commune: null, habitants: 100, partProprietaires: null, part: 1 },
      { code: 'B', nom: 'B', commune: null, habitants: null, partProprietaires: null, part: 0.5 },
    ]
    expect(habitantsEstimes(parts)).toBeNull()
  })
  it('un contour illisible ne donne rien', () => {
    expect(irisDeLaZone({ type: 'Point' }, unites)).toEqual([])
  })
})

describe('arrondi et phrase', () => {
  it('arrondit à 10 près', () => {
    expect(arrondirALaDizaine(3284)).toBe(3280)
    expect(arrondirALaDizaine(3285)).toBe(3290)
  })
  it('écrit une estimation', () => {
    expect(phraseHabitants(3280)).toMatch(/^≈ 3\s280 habitants$/u)
    expect(phraseHabitants(1)).toBe('≈ 1 habitant')
  })
})
