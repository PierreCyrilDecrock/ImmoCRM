import { describe, expect, it } from 'vitest'
import { LIMITE_BASE, LIMITE_FICHIERS, mesurer } from './usage-supabase'

describe('mesurer', () => {
  it('donne la part utilisée sans avertir sous 80 %', () => {
    const mesure = mesurer(50_000_000, LIMITE_BASE)
    expect(mesure.pourcentage).toBe(10)
    expect(mesure.avertir).toBe(false)
    expect(mesure.niveau).toBe('normal')
  })

  it('avertit à partir de 80 % de la limite', () => {
    expect(mesurer(399_999_999, LIMITE_BASE).avertir).toBe(false)
    expect(mesurer(400_000_000, LIMITE_BASE)).toMatchObject({ avertir: true, niveau: 'alerte' })
  })

  it('devient urgent à partir de 95 %', () => {
    expect(mesurer(950_000_000, LIMITE_FICHIERS).niveau).toBe('danger')
  })

  it('reste entre 0 et 100 %, même au-delà de la limite ou sans limite', () => {
    expect(mesurer(2 * LIMITE_BASE, LIMITE_BASE).pourcentage).toBe(100)
    expect(mesurer(-5, LIMITE_BASE).pourcentage).toBe(0)
    expect(mesurer(10, 0)).toMatchObject({ pourcentage: 100, avertir: true })
  })
})
