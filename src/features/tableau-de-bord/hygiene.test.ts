import { describe, expect, it } from 'vitest'
import { compteursHygiene, hygieneParfaite, totalHygiene } from './hygiene'

describe('hygiène', () => {
  it('range les trois compteurs dans l’ordre du cadrage', () => {
    const compteurs = compteursHygiene({ sansAction: 4, enRetard: 2, vendeurs: 1 })
    expect(compteurs.map((c) => [c.cle, c.nombre])).toEqual([
      ['sans_action', 4],
      ['en_retard', 2],
      ['vendeurs', 1],
    ])
    expect(totalHygiene(compteurs)).toBe(7)
    expect(hygieneParfaite(compteurs)).toBe(false)
  })

  it('n’est parfaite que si les trois compteurs sont lus et à zéro', () => {
    expect(hygieneParfaite(compteursHygiene({ sansAction: 0, enRetard: 0, vendeurs: 0 }))).toBe(
      true,
    )
    const inconnu = compteursHygiene({ sansAction: 0, enRetard: null, vendeurs: 0 })
    expect(hygieneParfaite(inconnu)).toBe(false)
    expect(totalHygiene(inconnu)).toBe(0)
  })
})
