import { describe, expect, it } from 'vitest'
import { BILAN_VIDE, type Porte } from './campagnes'
import {
  estimationsMandats,
  formaterTauxCourt,
  ligneDatesCampagne,
  ongletDeLaCampagne,
  partsResultatsPortes,
  ruesDeLaCampagne,
  tauxRetourCampagne,
  texteEffort,
} from './liste-campagnes'

const aujourdhui = '2026-12-15'

describe('dates et onglet', () => {
  it('dit où en est la campagne', () => {
    expect(ligneDatesCampagne({ date_debut: '2026-12-07', date_fin: null }, aujourdhui)).toBe(
      'Commencée le 7 déc.',
    )
    expect(ligneDatesCampagne({ date_debut: '2026-12-20', date_fin: null }, aujourdhui)).toBe(
      'Commence le 20 déc.',
    )
    expect(
      ligneDatesCampagne({ date_debut: '2026-12-15', date_fin: '2026-12-15' }, aujourdhui),
    ).toBe('Le 15 déc.')
    expect(
      ligneDatesCampagne({ date_debut: '2026-11-02', date_fin: '2026-11-30' }, aujourdhui),
    ).toBe('Terminée le 30 nov.')
    expect(
      ongletDeLaCampagne({ date_debut: '2026-11-02', date_fin: '2026-11-30' }, aujourdhui),
    ).toBe('terminees')
    expect(ongletDeLaCampagne({ date_debut: '2026-12-07', date_fin: null }, aujourdhui)).toBe(
      'en_cours',
    )
  })
})

describe('effort et retour', () => {
  it('compte les portes d’un porte-à-porte', () => {
    const bilan = { ...BILAN_VIDE, portes: 86, contacts: 4 }
    const campagne = { type: 'porte_a_porte', exemplaires: null }
    expect(texteEffort(campagne, bilan)).toBe('86 portes')
    expect(formaterTauxCourt(tauxRetourCampagne(campagne, bilan) ?? -1)).toBe('4,7 %')
  })
  it('compte les exemplaires d’un boitage', () => {
    const bilan = { ...BILAN_VIDE, contacts: 3 }
    expect(texteEffort({ type: 'boitage', exemplaires: 400 }, bilan)).toBe('400 exemplaires')
    expect(
      formaterTauxCourt(tauxRetourCampagne({ type: 'boitage', exemplaires: 400 }, bilan) ?? -1),
    ).toBe('0,8 %')
    expect(texteEffort({ type: 'boitage', exemplaires: null }, bilan)).toBe('—')
    expect(tauxRetourCampagne({ type: 'boitage', exemplaires: null }, bilan)).toBeNull()
  })
  it('ne divise pas par zéro', () => {
    expect(tauxRetourCampagne({ type: 'appels', exemplaires: null }, BILAN_VIDE)).toBeNull()
  })
  it('écrit estimations et mandats', () => {
    expect(estimationsMandats({ estimations: 1, mandats: 0 })).toEqual({
      texte: '1 · 0',
      annonce: '1 estimation, 0 mandat',
    })
  })
})

describe('partsResultatsPortes', () => {
  it('donne la part de chaque résultat', () => {
    const parts = partsResultatsPortes({
      portes: 86,
      portesParResultat: { absent: 53, pas_interesse: 21, a_revoir: 8, contact_cree: 4 },
    })
    expect(parts.map((p) => [p.libelle, p.nombre])).toEqual([
      ['Absent', 53],
      ['Pas intéressé', 21],
      ['À revoir', 8],
      ['Contact créé', 4],
    ])
    expect(parts[0]?.part).toBeCloseTo(53 / 86)
    expect(partsResultatsPortes(BILAN_VIDE).every((p) => p.part === 0)).toBe(true)
  })
})

describe('ruesDeLaCampagne', () => {
  function porte(id: string, rue: string, numero: string, resultat: string, jour: string): Porte {
    return {
      id,
      zone_id: rue,
      porte_numero: numero,
      porte_resultat: resultat,
      contact_id: null,
      date_activite: jour,
      heure: '10:00:00',
      created_at: `${jour}T09:00:00Z`,
    }
  }
  it('réunit les rues de la zone et celles parcourues', () => {
    const rues = ruesDeLaCampagne(
      [
        porte('1', 'paris', '2', 'a_revoir', '2026-12-10'),
        porte('2', 'paris', '2', 'absent', '2026-12-12'),
        porte('3', 'paris', '4', 'a_revoir', '2026-12-12'),
        porte('4', 'hors', '1', 'absent', '2026-12-14'),
      ],
      [
        { id: 'paris', nom: 'rue de Paris' },
        { id: 'lilas', nom: 'rue des Lilas' },
      ],
      [
        { id: 'paris', nom: 'rue de Paris' },
        { id: 'lilas', nom: 'rue des Lilas' },
        { id: 'hors', nom: 'rue Hors' },
      ],
    )
    expect(rues).toEqual([
      {
        id: 'hors',
        nom: 'rue Hors',
        portes: 1,
        aRevoir: 0,
        derniereLe: '2026-12-14',
        horsZone: true,
      },
      {
        id: 'paris',
        nom: 'rue de Paris',
        portes: 3,
        aRevoir: 1,
        derniereLe: '2026-12-12',
        horsZone: false,
      },
      {
        id: 'lilas',
        nom: 'rue des Lilas',
        portes: 0,
        aRevoir: 0,
        derniereLe: null,
        horsZone: false,
      },
    ])
  })
})
