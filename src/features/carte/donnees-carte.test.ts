import { describe, expect, it } from 'vitest'
import { validerTrace } from '../zones/contour'
import {
  classeDe,
  contourDepuisElement,
  COUCHES_DONNEES,
  ecrireIndicateur,
  elementsDepuisUnites,
  etendue,
  INDICATEURS,
  tuilesDe,
  NOMBRE_CLASSES,
  seuilsDeClasses,
  SOMMETS_VISES,
  surfaceKm2,
  zonesTouchees,
} from './donnees-carte'
import { lireUnites, type Polygone } from './decoupages'

/** Un carré fictif de côté `c` degrés, dont le coin sud-ouest est `[x, y]` (lon, lat). */
function carre(x: number, y: number, c: number): Polygone {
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

function geojson(
  entrees: { code: string; nom: string; geometrie: unknown; commune?: string }[],
): unknown {
  return {
    type: 'FeatureCollection',
    features: entrees.map((e) => ({
      type: 'Feature',
      properties: { code: e.code, nom: e.nom, commune: e.commune },
      geometry: e.geometrie,
    })),
  }
}

describe('surfaceKm2', () => {
  it('mesure un carré de 0,01 degré à l’équateur : environ 1,24 km²', () => {
    const polygone = carre(0, 0, 0.01)
    const km2 = surfaceKm2([polygone], { minLon: 0, maxLon: 0.01, minLat: 0, maxLat: 0.01 })
    expect(km2).toBeGreaterThan(1.2)
    expect(km2).toBeLessThan(1.3)
  })

  it('retire les trous', () => {
    const plein = carre(0, 0, 0.01)
    const troue: Polygone = [plein[0] as never, ...carre(0.0025, 0.0025, 0.005)]
    const rect = { minLon: 0, maxLon: 0.01, minLat: 0, maxLat: 0.01 }
    expect(surfaceKm2([troue], rect)).toBeLessThan(surfaceKm2([plein], rect))
  })
})

describe('seuilsDeClasses et classeDe', () => {
  const valeurs = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
  it('donne quatre seuils croissants', () => {
    const seuils = seuilsDeClasses(valeurs)
    expect(seuils).toHaveLength(NOMBRE_CLASSES - 1)
    expect([...seuils].sort((a, b) => a - b)).toEqual(seuils)
  })
  it('range chaque valeur dans une classe de 0 à 4', () => {
    const seuils = seuilsDeClasses(valeurs)
    expect(classeDe(10, seuils)).toBe(0)
    expect(classeDe(100, seuils)).toBe(NOMBRE_CLASSES - 1)
  })
  it('ignore les valeurs inconnues', () => {
    expect(seuilsDeClasses([null, undefined])).toEqual([])
    expect(classeDe(null, [1, 2, 3, 4])).toBeNull()
    expect(classeDe(5, [])).toBeNull()
  })
})

describe('elementsDepuisUnites', () => {
  const unites = lireUnites(
    geojson([
      {
        code: 'A',
        nom: 'Fauxville',
        geometrie: { type: 'Polygon', coordinates: carre(4.8, 45.7, 0.02) },
      },
    ]),
    { millesime: '2023', communes: { A: [10000, 41] }, iris: {} },
    'communes',
  )
  it('calcule la densité et reprend les biens', () => {
    const [element] = elementsDepuisUnites(unites, new Map([['A', 7]]), 'communes')
    expect(element?.valeurs.habitants).toBe(10000)
    expect(element?.valeurs.proprietaires).toBe(41)
    expect(element?.valeurs.biens).toBe(7)
    expect(element?.valeurs.densite).toBeGreaterThan(0)
    expect(element?.sousTitre).toContain('A')
  })
  it('laisse la densité inconnue sans habitants', () => {
    const sansChiffres = lireUnites(
      geojson([
        {
          code: 'B',
          nom: 'Sans chiffres',
          geometrie: { type: 'Polygon', coordinates: carre(4.8, 45.7, 0.02) },
        },
      ]),
      null,
      'communes',
    )
    const [element] = elementsDepuisUnites(sansChiffres, new Map(), 'communes')
    expect(element?.valeurs.densite).toBeNull()
    expect(etendue([element!], 'habitants')).toBeNull()
  })
})

describe('contourDepuisElement', () => {
  it('reprend un carré tel quel, sans avertissement', () => {
    const unites = lireUnites(
      geojson([
        {
          code: 'A',
          nom: 'Carré',
          geometrie: { type: 'Polygon', coordinates: carre(4.8, 45.7, 0.02) },
        },
      ]),
      null,
      'communes',
    )
    const [element] = elementsDepuisUnites(unites, new Map(), 'communes')
    const contour = contourDepuisElement(element!)
    expect(contour?.sommets).toHaveLength(4)
    expect(contour?.avertissement).toBeNull()
    expect(validerTrace(contour!.sommets).ok).toBe(true)
  })

  it('simplifie un cercle de 2 000 sommets sous la limite, sans croisement', () => {
    const anneau: [number, number][] = []
    for (let i = 0; i < 2000; i += 1) {
      const angle = (i / 2000) * 2 * Math.PI
      anneau.push([4.8 + 0.02 * Math.cos(angle), 45.7 + 0.02 * Math.sin(angle)])
    }
    anneau.push(anneau[0] as [number, number])
    const unites = lireUnites(
      geojson([{ code: 'R', nom: 'Rond', geometrie: { type: 'Polygon', coordinates: [anneau] } }]),
      null,
      'communes',
    )
    const [element] = elementsDepuisUnites(unites, new Map(), 'communes')
    const contour = contourDepuisElement(element!)
    expect(contour).not.toBeNull()
    expect(contour!.sommets.length).toBeLessThanOrEqual(SOMMETS_VISES)
    expect(contour!.simplifie).toBe(true)
    expect(contour!.avertissement).toContain('simplifié')
    expect(validerTrace(contour!.sommets).ok).toBe(true)
  })

  it('ne garde que le plus grand morceau et le dit', () => {
    const unites = lireUnites(
      geojson([
        {
          code: 'M',
          nom: 'Îles',
          geometrie: {
            type: 'MultiPolygon',
            coordinates: [carre(4.8, 45.7, 0.001), carre(4.9, 45.8, 0.02)],
          },
        },
      ]),
      null,
      'communes',
    )
    const [element] = elementsDepuisUnites(unites, new Map(), 'communes')
    const contour = contourDepuisElement(element!)
    expect(contour?.avertissement).toContain('plus grand morceau')
    // C'est bien le grand carré (longitude 4,9) qui est repris.
    expect(contour?.sommets.every((s) => s[1] >= 4.9)).toBe(true)
  })
})

describe('zonesTouchees', () => {
  const unites = lireUnites(
    geojson([
      {
        code: 'A',
        nom: 'Carré',
        geometrie: { type: 'Polygon', coordinates: carre(4.8, 45.7, 0.02) },
      },
    ]),
    null,
    'communes',
  )
  const [element] = elementsDepuisUnites(unites, new Map(), 'communes')
  const contourDe = (lon: number, lat: number, c: number) => ({
    type: 'Polygon',
    coordinates: [carre(lon, lat, c)[0]],
  })
  it('reconnaît une zone dedans, une zone qui contient l’élément, et écarte une zone lointaine', () => {
    const zones = [
      { id: 'dedans', contour: contourDe(4.805, 45.705, 0.005) },
      { id: 'englobante', contour: contourDe(4.7, 45.6, 0.3) },
      { id: 'loin', contour: contourDe(5.5, 46.5, 0.01) },
    ]
    const ids = zonesTouchees(element!, zones).map((z) => z.id)
    expect(ids).toContain('dedans')
    expect(ids).toContain('englobante')
    expect(ids).not.toContain('loin')
  })
})

describe('catalogue des couches', () => {
  it('propose les communes, les IRIS et les parcelles', () => {
    const parcelles = COUCHES_DONNEES.find((c) => c.id === 'parcelles')
    expect(parcelles?.etat).toBe('disponible')
    expect(parcelles?.parcelles).toBe(true)
    expect(COUCHES_DONNEES.filter((c) => c.etat === 'disponible').map((c) => c.id)).toEqual([
      'communes',
      'iris',
      'parcelles',
    ])
  })
  it('écrit un indicateur avec son unité', () => {
    expect(ecrireIndicateur(41, INDICATEURS.proprietaires)).toBe('41 %')
    expect(ecrireIndicateur(null, INDICATEURS.habitants)).toBe('non connu')
  })
})

describe('tuilesDe', () => {
  it('met le socle d’abord, puis les indicateurs des jeux, sans la part de propriétaires', () => {
    const element = {
      valeurs: { prixMaison: 1, proprietaires: 2, biens: 3, habitants: 4, densite: 5 },
    } as unknown as Parameters<typeof tuilesDe>[0]
    expect(tuilesDe(element)).toEqual(['habitants', 'densite', 'biens', 'prixMaison'])
  })
})
