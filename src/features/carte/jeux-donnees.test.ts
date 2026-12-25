import { describe, expect, it } from 'vitest'
import type { UniteDecoupage } from './decoupages'
import { elementsDepuisUnites } from './donnees-carte'
import {
  activiteParUnite,
  ajouterActivite,
  ajouterJeu,
  jeuxSurEchelle,
  lireIndexParcelles,
  lireJeu,
  lireParcelles,
  trouverJeu,
  type IdJeu,
} from './jeux-donnees'

function unite(code: string, minLon: number): UniteDecoupage {
  const anneau = [
    [minLon, 0],
    [minLon + 1, 0],
    [minLon + 1, 1],
    [minLon, 1],
    [minLon, 0],
  ] as const
  return {
    code,
    nom: `Unité ${code}`,
    commune: null,
    polygones: [[anneau]],
    rect: { minLon, maxLon: minLon + 1, minLat: 0, maxLat: 1 },
    habitants: 100,
    partProprietaires: 50,
  }
}

const unites = [unite('A', 0), unite('B', 1)]
const base = elementsDepuisUnites(unites, new Map(), 'communes')

describe('jeux de données', () => {
  it('ne propose que les jeux actifs de l’échelle', () => {
    const actifs = new Set<IdJeu>(['dpe', 'dvf'])
    expect(jeuxSurEchelle(actifs, 'communes').map((j) => j.id)).toEqual(['dvf', 'dpe'])
    expect(jeuxSurEchelle(actifs, 'iris').map((j) => j.id)).toEqual(['dvf'])
  })

  it('ajoute les chiffres d’un fichier, null quand ils manquent', () => {
    const jeu = trouverJeu('dvf')!
    const fichier = lireJeu({
      id: 'dvf',
      millesime: '2023-2025',
      indicateurs: ['prixAppartement', 'prixMaison', 'ventes'],
      communes: { A: [3000, null, 12] },
      iris: {},
    })!
    const [a, b] = ajouterJeu(base, jeu, fichier, 'communes')
    expect(a?.valeurs.prixAppartement).toBe(3000)
    expect(a?.valeurs.prixMaison).toBeNull()
    expect(a?.valeurs.ventes).toBe(12)
    expect(b?.valeurs.prixAppartement).toBeNull()
    // Le socle est conservé et l'original n'est pas modifié.
    expect(a?.valeurs.habitants).toBe(100)
    expect(base[0]?.valeurs.prixAppartement).toBeUndefined()
  })

  it('lit un fichier abîmé sans planter', () => {
    expect(lireJeu(null)).toBeNull()
    expect(lireJeu({ indicateurs: 3 })).toBeNull()
    expect(lireJeu({ indicateurs: ['x'], communes: { A: ['n', 2] } })?.communes.A).toEqual([
      null,
      2,
    ])
  })
})

describe('activité', () => {
  const point = (lon: number, categorie: string, approximative = false) =>
    ({ longitude: lon, latitude: 0.5, approximative, categorie }) as never
  it('compte mandats, vendus, jamais contactés et la couverture', () => {
    const activite = activiteParUnite(unites, [
      point(0.2, 'mandat'),
      point(0.3, 'jamais'),
      point(0.4, 'contacte'),
      point(0.5, 'vendu'),
      point(0.6, 'mandat', true),
      point(1.5, 'jamais'),
    ])
    expect(activite.get('A')).toEqual({ mandats: 1, vendus: 1, jamaisContactes: 1, couverture: 75 })
    expect(activite.get('B')).toEqual({ mandats: 0, vendus: 0, jamaisContactes: 1, couverture: 0 })
  })
  it('laisse la couverture inconnue sans aucun bien', () => {
    const [a] = ajouterActivite(base, activiteParUnite(unites, []))
    expect(a?.valeurs.couverture).toBeNull()
    expect(a?.valeurs.mandats).toBe(0)
  })
})

describe('parcelles', () => {
  const carre = [
    [
      [4, 45],
      [4.001, 45],
      [4.001, 45.001],
      [4, 45.001],
      [4, 45],
    ],
  ]
  it('donne un nom différent à deux parcelles de même référence', () => {
    const contour = (lon: number, lat: number) => ({
      type: 'Polygon',
      coordinates: [
        [
          [lon, lat],
          [lon + 0.001, lat],
          [lon + 0.001, lat + 0.001],
          [lon, lat],
        ],
      ],
    })
    const entite = (ref: string, lon: number, lat: number) => ({
      properties: { ref },
      geometry: contour(lon, lat),
    })
    const noms = lireParcelles(
      {
        features: [
          entite('AB 1', 4.8, 45.72),
          entite('AB 1', 4.801, 45.7),
          entite('AB 2', 4.78, 45.71),
          entite('AB 2', 4.82, 45.711),
          entite('AB 3', 4.8, 45.71),
          ...[0, 1, 2].map((i) => entite('AB 4', 4.8 + i / 100, 45.71)),
        ],
      },
      '69149',
    ).map((e) => e.nom)
    expect(noms).toEqual([
      'Parcelle AB 1 (au nord)',
      'Parcelle AB 1 (au sud)',
      'Parcelle AB 2 (à l’ouest)',
      'Parcelle AB 2 (à l’est)',
      'Parcelle AB 3',
      'Parcelle AB 4 (1 sur 3)',
      'Parcelle AB 4 (2 sur 3)',
      'Parcelle AB 4 (3 sur 3)',
    ])
  })

  it('lit les parcelles et distingue deux références identiques', () => {
    const elements = lireParcelles(
      {
        features: [
          {
            properties: { ref: 'AB 1', surface: 250 },
            geometry: { type: 'Polygon', coordinates: carre },
          },
          {
            properties: { ref: 'AB 1', surface: null },
            geometry: { type: 'Polygon', coordinates: carre },
          },
          { properties: { ref: 'AB 2' }, geometry: { type: 'Point', coordinates: [4, 45] } },
        ],
      },
      '69149',
    )
    expect(elements.map((e) => e.id)).toEqual(['69149-AB 1', '69149-AB 1-2'])
    expect(elements[0]?.valeurs.surface).toBe(250)
    expect(elements[1]?.valeurs.surface).toBeNull()
    expect(elements[0]?.surfaceKm2).toBeGreaterThan(0)
  })
  it('lit l’index des communes', () => {
    expect(
      lireIndexParcelles({ communes: [{ code: '69149', nom: 'Oullins' }, { code: 3 }] }),
    ).toEqual([{ code: '69149', nom: 'Oullins' }])
    expect(lireIndexParcelles(null)).toEqual([])
  })
})
