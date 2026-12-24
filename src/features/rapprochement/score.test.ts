import { describe, expect, it } from 'vitest'
import {
  decouperIndispensables,
  libelleCritere,
  lireCriteres,
  noter,
  rapprocher,
  type BienRapproche,
  type RechercheRapprochee,
} from './score'

/** Un appartement ancien à Oullins, 250 000 €, 65 m², 3 pièces (données fictives). */
function bien(valeurs: Partial<BienRapproche> = {}): BienRapproche {
  return {
    type: 'appartement',
    categorie: 'ancien',
    prix: 250000,
    surface: 65,
    surface_terrain: null,
    pieces: 3,
    adresse: '1 rue Fictive',
    code_postal: '69600',
    ville: 'Oullins',
    description: 'Bel appartement avec balcon et cave.',
    ...valeurs,
  }
}

function recherche(valeurs: Partial<RechercheRapprochee> = {}): RechercheRapprochee {
  return {
    types_biens: ['appartement'],
    categories_biens: [],
    secteurs: ['Oullins'],
    budget_min: null,
    budget_max: 260000,
    surface_min: null,
    pieces_min: null,
    criteres_indispensables: '',
    ...valeurs,
  }
}

const etat = (resultat: ReturnType<typeof rapprocher>, cle: string) =>
  resultat.criteres.find((c) => c.cle === cle)?.etat

describe('rapprocher : le scénario de l’étape (appartement à 250 000 €)', () => {
  it('retient l’acquéreur dont le type, le secteur et le budget correspondent, à 100', () => {
    const r = rapprocher(bien(), recherche())
    expect(r).toMatchObject({ retenu: true, score: 100 })
  })

  it('écarte une recherche de maison, un autre secteur, un budget trop court', () => {
    expect(rapprocher(bien(), recherche({ types_biens: ['maison'] })).retenu).toBe(false)
    expect(rapprocher(bien(), recherche({ secteurs: ['Lyon 7e'] })).retenu).toBe(false)
    expect(rapprocher(bien(), recherche({ budget_max: 230000 })).retenu).toBe(false)
  })

  it('baisser le prix fait entrer un acquéreur au budget plus court', () => {
    const court = recherche({ budget_max: 230000 })
    expect(rapprocher(bien({ prix: 250000 }), court).retenu).toBe(false)
    expect(rapprocher(bien({ prix: 235000 }), court).retenu).toBe(true)
    expect(rapprocher(bien({ prix: 230000 }), court).score).toBe(100)
  })
})

describe('rapprocher : budget et marge', () => {
  it('au-dessus du budget, dans la marge : proche (moitié des points)', () => {
    const r = rapprocher(bien(), recherche({ budget_max: 240000 }))
    expect(etat(r, 'budget')).toBe('proche')
    // Type 20 + secteur 20 + budget 15 sur 70.
    expect(r).toMatchObject({ retenu: true, score: 79 })
  })

  it('la marge se règle : à 0 %, un euro de trop écarte le bien', () => {
    expect(rapprocher(bien(), recherche({ budget_max: 249999 }), 0).retenu).toBe(false)
    expect(rapprocher(bien(), recherche({ budget_max: 240000 }), 10).retenu).toBe(true)
    expect(rapprocher(bien(), recherche({ budget_max: 240000 }), 4).retenu).toBe(false)
  })

  it('la limite de la marge est incluse', () => {
    expect(rapprocher(bien({ prix: 252000 }), recherche({ budget_max: 240000 }), 5).retenu).toBe(
      true,
    )
  })

  it('sous le budget minimum : proche, jamais écarté', () => {
    const r = rapprocher(bien(), recherche({ budget_min: 280000, budget_max: 350000 }))
    expect(etat(r, 'budget')).toBe('proche')
    expect(r.retenu).toBe(true)
  })

  it('un bien sans prix : budget inconnu', () => {
    expect(etat(rapprocher(bien({ prix: null }), recherche()), 'budget')).toBe('inconnu')
  })
})

describe('rapprocher : type et type secondaire', () => {
  it('sans type recherché : indifférent, hors du score', () => {
    const r = rapprocher(bien(), recherche({ types_biens: [] }))
    expect(etat(r, 'type')).toBe('indifferent')
    expect(r.score).toBe(100)
  })

  it('le type secondaire est vérifié, sauf pour un terrain', () => {
    expect(rapprocher(bien(), recherche({ categories_biens: ['neuf'] })).retenu).toBe(false)
    expect(
      etat(rapprocher(bien(), recherche({ categories_biens: ['ancien', 'neuf'] })), 'type'),
    ).toBe('rempli')
    expect(
      etat(
        rapprocher(bien({ categorie: null }), recherche({ categories_biens: ['neuf'] })),
        'type',
      ),
    ).toBe('inconnu')
    const terrain = bien({ type: 'terrain', categorie: null, surface_terrain: 500, pieces: null })
    expect(
      etat(
        rapprocher(terrain, recherche({ types_biens: ['terrain'], categories_biens: ['neuf'] })),
        'type',
      ),
    ).toBe('rempli')
  })
})

describe('rapprocher : secteur', () => {
  it('sans accent ni majuscule, par code postal ou par rue', () => {
    expect(etat(rapprocher(bien(), recherche({ secteurs: ['OULLINS'] })), 'secteur')).toBe('rempli')
    expect(etat(rapprocher(bien(), recherche({ secteurs: ['69600'] })), 'secteur')).toBe('rempli')
    expect(etat(rapprocher(bien(), recherche({ secteurs: ['rue fictive'] })), 'secteur')).toBe(
      'rempli',
    )
    const accent = bien({ ville: 'Pierre-Bénite', code_postal: '69310' })
    expect(etat(rapprocher(accent, recherche({ secteurs: ['pierre benite'] })), 'secteur')).toBe(
      'rempli',
    )
  })

  it('au début d’un mot seulement', () => {
    expect(etat(rapprocher(bien(), recherche({ secteurs: ['llins'] })), 'secteur')).toBe(
      'non_rempli',
    )
  })

  it('ne reconnaît pas une commune dans un nom de rue', () => {
    for (const adresse of ['12 route de Lyon', '3 rue de Lyon', '8 ancienne route d’Heyrieux']) {
      const ailleurs = bien({ ville: 'Villeurbanne', code_postal: '69100', adresse })
      const secteurs = [adresse.includes('Lyon') ? 'Lyon' : 'Heyrieux']
      expect(etat(rapprocher(ailleurs, recherche({ secteurs })), 'secteur')).toBe('non_rempli')
    }
  })

  it('reconnaît toujours une rue ou un quartier cités dans l’adresse', () => {
    const rue = bien({ ville: 'Villeurbanne', adresse: '12 route de Lyon' })
    expect(etat(rapprocher(rue, recherche({ secteurs: ['route de Lyon'] })), 'secteur')).toBe(
      'rempli',
    )
    const quartier = bien({ ville: 'Lyon', adresse: '5 boulevard de la Croix-Rousse' })
    expect(etat(rapprocher(quartier, recherche({ secteurs: ['Croix-Rousse'] })), 'secteur')).toBe(
      'rempli',
    )
  })

  it('la commune du bien citée dans le secteur : proche', () => {
    const r = rapprocher(bien(), recherche({ secteurs: ['Oullins centre'] }))
    expect(etat(r, 'secteur')).toBe('proche')
    expect(r.retenu).toBe(true)
  })

  it('un secteur parmi plusieurs suffit', () => {
    expect(rapprocher(bien(), recherche({ secteurs: ['Lyon 7e', 'Oullins'] })).retenu).toBe(true)
  })
})

describe('rapprocher : surface et pièces', () => {
  it('10 % de surface en moins reste proche, au-delà le bien est écarté', () => {
    expect(etat(rapprocher(bien(), recherche({ surface_min: 70 })), 'surface')).toBe('proche')
    expect(rapprocher(bien(), recherche({ surface_min: 73 })).retenu).toBe(false)
  })

  it('un terrain se compare par sa surface de terrain et ignore les pièces', () => {
    const terrain = bien({ type: 'terrain', categorie: null, surface: null, surface_terrain: 600 })
    const r = rapprocher(
      terrain,
      recherche({ types_biens: ['terrain'], surface_min: 500, pieces_min: 4 }),
    )
    expect(etat(r, 'surface')).toBe('rempli')
    expect(etat(r, 'pieces')).toBe('indifferent')
  })

  it('une pièce de moins reste proche, deux écartent le bien', () => {
    expect(etat(rapprocher(bien(), recherche({ pieces_min: 4 })), 'pieces')).toBe('proche')
    expect(rapprocher(bien(), recherche({ pieces_min: 5 })).retenu).toBe(false)
  })

  it('une information absente du bien : inconnue, pour moitié', () => {
    const r = rapprocher(bien({ surface: null }), recherche({ surface_min: 60 }))
    expect(etat(r, 'surface')).toBe('inconnu')
    // 20 + 20 + 30 + 5 sur 80.
    expect(r.score).toBe(94)
  })
})

describe('rapprocher : critères indispensables', () => {
  it('chaque critère est cherché dans la description, sans jamais écarter le bien', () => {
    const r = rapprocher(bien(), recherche({ criteres_indispensables: 'Balcon, parking' }))
    const indispensables = r.criteres.filter((c) => c.cle === 'indispensable')
    expect(indispensables.map((c) => [c.texte, c.etat])).toEqual([
      ['Balcon', 'rempli'],
      ['parking', 'inconnu'],
    ])
    expect(r.retenu).toBe(true)
    // 20 + 20 + 30 + 5 + 2,5 sur 80.
    expect(r.score).toBe(97)
  })

  it('découpage : virgule, point-virgule, +, /, retour à la ligne ; 10 au plus', () => {
    expect(decouperIndispensables('balcon; cave\nparking + ascenseur / jardin, x')).toEqual([
      'balcon',
      'cave',
      'parking',
      'ascenseur',
      'jardin',
    ])
    expect(
      decouperIndispensables(Array.from({ length: 12 }, (_, i) => `c${i}`).join(',')),
    ).toHaveLength(10)
  })
})

describe('noter', () => {
  it('sans critère renseigné, le score vaut 100', () => {
    expect(noter([{ cle: 'type', etat: 'indifferent', poids: 20 }])).toEqual({
      score: 100,
      retenu: true,
    })
  })

  it('un seul critère non rempli suffit à écarter', () => {
    expect(
      noter([
        { cle: 'type', etat: 'rempli', poids: 20 },
        { cle: 'pieces', etat: 'non_rempli', poids: 10 },
      ]),
    ).toEqual({ score: 67, retenu: false })
  })
})

describe('lireCriteres', () => {
  it('garde ce qui est lisible', () => {
    expect(
      lireCriteres([
        { cle: 'budget', etat: 'proche', poids: 30 },
        { cle: 'indispensable', etat: 'inconnu', poids: '5', texte: 'Cave' },
        { cle: 'autre', etat: 'rempli', poids: 1 },
        null,
      ]),
    ).toEqual([
      { cle: 'budget', etat: 'proche', poids: 30 },
      { cle: 'indispensable', etat: 'inconnu', poids: 5, texte: 'Cave' },
    ])
    expect(lireCriteres('rien')).toEqual([])
  })
})

describe('libelleCritere', () => {
  const contexte = { bien: bien(), recherche: recherche({ budget_max: 240000, pieces_min: 4 }) }
  it('dit l’écart en peu de mots', () => {
    expect(libelleCritere({ cle: 'budget', etat: 'proche', poids: 30 }, contexte)).toBe(
      'Budget : 5 % au-dessus',
    )
    expect(libelleCritere({ cle: 'pieces', etat: 'proche', poids: 10 }, contexte)).toBe(
      'Pièces : une de moins (4 voulues)',
    )
    expect(
      libelleCritere(
        { cle: 'indispensable', etat: 'inconnu', poids: 5, texte: 'Parking' },
        contexte,
      ),
    ).toBe('Parking : à vérifier')
    expect(libelleCritere({ cle: 'type', etat: 'indifferent', poids: 20 }, contexte)).toBeNull()
  })
})
