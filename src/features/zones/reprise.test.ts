import { describe, expect, it } from 'vitest'
import { contenuDuContour, validerContour, type Sommet } from './contour'
import {
  attendSonSecteur,
  ecrireRuesEcartees,
  lireRuesEcartees,
  phraseRefus,
  separerEcartees,
  type ElementReprise,
  dessinerVignette,
  phraseATracer,
  BIENS_PLACES_MIN,
  elargir,
  enveloppeConvexe,
  phraseAvant,
  phraseResteAConvertir,
  planDeReprise,
  propositionPourBiens,
  type BienPlace,
  type CampagneARattacher,
  type PlanDeReprise,
  type ZoneAReprendre,
} from './reprise'

// Des positions fictives autour de (45,00 ; 4,00) : 0,001° de latitude ≈ 111 m.
const A: Sommet = [45.0, 4.0]
const B: Sommet = [45.0, 4.002]
const C: Sommet = [45.002, 4.002]
const D: Sommet = [45.002, 4.0]
const MILIEU: Sommet = [45.001, 4.001]

/** Distance en mètres entre deux positions proches. */
function metres(a: Sommet, b: Sommet): number {
  const cos = Math.cos((a[0] * Math.PI) / 180)
  return Math.hypot((a[0] - b[0]) * 111_320, (a[1] - b[1]) * 111_320 * cos)
}

describe('enveloppeConvexe', () => {
  it("rend le contour d'un carré et laisse de côté le point du milieu", () => {
    const enveloppe = enveloppeConvexe([A, MILIEU, B, C, D])
    expect(enveloppe).toHaveLength(4)
    expect(enveloppe).toEqual(expect.arrayContaining([A, B, C, D]))
    expect(enveloppe).not.toContainEqual(MILIEU)
  })

  it('ne garde pas un point posé sur un côté', () => {
    const surLeCote: Sommet = [45.0, 4.001]
    expect(enveloppeConvexe([A, surLeCote, B, C, D])).toHaveLength(4)
  })

  it('ne compte pas deux fois des biens superposés', () => {
    expect(enveloppeConvexe([A, A, B, B, C])).toHaveLength(3)
  })

  it('rend une liste vide pour moins de trois points, des points alignés ou superposés', () => {
    expect(enveloppeConvexe([])).toEqual([])
    expect(enveloppeConvexe([A, B])).toEqual([])
    expect(enveloppeConvexe([A, [45.0, 4.001], B])).toEqual([])
    expect(enveloppeConvexe([A, A, A, A])).toEqual([])
    expect(
      enveloppeConvexe([
        [45.0, 4.0],
        [45.001, 4.001],
        [45.002, 4.002],
        [45.003, 4.003],
      ]),
    ).toEqual([])
  })

  it('tourne dans le sens inverse des aiguilles d’une montre', () => {
    const e = enveloppeConvexe([A, B, C, D])
    let aire = 0
    e.forEach((p, i) => {
      const s = e[(i + 1) % e.length] as Sommet
      aire += p[1] * s[0] - s[1] * p[0]
    })
    expect(aire).toBeGreaterThan(0)
  })
})

describe('elargir', () => {
  it('repousse chaque sommet à 30 m du contour d’avant, jamais moins', () => {
    const enveloppe = enveloppeConvexe([A, B, C, D])
    const large = elargir(enveloppe, 30)
    expect(large.length).toBeGreaterThan(enveloppe.length)
    // Chaque point de l'élargissement est à 30 m du sommet le plus proche (arc ou côté).
    for (const p of large) {
      const plusProche = Math.min(...enveloppe.map((s) => metres(p, s)))
      expect(plusProche).toBeLessThanOrEqual(30.01)
    }
    // Le côté sud (latitude 45,0) est repoussé d'environ 30 m vers le sud.
    const minLat = Math.min(...large.map((p) => p[0]))
    expect((45.0 - minLat) * 111_320).toBeCloseTo(30, 0)
  })

  it('donne un contour valide, qui contient les sommets d’origine', () => {
    const large = elargir(enveloppeConvexe([A, B, C, D]), 30)
    const controle = validerContour({
      type: 'Polygon',
      coordinates: [[...large, large[0] as Sommet].map(([lat, lon]) => [lon, lat])],
    })
    expect(controle.ok).toBe(true)
  })

  it('ne dessine pas de pointe sur un triangle très pointu', () => {
    const pointu = enveloppeConvexe([
      [45.0, 4.0],
      [45.0, 4.01],
      [45.00005, 4.005],
    ])
    const large = elargir(pointu, 30)
    const lats = large.map((p) => p[0])
    const lons = large.map((p) => p[1])
    // Reste dans les 30 m autour du triangle d'origine (pas de pic de plusieurs centaines de m).
    expect((Math.max(...lats) - 45.00005) * 111_320).toBeLessThan(31)
    expect((4.0 - Math.min(...lons)) * 111_320 * Math.cos((45 * Math.PI) / 180)).toBeLessThan(31)
  })

  it('rend le contour tel quel sans surface ou sans élargissement', () => {
    expect(elargir([A, B], 30)).toEqual([A, B])
    expect(elargir([A, B, C], 0)).toEqual([A, B, C])
  })

  it('accepte un contour donné dans le sens des aiguilles d’une montre', () => {
    const horaire = [...enveloppeConvexe([A, B, C, D])].reverse()
    expect(elargir(horaire, 30).length).toBeGreaterThan(4)
  })
})

describe('propositionPourBiens', () => {
  it('contient tous les biens d’un quartier de six biens', () => {
    const biens: Sommet[] = [
      [45.0, 4.0],
      [45.0, 4.001],
      [45.001, 4.0015],
      [45.002, 4.001],
      [45.002, 4.0],
      [45.001, 4.0005],
    ]
    const contour = propositionPourBiens(biens)
    expect(contour).not.toBeNull()
    const points = biens.map((b, i) => ({
      id: `b${i}`,
      latitude: b[0],
      longitude: b[1],
      zoneId: null,
    }))
    expect(contenuDuContour(contour, points).biens).toBe(6)
  })

  it('n’en propose aucune sous trois biens, alignés ou superposés', () => {
    expect(BIENS_PLACES_MIN).toBe(3)
    expect(propositionPourBiens([A, B])).toBeNull()
    expect(propositionPourBiens([A, [45.0, 4.001], B])).toBeNull()
    expect(propositionPourBiens([A, A, A])).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// planDeReprise
// ---------------------------------------------------------------------------

function zone(
  id: string,
  nom: string,
  type: string,
  parent_id: string | null = null,
  archived_at: string | null = null,
): ZoneAReprendre {
  return { id, nom, type, parent_id, commune: 'Villefictive', archived_at }
}

let compteur = 0
function bien(zoneId: string | null, position: Sommet, approximative = false): BienPlace {
  compteur += 1
  return {
    id: `bien-${compteur}`,
    latitude: position[0],
    longitude: position[1],
    zoneId,
    approximative,
  }
}

function campagne(id: string, zone_id: string | null, archived_at: string | null = null) {
  return { id, nom: `Campagne ${id}`, zone_id, archived_at } satisfies CampagneARattacher
}

describe('planDeReprise', () => {
  // Un secteur « Nord » (quartier « Gare » de six biens, quartier « Parc » de deux biens, une
  // rue directe de trois biens) ; un quartier « Isolé » sans secteur ; des rues avec campagnes.
  const zones = [
    zone('s-nord', 'Nord', 'secteur'),
    zone('q-gare', 'Gare', 'quartier', 's-nord'),
    zone('q-parc', 'Parc', 'quartier', 's-nord'),
    zone('r-gare-1', 'Rue de la Gare', 'rue', 'q-gare'),
    zone('r-gare-2', 'Rue du Quai', 'rue', 'q-gare'),
    zone('r-parc', 'Allée du Parc', 'rue', 'q-parc'),
    zone('r-directe', 'Rue du Nord', 'rue', 's-nord'),
    zone('q-isole', 'Isolé', 'quartier'),
    zone('r-isole', 'Rue Isolée', 'rue', 'q-isole'),
    zone('r-libre', 'Rue Libre', 'rue'),
    zone('r-courte', 'Rue Courte', 'rue'),
    zone('r-sans-campagne', 'Rue Calme', 'rue'),
    zone('z-deja', 'Déjà dessinée', 'zone'),
  ]
  const biens = [
    bien('r-gare-1', [45.0, 4.0]),
    bien('r-gare-1', [45.0, 4.001]),
    bien('r-gare-1', [45.001, 4.0015]),
    bien('r-gare-2', [45.002, 4.001]),
    bien('r-gare-2', [45.002, 4.0]),
    bien('r-gare-2', [45.001, 4.0005]),
    bien('r-parc', [45.01, 4.01]),
    bien('r-parc', [45.011, 4.011]),
    bien('r-directe', [45.02, 4.02]),
    bien('r-directe', [45.021, 4.02]),
    bien('r-directe', [45.02, 4.021]),
    // Le quartier « Isolé » : trois biens alignés, donc « à tracer ».
    bien('r-isole', [45.03, 4.03]),
    bien('r-isole', [45.03, 4.031]),
    bien('r-isole', [45.03, 4.032]),
    // Une rue de campagne : quatre biens ; une autre de deux biens ; trois mais « au centre ».
    bien('r-libre', [45.04, 4.04]),
    bien('r-libre', [45.041, 4.04]),
    bien('r-libre', [45.04, 4.041]),
    bien('r-libre', [45.041, 4.041]),
    bien('r-courte', [45.05, 4.05]),
    bien('r-courte', [45.051, 4.05]),
    bien('r-courte', [45.052, 4.05], true),
    bien(null, [45.06, 4.06]),
  ]
  const campagnes = [
    campagne('c-gare', 'q-gare'),
    campagne('c-nord', 's-nord'),
    campagne('c-libre-1', 'r-libre'),
    campagne('c-libre-2', 'r-libre'),
    campagne('c-courte', 'r-courte'),
    campagne('c-vieille', 'r-sans-campagne', '2026-01-01T00:00:00Z'),
    campagne('c-sans-zone', null),
  ]
  const plan = planDeReprise(zones, biens, campagnes)

  it('met un secteur avant ses quartiers, puis les quartiers seuls, puis les rues', () => {
    expect(plan.elements.map((e) => e.cle)).toEqual([
      's-nord',
      'q-gare',
      'q-parc',
      'q-isole',
      'rue:r-libre',
    ])
    expect(plan.elements.map((e) => e.genre)).toEqual([
      'secteur',
      'quartier',
      'quartier',
      'quartier',
      'rue',
    ])
  })

  it('ne propose rien pour une zone déjà dessinée ni pour une rue sans campagne active', () => {
    const cles = plan.elements.map((e) => e.zoneId)
    expect(cles).not.toContain('z-deja')
    expect(cles).not.toContain('r-sans-campagne')
  })

  it('propose à un quartier de six biens un contour qui les contient tous', () => {
    const gare = plan.elements.find((e) => e.cle === 'q-gare')
    expect(gare?.biensPlaces).toBe(6)
    expect(gare?.proposition).not.toBeNull()
    const dedans = contenuDuContour(
      gare?.proposition,
      biens.map((b) => ({ ...b, id: b.id })),
    )
    const ids = new Set(dedans.idsBiens)
    for (const b of biens.filter((x) => x.zoneId === 'r-gare-1' || x.zoneId === 'r-gare-2')) {
      expect(ids.has(b.id)).toBe(true)
    }
    expect(validerContour(gare?.proposition).ok).toBe(true)
  })

  it('met à tracer un quartier de deux biens', () => {
    const parc = plan.elements.find((e) => e.cle === 'q-parc')
    expect(parc?.biensPlaces).toBe(2)
    expect(parc?.proposition).toBeNull()
  })

  it('met à tracer des biens alignés', () => {
    const isole = plan.elements.find((e) => e.cle === 'q-isole')
    expect(isole?.biensPlaces).toBe(3)
    expect(isole?.proposition).toBeNull()
  })

  it('donne à un secteur les biens de ses quartiers et de ses rues directes', () => {
    const nord = plan.elements.find((e) => e.cle === 's-nord')
    expect(nord?.biensPlaces).toBe(6 + 2 + 3)
    expect(nord?.proposition).not.toBeNull()
    const dedans = contenuDuContour(nord?.proposition, biens)
    for (const b of biens.filter((x) =>
      ['r-gare-1', 'r-gare-2', 'r-parc', 'r-directe'].includes(x.zoneId ?? ''),
    )) {
      expect(dedans.idsBiens).toContain(b.id)
    }
  })

  it('fait attendre un quartier son secteur', () => {
    const gare = plan.elements.find((e) => e.cle === 'q-gare')
    const isole = plan.elements.find((e) => e.cle === 'q-isole')
    const nord = plan.elements.find((e) => e.cle === 's-nord')
    expect(gare?.apres).toBe('s-nord')
    expect(nord?.apres).toBeNull()
    expect(isole?.apres).toBeNull()
    if (gare === undefined || isole === undefined) throw new Error('éléments manquants')
    expect(attendSonSecteur(gare, plan)?.zoneId).toBe('s-nord')
    expect(attendSonSecteur(isole, plan)).toBeNull()
    // Le secteur converti n'est plus dans le plan : le quartier peut passer.
    const reste = { elements: plan.elements.filter((e) => e.cle !== 's-nord'), ruesRestees: [] }
    expect(attendSonSecteur(gare, reste)).toBeNull()
  })

  it('crée une zone à partir d’une rue qui porte des campagnes, avec le nom de la rue', () => {
    const libre = plan.elements.find((e) => e.cle === 'rue:r-libre')
    expect(libre?.nom).toBe('Rue Libre')
    expect(libre?.zoneId).toBe('r-libre')
    expect(libre?.campagnes.map((c) => c.id)).toEqual(['c-libre-1', 'c-libre-2'])
    expect(libre?.proposition).not.toBeNull()
  })

  it('laisse sur la rue les campagnes d’une rue de moins de trois biens placés', () => {
    expect(plan.ruesRestees).toEqual([
      {
        rueId: 'r-courte',
        nom: 'Rue Courte',
        biensPlaces: 2,
        campagnes: [{ id: 'c-courte', nom: 'Campagne c-courte' }],
      },
    ])
  })

  it('liste les campagnes qui suivent un secteur ou un quartier', () => {
    expect(plan.elements.find((e) => e.cle === 'q-gare')?.campagnes.map((c) => c.id)).toEqual([
      'c-gare',
    ])
    expect(plan.elements.find((e) => e.cle === 's-nord')?.campagnes.map((c) => c.id)).toEqual([
      'c-nord',
    ])
  })

  it('ignore les zones archivées', () => {
    const archive = planDeReprise(
      [zone('q', 'Archivé', 'quartier', null, '2026-01-01T00:00:00Z')],
      [],
      [],
    )
    expect(archive.elements).toEqual([])
  })

  it('traite comme sans secteur un quartier dont le secteur est archivé', () => {
    const resultat = planDeReprise(
      [zone('s', 'S', 'secteur', null, '2026-01-01T00:00:00Z'), zone('q', 'Q', 'quartier', 's')],
      [],
      [],
    )
    expect(resultat.elements.map((e) => [e.cle, e.apres])).toEqual([['q', null]])
  })

  it('ne compte pas les biens au centre de la commune', () => {
    const resultat = planDeReprise(
      [zone('q', 'Q', 'quartier'), zone('r', 'R', 'rue', 'q')],
      [bien('r', A), bien('r', B), bien('r', C, true)],
      [],
    )
    expect(resultat.elements[0]?.biensPlaces).toBe(2)
    expect(resultat.elements[0]?.proposition).toBeNull()
  })
})

describe('phrases', () => {
  it('annonce combien de zones restent', () => {
    expect(phraseResteAConvertir(5, 7)).toBe('5 zones sur 7 à convertir')
    expect(phraseResteAConvertir(1, 7)).toBe('1 zone sur 7 à convertir')
    expect(phraseResteAConvertir(3, 2)).toBe('3 zones sur 3 à convertir')
  })

  it('résume ce que la zone avait', () => {
    const base = {
      cle: 'q',
      genre: 'quartier' as const,
      zoneId: 'q',
      nom: 'Q',
      commune: '',
      apres: null,
      proposition: null,
      biensIds: [],
      raison: null,
    }
    expect(phraseAvant({ ...base, biensPlaces: 6, campagnes: [] })).toBe('6 biens placés')
    expect(phraseAvant({ ...base, biensPlaces: 1, campagnes: [{ id: 'c', nom: 'C' }] })).toBe(
      '1 bien placé · 1 campagne suit',
    )
    expect(
      phraseAvant({
        ...base,
        genre: 'rue',
        biensPlaces: 4,
        campagnes: [
          { id: 'a', nom: 'A' },
          { id: 'b', nom: 'B' },
        ],
      }),
    ).toBe('4 biens placés · 2 campagnes à reporter')
  })
})

describe('raison d’une zone à tracer', () => {
  it('distingue peu de biens et biens alignés', () => {
    const plan = planDeReprise(
      [
        zone('p', 'Peu', 'quartier'),
        zone('rp', 'Rp', 'rue', 'p'),
        zone('a', 'Alignés', 'quartier'),
        zone('ra', 'Ra', 'rue', 'a'),
      ],
      [
        bien('rp', A),
        bien('rp', B),
        bien('ra', [45.0, 4.0]),
        bien('ra', [45.0, 4.001]),
        bien('ra', [45.0, 4.002]),
      ],
      [],
    )
    expect(plan.elements.map((e) => [e.cle, e.raison])).toEqual([
      ['a', 'alignes'],
      ['p', 'peu_de_biens'],
    ])
    expect(phraseATracer('peu_de_biens')).toMatch(/Moins de trois biens/)
    expect(phraseATracer('alignes')).toMatch(/alignés/)
  })

  it('n’a pas de raison quand il y a une proposition', () => {
    const plan = planDeReprise(
      [zone('q', 'Q', 'quartier'), zone('r', 'R', 'rue', 'q')],
      [bien('r', A), bien('r', B), bien('r', C)],
      [],
    )
    expect(plan.elements[0]?.raison).toBeNull()
    expect(plan.elements[0]?.biensIds).toHaveLength(3)
  })
})

describe('dessinerVignette', () => {
  const propres = [bien(null, A), bien(null, B), bien(null, C), bien(null, D)]
  const contour = propositionPourBiens([A, B, C, D])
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
    expect(sommets.length).toBeGreaterThanOrEqual(4)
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
    const autres = [bien(null, MILIEU), bien(null, [46, 5]), bien(null, [45.0005, 4.0005], true)]
    const dessin = dessinerVignette(contour, [...propres, ...autres], ids)
    expect(dessin.points.filter((p) => !p.propre)).toHaveLength(1)
  })

  it('ne dessine rien sans contour ni bien de la zone', () => {
    expect(dessinerVignette(null, propres, new Set())).toEqual({ contour: null, points: [] })
  })

  it('reste lisible pour des biens superposés', () => {
    const un = bien(null, A)
    const dessin = dessinerVignette(null, [un], new Set([un.id]))
    expect(dessin.points).toHaveLength(1)
    expect(Number.isFinite(dessin.points[0]?.x)).toBe(true)
  })
})

describe('« Ne pas reprendre »', () => {
  const element = (genre: 'secteur' | 'quartier' | 'rue', nbCampagnes: number): ElementReprise => ({
    cle: genre === 'rue' ? 'rue:r1' : 'z1',
    genre,
    zoneId: genre === 'rue' ? 'r1' : 'z1',
    nom: 'Nord',
    commune: 'Villefictive',
    apres: null,
    biensPlaces: 4,
    biensIds: [],
    raison: null,
    proposition: null,
    campagnes: Array.from({ length: nbCampagnes }, (_, i) => ({ id: `c${i}`, nom: `Camp ${i}` })),
  })

  it('dit ce qui arrive aux campagnes et aux sous-zones d’un secteur', () => {
    const texte = phraseRefus(element('secteur', 2), 3).join(' ')
    expect(texte).toMatch(/archivé, rien n’est supprimé/)
    expect(texte).toMatch(/Ses 3 quartiers/)
    expect(texte).toMatch(/Camp 0, Camp 1/)
    expect(texte).toMatch(/Zones écartées/)
  })

  it('pour une rue, aucune zone n’est créée et les campagnes restent sur la rue', () => {
    const texte = phraseRefus(element('rue', 1), 0).join(' ')
    expect(texte).toMatch(/Aucune zone ne sera créée/)
    expect(texte).toMatch(/Sa campagne reste sur la rue/)
  })

  it('relit la mémoire de l’appareil sans se laisser tromper par un contenu abîmé', () => {
    expect([...lireRuesEcartees(ecrireRuesEcartees(new Set(['b', 'a'])))]).toEqual(['a', 'b'])
    expect(lireRuesEcartees(null).size).toBe(0)
    expect(lireRuesEcartees('pas du json').size).toBe(0)
    expect([...lireRuesEcartees('["a", 3, null]')]).toEqual(['a'])
  })

  it('sépare les rues écartées du reste du plan', () => {
    const plan: PlanDeReprise = {
      elements: [element('secteur', 0), element('rue', 1)],
      ruesRestees: [],
    }
    const { restants, ecartes } = separerEcartees(plan, new Set(['r1']))
    expect(restants.elements.map((e) => e.genre)).toEqual(['secteur'])
    expect(ecartes.map((e) => e.zoneId)).toEqual(['r1'])
    expect(separerEcartees(plan, new Set(['z1'])).restants.elements).toHaveLength(2)
  })
})
