import { describe, expect, it } from 'vitest'
import { anneeDemandee, anneesProposees } from './annees'

describe('années proposées', () => {
  it('va de la plus ancienne donnée à l’an prochain', () => {
    expect(anneesProposees(['2024-05-02', null, '2026-01-10'], 2026, 2026, 1)).toEqual([
      2024, 2025, 2026, 2027,
    ])
  })

  it('propose au moins l’an dernier, même sans donnée', () => {
    expect(anneesProposees([null], 2026, 2026, 0)).toEqual([2025, 2026])
  })

  it('garde l’année affichée dans la liste', () => {
    expect(anneesProposees([], 2026, 2023, 0)).toEqual([2023, 2024, 2025, 2026])
  })
})

describe('année demandée dans l’adresse', () => {
  it('accepte une année passée, pas une année hors limites', () => {
    expect(anneeDemandee('2024', 2026, 1)).toBe(2024)
    expect(anneeDemandee('2027', 2026, 1)).toBe(2027)
    expect(anneeDemandee('2028', 2026, 1)).toBe(2026)
    expect(anneeDemandee('1999', 2026, 1)).toBe(2026)
    expect(anneeDemandee(null, 2026, 1)).toBe(2026)
    expect(anneeDemandee('abc', 2026, 0)).toBe(2026)
  })
})
