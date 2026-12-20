import { describe, expect, it } from 'vitest'
import {
  biensConnusEnTete,
  biensParSituation,
  biensParStatut,
  chercherDansLesZones,
  construireListeZones,
  derniereActionCourte,
  detailRueTraversee,
  phraseBiensSansPosition,
  pointsDeLaFiche,
  ruesParZone,
  sousTitreZone,
  zonesDeLaRue,
} from './liste-zones'
import { SYNTHESE_VIDE, type Zone } from './zones'

function zone(id: string, type: string, parent_id: string | null = null, commune = ''): Zone {
  return {
    id,
    user_id: 'u',
    created_at: '2026-12-01T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
    archived_at: null,
    nom: `Zone ${id}`,
    type,
    parent_id,
    commune,
    notes: '',
    cle: '',
    contour: null,
    contour_a_valider: false,
  }
}

describe('derniereActionCourte', () => {
  const aujourdhui = '2026-12-15'
  it('dit le jour et le type, en court', () => {
    expect(
      derniereActionCourte(
        { derniereActionLe: '2026-12-13', derniereActionType: 'porte_a_porte' },
        aujourdhui,
      ),
    ).toEqual({ texte: 'Il y a 2 j · porte-à-porte', jours: 2, aReprendre: false })
    expect(
      derniereActionCourte(
        { derniereActionLe: '2026-12-14', derniereActionType: 'appel' },
        aujourdhui,
      )?.texte,
    ).toBe('Hier · appel')
    expect(
      derniereActionCourte({ derniereActionLe: '2026-12-15', derniereActionType: null }, aujourdhui)
        ?.texte,
    ).toBe('Aujourd’hui')
  })
  it('est à reprendre au-delà de 30 jours, pas à 30', () => {
    expect(
      derniereActionCourte({ derniereActionLe: '2026-11-15', derniereActionType: null }, aujourdhui)
        ?.aReprendre,
    ).toBe(false)
    expect(
      derniereActionCourte(
        { derniereActionLe: '2026-11-04', derniereActionType: null },
        aujourdhui,
      ),
    ).toEqual({ texte: 'Il y a 41 j', jours: 41, aReprendre: true })
  })
  it('ne dit rien sans action', () => {
    expect(derniereActionCourte(SYNTHESE_VIDE, aujourdhui)).toBeNull()
  })
})

describe('biensParStatut', () => {
  it('donne le libellé, le nombre et la part', () => {
    expect(biensParStatut({ vendu: 1, repere: 3 })).toEqual([
      { statut: 'repere', libelle: 'Repéré', nombre: 3, part: 0.75 },
      { statut: 'vendu', libelle: 'Vendu', nombre: 1, part: 0.25 },
    ])
    expect(biensParStatut({})).toEqual([])
  })
})

describe('detailRueTraversee', () => {
  it('résume une rue traversée', () => {
    expect(
      detailRueTraversee(
        8,
        { derniereActionLe: '2026-12-13', derniereActionType: 'appel' },
        '2026-12-15',
      ),
    ).toBe('8 biens · dernière action il y a 2 j')
    expect(
      detailRueTraversee(1, { derniereActionLe: null, derniereActionType: null }, '2026-12-15'),
    ).toBe('1 bien · aucune action notée')
  })
})

describe('sousTitreZone', () => {
  it('dit le tracé, les rues et la zone qui contient', () => {
    expect(sousTitreZone({ rues: 18, parentNom: 'Rennes centre', commune: '' })).toBe(
      'Tracé à la main · 18 rues · dans Rennes centre',
    )
  })
  it('à défaut de zone qui contient, donne la commune ; omet les rues inconnues', () => {
    expect(sousTitreZone({ rues: null, parentNom: null, commune: 'Villefictive' })).toBe(
      'Tracé à la main · Villefictive',
    )
    expect(sousTitreZone({ rues: 0, parentNom: null, commune: '' })).toBe(
      'Tracé à la main · aucune rue',
    )
    expect(sousTitreZone({ rues: 1, parentNom: null, commune: '' })).toBe('Tracé à la main · 1 rue')
  })
})

describe('phraseBiensSansPosition', () => {
  it('s’accorde', () => {
    expect(phraseBiensSansPosition(1)).toBe('1 bien sans position n’est dans aucune zone')
    expect(phraseBiensSansPosition(3)).toBe('3 biens sans position ne sont dans aucune zone')
  })
})

describe('la liste unique des zones', () => {
  const dessinee = (id: string, nom: string, extra: Partial<Zone> = {}): Zone => ({
    ...zone(id, 'zone'),
    nom,
    ...extra,
  })
  const ens = (...ids: string[]) => new Set(ids)
  const rue1 = { ...zone('r1', 'rue'), nom: 'Rue des Essais' }
  const rue2 = { ...zone('r2', 'rue'), nom: 'Allée Fictive' }
  const zones = [
    dessinee('centre', 'Rennes centre'),
    dessinee('thabor', 'Thabor'),
    dessinee('archivee', 'Ancienne', { archived_at: '2026-12-02T09:00:00Z' }),
    zone('q', 'quartier'),
    zone('s', 'secteur'),
    rue1,
    rue2,
  ]
  const points = [
    { id: 'b1', zoneId: 'r1' },
    { id: 'b2', zoneId: 'r1' },
    { id: 'b3', zoneId: 'r2' },
    { id: 'b4', zoneId: null },
  ]
  const biensParZone = new Map([
    ['centre', ens('b1', 'b2', 'b3', 'b4')],
    ['thabor', ens('b1', 'b2')],
  ])

  it('compte les rues de chaque zone d’après ses biens', () => {
    const rues = ruesParZone(biensParZone, points)
    expect([...(rues.get('centre') ?? [])].sort()).toEqual(['r1', 'r2'])
    expect([...(rues.get('thabor') ?? [])]).toEqual(['r1'])
  })

  it('ne montre que les zones dessinées actives et indente Thabor sous Rennes centre', () => {
    const { lignes } = construireListeZones({
      zones,
      syntheses: new Map(),
      biensParZone,
      points,
    })
    expect(lignes.map((l) => [l.id, l.profondeur, l.parent?.nom ?? null, l.rues])).toEqual([
      ['centre', 0, null, 2],
      ['thabor', 1, 'Rennes centre', 1],
    ])
    expect(lignes[0]?.synthese).toBe(SYNTHESE_VIDE)
  })

  it('cherche par nom de zone ou nom d’une rue traversée, à plat', () => {
    const { lignes } = construireListeZones({ zones, syntheses: new Map(), biensParZone, points })
    expect(chercherDansLesZones(lignes, '').map((l) => l.id)).toEqual(['centre', 'thabor'])
    expect(chercherDansLesZones(lignes, 'thabor').map((l) => [l.id, l.profondeur])).toEqual([
      ['thabor', 0],
    ])
    expect(chercherDansLesZones(lignes, 'allee').map((l) => l.id)).toEqual(['centre'])
    expect(chercherDansLesZones(lignes, 'essais').map((l) => l.id)).toEqual(['centre', 'thabor'])
    expect(chercherDansLesZones(lignes, 'zzz')).toEqual([])
  })

  it('retrouve les zones qui contiennent une rue', () => {
    expect(zonesDeLaRue('r2', points, biensParZone)).toEqual(['centre'])
    expect(zonesDeLaRue('r1', points, biensParZone).sort()).toEqual(['centre', 'thabor'])
    expect(zonesDeLaRue('inconnue', points, biensParZone)).toEqual([])
  })
})

describe('biens d’une zone par situation et biens connus', () => {
  const pts = [
    { id: 'a', categorie: 'jamais' as const },
    { id: 'b', categorie: 'jamais' as const },
    { id: 'c', categorie: 'mandat' as const },
    { id: 'd', categorie: 'contacte' as const },
    { id: 'hors', categorie: 'vendu' as const },
  ]
  const dedans = new Set(['a', 'b', 'c', 'd'])

  it('compte par situation, dans l’ordre de la légende de la carte', () => {
    expect(biensParSituation(pts, dedans)).toEqual([
      { categorie: 'jamais', libelle: 'Jamais contacté', nombre: 2, part: 0.5 },
      { categorie: 'contacte', libelle: 'Déjà contacté', nombre: 1, part: 0.25 },
      { categorie: 'mandat', libelle: 'En mandat', nombre: 1, part: 0.25 },
    ])
    expect(biensParSituation(pts, new Set())).toEqual([])
  })

  it('met en tête les biens qui avancent, de façon stable', () => {
    expect(biensConnusEnTete(pts, dedans, 3)).toEqual(['c', 'd', 'a'])
    expect(biensConnusEnTete(pts, dedans, 10)).toEqual(['c', 'd', 'a', 'b'])
  })
})

describe('points de la carte d’une fiche', () => {
  const p = (id: string, latitude: number, longitude: number, approximative = false) => ({
    id,
    latitude,
    longitude,
    categorie: 'jamais' as const,
    approximative,
  })
  const rect = { minLat: 0, maxLat: 10, minLon: 0, maxLon: 10 }
  it('garde ceux de la zone, puis ceux du voisinage, jamais les approximatifs', () => {
    const resultat = pointsDeLaFiche(
      [
        p('dedans', 5, 5),
        p('proche', 12, 5), // dans la marge d'une demi-largeur
        p('loin', 40, 40),
        p('approx', 12, 5, true),
      ],
      new Set(['dedans']),
      rect,
    )
    expect(resultat.map((r) => [r.latitude, r.dedans])).toEqual([
      [5, true],
      [12, false],
    ])
  })
  it('limite les biens du voisinage', () => {
    const beaucoup = Array.from({ length: 10 }, (_, i) => p(`x${i}`, 11, 5))
    expect(pointsDeLaFiche(beaucoup, new Set(), rect, 4)).toHaveLength(4)
  })
})
