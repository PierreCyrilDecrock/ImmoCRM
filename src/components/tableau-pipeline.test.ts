import { describe, expect, it } from 'vitest'
import { basculerCritere, cartesVisibles, libelleAutres, separerEtapes } from './tableau-pipeline'

describe('separerEtapes', () => {
  it('replie les étapes vides à part, dans l’ordre du pipeline', () => {
    const colonnes = [
      { etape: 'premier_contact', projets: ['a'] },
      { etape: 'decouverte', projets: [] },
      { etape: 'estimation', projets: [] },
      { etape: 'suivi', projets: ['b', 'c'] },
      { etape: 'mandat_signe', projets: [] },
    ]
    const { pleines, vides } = separerEtapes(colonnes)
    expect(pleines.map((c) => c.etape)).toEqual(['premier_contact', 'suivi'])
    expect(vides.map((c) => c.etape)).toEqual(['decouverte', 'estimation', 'mandat_signe'])
  })
})

describe('basculerCritere', () => {
  it('montre un critère à la fois, et le cache au second toucher', () => {
    expect(basculerCritere(null, 'suivi')).toBe('suivi')
    expect(basculerCritere('suivi', 'estimation')).toBe('estimation')
    expect(basculerCritere('suivi', 'suivi')).toBeNull()
  })
})

describe('cartesVisibles', () => {
  const sept = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

  it('montre au plus six cartes, puis « + N autres »', () => {
    expect(cartesVisibles(sept, false)).toEqual({ visibles: sept.slice(0, 6), autres: 1 })
    expect(libelleAutres(1)).toBe('+ 1 autre')
    expect(libelleAutres(4)).toBe('+ 4 autres')
  })

  it('montre tout dans une colonne dépliée ou courte', () => {
    expect(cartesVisibles(sept, true)).toEqual({ visibles: sept, autres: 0 })
    expect(cartesVisibles(['a', 'b'], false)).toEqual({ visibles: ['a', 'b'], autres: 0 })
    expect(cartesVisibles(sept.slice(0, 6), false).autres).toBe(0)
  })
})
