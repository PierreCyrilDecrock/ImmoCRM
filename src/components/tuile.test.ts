import { describe, expect, it } from 'vitest'
import { formaterNombre } from '../lib/nombres'
import { annonceTuile, chiffreTuile, etatDuCompteur, partObjectifTuile } from './tuile'

describe('chiffreTuile', () => {
  it('écrit les nombres à la française et garde un texte tel quel', () => {
    expect(chiffreTuile(1250)).toBe(formaterNombre(1250))
    expect(formaterNombre(1250)).toMatch(/^1\s250$/u)
    expect(chiffreTuile('42 k€')).toBe('42 k€')
  })
})

describe('annonceTuile', () => {
  it('dit l’état en mots, la couleur ne le dit pas seule', () => {
    expect(annonceTuile(1, 'Échu à traiter', 'retard')).toBe('1 Échu à traiter, en retard')
    expect(annonceTuile(2, 'Finissent dans le mois', 'surveiller')).toBe(
      '2 Finissent dans le mois, à surveiller',
    )
    expect(annonceTuile(9, 'Mandats actifs', 'neutre')).toBe('9 Mandats actifs')
  })
})

describe('etatDuCompteur', () => {
  it('reste neutre à zéro, rouge pour un retard, ambre sinon', () => {
    expect(etatDuCompteur(0, true)).toBe('neutre')
    expect(etatDuCompteur(3, true)).toBe('retard')
    expect(etatDuCompteur(3, false)).toBe('surveiller')
  })
})

describe('partObjectifTuile (étape H.15)', () => {
  it('donne la part atteinte, plafonnée à 1, et rien sans objectif utile', () => {
    expect(partObjectifTuile(34, 40)).toBeCloseTo(0.85)
    expect(partObjectifTuile(86, 60)).toBe(1)
    expect(partObjectifTuile(0, 40)).toBe(0)
    expect(partObjectifTuile(5, 0)).toBeNull()
    expect(partObjectifTuile(5, null)).toBeNull()
    expect(partObjectifTuile(5, undefined)).toBeNull()
  })
})
