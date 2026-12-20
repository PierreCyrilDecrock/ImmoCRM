import { describe, expect, it } from 'vitest'
import {
  ancienneteDe,
  CATEGORIES_CARTE,
  categorieBien,
  compterParCategorie,
  FILTRES_CARTE_VIDES,
  filtrerPoints,
  libelleGroupe,
  lireDonneesCarte,
  nombreCourt,
  nombreFiltres,
  partsGroupe,
  regrouper,
  zonesContenues,
  type PointCarte,
  type PointEcran,
  resumePlacement,
  toucherCategorie,
} from './carte'

describe('categorieBien : la couleur d’un bien', () => {
  it('suit le statut, sous offre comptant comme en mandat', () => {
    expect(categorieBien('en_veille', null)).toBe('veille')
    expect(categorieBien('en_estimation', '2026-12-01')).toBe('estimation')
    expect(categorieBien('en_mandat', null)).toBe('mandat')
    expect(categorieBien('sous_offre', null)).toBe('mandat')
    expect(categorieBien('vendu', null)).toBe('vendu')
    expect(categorieBien('retire', null)).toBe('retire')
  })

  it('distingue un bien repéré jamais contacté d’un bien déjà contacté', () => {
    expect(categorieBien('repere', null)).toBe('jamais')
    expect(categorieBien('repere', '2024-01-15')).toBe('contacte')
    // Un statut inconnu est traité comme repéré.
    expect(categorieBien('autre', null)).toBe('jamais')
  })

  it('montre en veille un bien repéré dont un propriétaire est en veille (recette V3)', () => {
    expect(categorieBien('repere', null, true)).toBe('veille')
    expect(categorieBien('repere', '2024-01-15', true)).toBe('veille')
    // Le statut garde la main : un bien en mandat ou vendu le reste.
    expect(categorieBien('en_mandat', null, true)).toBe('mandat')
    expect(categorieBien('vendu', '2026-12-01', true)).toBe('vendu')
  })

  it('a une légende complète, une couleur nommée par catégorie', () => {
    expect(CATEGORIES_CARTE.map((c) => c.valeur)).toEqual([
      'jamais',
      'contacte',
      'veille',
      'estimation',
      'mandat',
      'vendu',
      'retire',
    ])
    for (const categorie of CATEGORIES_CARTE) {
      expect(categorie.classe).toBe(`bg-carte-${categorie.valeur}`)
      expect(categorie.variable).toBe(`--carte-${categorie.valeur}`)
    }
  })
})

describe('lireDonneesCarte', () => {
  it('lit les lignes compactes de la base', () => {
    const donnees = lireDonneesCarte({
      points: [
        ['b1', 46.8, 1.7, 'repere', 'maison', 'z1', null],
        ['b2', 46.81, 1.71, 'repere', 'appartement', null, '2026-12-01'],
        ['b3', 46.82, 1.72, 'repere', 'terrain', 'z1', null, true],
        ['b4', 46.83, 1.73, 'repere', 'maison', null, null, false, true],
      ],
      a_placer: 3,
    })
    expect(donnees.aPlacer).toBe(3)
    // Le neuvième élément : position approximative (au centre de la commune, décision D11).
    expect(donnees.points.map((p) => p.approximative)).toEqual([false, false, false, true])
    expect(donnees.points.slice(0, 3)).toEqual<PointCarte[]>([
      {
        id: 'b1',
        latitude: 46.8,
        longitude: 1.7,
        statut: 'repere',
        type: 'maison',
        zoneId: 'z1',
        dernierEchange: null,
        proprietaireVeille: false,
        approximative: false,
        categorie: 'jamais',
      },
      {
        id: 'b2',
        latitude: 46.81,
        longitude: 1.71,
        statut: 'repere',
        type: 'appartement',
        zoneId: null,
        dernierEchange: '2026-12-01',
        proprietaireVeille: false,
        approximative: false,
        categorie: 'contacte',
      },
      {
        id: 'b3',
        latitude: 46.82,
        longitude: 1.72,
        statut: 'repere',
        type: 'terrain',
        zoneId: 'z1',
        dernierEchange: null,
        proprietaireVeille: true,
        approximative: false,
        categorie: 'veille',
      },
    ])
  })

  it('écarte une ligne illisible ; une réponse inattendue donne une carte vide', () => {
    const donnees = lireDonneesCarte({
      points: [['b1', 'x', 1, 'repere'], 'ligne', ['b2', 95, 1, 'vendu'], [null, 1, 1]],
      a_placer: 'deux',
    })
    expect(donnees).toEqual({ points: [], aPlacer: 0 })
    expect(lireDonneesCarte(null)).toEqual({ points: [], aPlacer: 0 })
    expect(lireDonneesCarte([1, 2])).toEqual({ points: [], aPlacer: 0 })
  })
})

function point(id: string, valeurs: Partial<PointCarte> = {}): PointCarte {
  return {
    id,
    latitude: 46.8,
    longitude: 1.7,
    statut: 'repere',
    type: 'maison',
    zoneId: null,
    dernierEchange: null,
    proprietaireVeille: false,
    approximative: false,
    categorie: 'jamais',
    ...valeurs,
  }
}

describe('ancienneteDe', () => {
  const aujourdhui = '2026-12-13'
  it('range le dernier échange : moins de 3 mois, 3 à 12 mois, plus d’un an, aucun', () => {
    expect(ancienneteDe(null, aujourdhui)).toBe('jamais')
    expect(ancienneteDe('2026-12-13', aujourdhui)).toBe('recent')
    expect(ancienneteDe('2026-09-14', aujourdhui)).toBe('recent') // 90 jours
    expect(ancienneteDe('2026-09-13', aujourdhui)).toBe('moyen') // 91 jours
    expect(ancienneteDe('2025-12-14', aujourdhui)).toBe('moyen') // 364 jours
    expect(ancienneteDe('2025-12-13', aujourdhui)).toBe('ancien') // 365 jours
  })
})

describe('zonesContenues', () => {
  const zones = [
    { id: 'secteur', parent_id: null },
    { id: 'quartier', parent_id: 'secteur' },
    { id: 'rue1', parent_id: 'quartier' },
    { id: 'rue2', parent_id: 'secteur' },
    { id: 'rue3', parent_id: null },
  ]
  it('un secteur contient ses quartiers et toutes leurs rues', () => {
    expect(zonesContenues(zones, 'secteur')).toEqual(
      new Set(['secteur', 'quartier', 'rue1', 'rue2']),
    )
    expect(zonesContenues(zones, 'quartier')).toEqual(new Set(['quartier', 'rue1']))
    expect(zonesContenues(zones, 'rue3')).toEqual(new Set(['rue3']))
  })
  it('ne boucle pas sur un arbre abîmé', () => {
    const boucle = [
      { id: 'a', parent_id: 'b' },
      { id: 'b', parent_id: 'a' },
    ]
    expect(zonesContenues(boucle, 'a')).toEqual(new Set(['a', 'b']))
  })
})

describe('filtrerPoints', () => {
  const aujourdhui = '2026-12-13'
  const points = [
    point('jamais-maison', { zoneId: 'rue1' }),
    point('contacte-appart', {
      type: 'appartement',
      categorie: 'contacte',
      dernierEchange: '2026-11-01',
      zoneId: 'rue2',
    }),
    point('mandat-maison', {
      categorie: 'mandat',
      statut: 'en_mandat',
      dernierEchange: '2024-03-01',
    }),
    point('veille-terrain', {
      type: 'terrain',
      categorie: 'veille',
      dernierEchange: '2026-05-01',
      zoneId: 'rue1',
    }),
  ]
  const ids = (liste: PointCarte[]) => liste.map((p) => p.id)
  const options = { aujourdhui, zonesRetenues: null }

  it('sans filtre, montre tout', () => {
    expect(filtrerPoints(points, FILTRES_CARTE_VIDES, options)).toHaveLength(4)
    expect(nombreFiltres(FILTRES_CARTE_VIDES)).toBe(0)
  })

  it('filtre par situation, par type, par zone et par ancienneté du dernier échange', () => {
    expect(
      ids(
        filtrerPoints(
          points,
          { ...FILTRES_CARTE_VIDES, categories: ['jamais', 'veille'] },
          options,
        ),
      ),
    ).toEqual(['jamais-maison', 'veille-terrain'])
    expect(
      ids(filtrerPoints(points, { ...FILTRES_CARTE_VIDES, types: ['maison'] }, options)),
    ).toEqual(['jamais-maison', 'mandat-maison'])
    expect(
      ids(
        filtrerPoints(
          points,
          { ...FILTRES_CARTE_VIDES, zoneId: 'rue1' },
          { aujourdhui, zonesRetenues: new Set(['rue1']) },
        ),
      ),
    ).toEqual(['jamais-maison', 'veille-terrain'])
    expect(
      ids(filtrerPoints(points, { ...FILTRES_CARTE_VIDES, anciennete: 'recent' }, options)),
    ).toEqual(['contacte-appart'])
    expect(
      ids(filtrerPoints(points, { ...FILTRES_CARTE_VIDES, anciennete: 'moyen' }, options)),
    ).toEqual(['veille-terrain'])
    expect(
      ids(filtrerPoints(points, { ...FILTRES_CARTE_VIDES, anciennete: 'ancien' }, options)),
    ).toEqual(['mandat-maison'])
    expect(
      ids(filtrerPoints(points, { ...FILTRES_CARTE_VIDES, anciennete: 'jamais' }, options)),
    ).toEqual(['jamais-maison'])
  })

  it('combine les filtres', () => {
    const filtres = {
      categories: ['veille' as const],
      types: ['terrain'],
      zoneId: 'rue1',
      anciennete: 'moyen' as const,
    }
    expect(nombreFiltres(filtres)).toBe(4)
    expect(
      ids(filtrerPoints(points, filtres, { aujourdhui, zonesRetenues: new Set(['rue1']) })),
    ).toEqual(['veille-terrain'])
  })

  it('compte les biens par catégorie pour la légende', () => {
    expect(compterParCategorie(points)).toEqual({
      jamais: 1,
      contacte: 1,
      veille: 1,
      estimation: 0,
      mandat: 1,
      vendu: 0,
      retire: 0,
    })
  })
})

describe('regrouper : les points proches à l’écran', () => {
  const p = (x: number, y: number, indice: number): PointEcran => ({ x, y, indice })

  it('rassemble les points à moins du rayon, au centre de leurs positions', () => {
    const groupes = regrouper([p(0, 0, 0), p(10, 0, 1), p(0, 10, 2), p(200, 200, 3)], 40)
    expect(groupes).toHaveLength(2)
    expect(groupes[0]).toEqual({ x: 10 / 3, y: 10 / 3, indices: [0, 1, 2] })
    expect(groupes[1]).toEqual({ x: 200, y: 200, indices: [3] })
  })

  it('regarde aussi les cases voisines (un point de part et d’autre d’une limite)', () => {
    const groupes = regrouper([p(39, 5, 0), p(41, 5, 1)], 40)
    expect(groupes).toHaveLength(1)
  })

  it('laisse seuls des points éloignés et ne perd aucun point', () => {
    const points = Array.from({ length: 100 }, (_, i) =>
      p((i % 10) * 100, Math.floor(i / 10) * 100, i),
    )
    const groupes = regrouper(points, 40)
    expect(groupes).toHaveLength(100)
    expect(groupes.flatMap((g) => g.indices).sort((a, b) => a - b)).toEqual(
      points.map((x) => x.indice),
    )
  })

  it('reste rapide avec plusieurs milliers de points', () => {
    const points = Array.from({ length: 5000 }, (_, i) =>
      p((Math.sin(i) * 0.5 + 0.5) * 2000, (Math.cos(i * 1.7) * 0.5 + 0.5) * 2000, i),
    )
    const debut = performance.now()
    const groupes = regrouper(points, 48)
    const duree = performance.now() - debut
    expect(groupes.reduce((somme, g) => somme + g.indices.length, 0)).toBe(5000)
    expect(duree).toBeLessThan(200)
  })
})

describe('bulles de regroupement', () => {
  it('partagent l’anneau selon les catégories, dans l’ordre de la légende', () => {
    const parts = partsGroupe({
      jamais: 2,
      contacte: 0,
      veille: 1,
      estimation: 0,
      mandat: 1,
      vendu: 0,
      retire: 0,
    })
    expect(parts).toEqual([
      { variable: '--carte-jamais', debut: 0, fin: 0.5 },
      { variable: '--carte-veille', debut: 0.5, fin: 0.75 },
      { variable: '--carte-mandat', debut: 0.75, fin: 1 },
    ])
    expect(
      partsGroupe({
        jamais: 0,
        contacte: 0,
        veille: 0,
        estimation: 0,
        mandat: 0,
        vendu: 0,
        retire: 0,
      }),
    ).toEqual([])
  })

  it('écrivent le nombre court et un libellé lisible', () => {
    expect(nombreCourt(12)).toBe('12')
    expect(nombreCourt(999)).toBe('999')
    expect(nombreCourt(1234)).toBe('1,2 k')
    expect(nombreCourt(5000)).toBe('5 k')
    expect(libelleGroupe(1)).toBe('1 bien — toucher pour approcher')
    expect(libelleGroupe(1234)).toContain('234 biens')
  })
})

describe('toucherCategorie et resumePlacement (étape H.14)', () => {
  it('isole une situation, puis ajoute ou retire', () => {
    expect(toucherCategorie([], 'jamais')).toEqual(['jamais'])
    expect(toucherCategorie(['jamais'], 'mandat')).toEqual(['jamais', 'mandat'])
    expect(toucherCategorie(['mandat', 'jamais'], 'mandat')).toEqual(['jamais'])
    // Retirer la dernière remontre tout.
    expect(toucherCategorie(['jamais'], 'jamais')).toEqual([])
  })
  it('résume les biens placés', () => {
    expect(resumePlacement(64, 3)).toBe('64 biens placés · 3 sans position')
    expect(resumePlacement(1, 0)).toBe('1 bien placé')
    expect(resumePlacement(0, 2)).toBe('Aucun bien placé · 2 sans position')
  })
})
