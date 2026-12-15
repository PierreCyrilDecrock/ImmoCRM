import { describe, expect, it } from 'vitest'
import { ilYaMinutes, rueEtCote } from './terrain'

describe('terrain', () => {
  it('écrit la rue et le côté', () => {
    expect(rueEtCote('rue de Paris', 'pairs')).toBe('rue de Paris · côté pair')
    expect(rueEtCote('rue de Paris', 'tous')).toBe('rue de Paris · les deux côtés')
  })
  it('dit depuis quand une porte est notée', () => {
    const t = 1_800_000_000_000
    expect(ilYaMinutes(t, t + 20_000)).toBe('à l’instant')
    expect(ilYaMinutes(t, t + 3 * 60_000)).toBe('il y a 3 min')
    expect(ilYaMinutes(t, t + 61 * 60_000)).toBe('il y a 1 h')
    expect(ilYaMinutes(t + 5000, t)).toBe('à l’instant')
  })
})
