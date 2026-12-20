import { describe, expect, it } from 'vitest'
import {
  biensParStatut,
  derniereActionCourte,
  detailRueDeZone,
  detailZone,
  ruesDeLaFiche,
  zoneDansOnglet,
} from './liste-zones'
import { SYNTHESE_VIDE, type NoeudZone, type Zone } from './zones'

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

function noeud(z: Zone, enfants: NoeudZone[] = []): NoeudZone {
  return { zone: z, synthese: SYNTHESE_VIDE, enfants }
}

describe('zoneDansOnglet', () => {
  it('range secteurs, quartiers et rues seules', () => {
    expect(zoneDansOnglet(zone('s', 'secteur'), 'secteurs')).toBe(true)
    expect(zoneDansOnglet(zone('q', 'quartier', 's'), 'quartiers')).toBe(true)
    expect(zoneDansOnglet(zone('q', 'quartier'), 'secteurs')).toBe(false)
    expect(zoneDansOnglet(zone('r', 'rue'), 'rues')).toBe(true)
    // Une rue rangée dans un quartier n'est pas une rue seule.
    expect(zoneDansOnglet(zone('r', 'rue', 'q'), 'rues')).toBe(false)
  })
})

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

describe('detailZone', () => {
  it('dit le type et le contenu', () => {
    const quartier = noeud(zone('q', 'quartier', 's'), [
      noeud(zone('r1', 'rue', 'q')),
      noeud(zone('r2', 'rue', 'q')),
    ])
    expect(detailZone(quartier)).toBe('Quartier · 2 rues')
    expect(detailZone(noeud(zone('s', 'secteur'), [quartier, noeud(zone('r3', 'rue', 's'))]))).toBe(
      'Secteur · 1 quartier, 1 rue',
    )
    expect(detailZone(noeud(zone('s', 'secteur')))).toBe('Secteur · vide')
    expect(detailZone(noeud(zone('r', 'rue', null, 'Villefictive')))).toBe('Rue · Villefictive')
  })
})

describe('detailRueDeZone et ruesDeLaFiche', () => {
  it('résume une rue', () => {
    expect(
      detailRueDeZone(
        {
          ...SYNTHESE_VIDE,
          biens: 8,
          derniereActionLe: '2026-12-13',
          derniereActionType: 'appel',
        },
        '2026-12-15',
      ),
    ).toBe('8 biens · dernière action il y a 2 j')
    expect(detailRueDeZone(SYNTHESE_VIDE, '2026-12-15')).toBe(
      'Aucun bien connu · aucune action notée',
    )
  })
  it('descend dans les quartiers d’un secteur', () => {
    const r1 = noeud(zone('r1', 'rue', 'q'))
    const q = noeud(zone('q', 'quartier', 's'), [r1])
    const r2 = noeud(zone('r2', 'rue', 's'))
    expect(ruesDeLaFiche(noeud(zone('s', 'secteur'), [q, r2])).map((n) => n.zone.id)).toEqual([
      'q',
      'r1',
      'r2',
    ])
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
