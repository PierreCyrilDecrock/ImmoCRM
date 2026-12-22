import { describe, expect, it } from 'vitest'
import { construireRuban, placeSurLeRuban } from './ruban'

const rdv = (id: string, heure: string, duree: number | null) => ({
  id,
  tache: { heure, duree },
})

describe('construireRuban', () => {
  it('couvre 9 h – 19 h par défaut, sur une ligne', () => {
    const ruban = construireRuban([rdv('a', '10:00', 90), rdv('b', '11:30', 60)])
    expect([ruban.debut, ruban.fin, ruban.rangs]).toEqual([540, 1140, 1])
    expect(ruban.heures).toHaveLength(10)
  })

  it('s’élargit à l’heure pleine pour un rendez-vous tôt ou tard', () => {
    const ruban = construireRuban([rdv('tot', '07:30', 30), rdv('tard', '20:15', 60)])
    expect([ruban.debut, ruban.fin]).toEqual([7 * 60, 22 * 60])
  })

  it('met sur deux lignes des rendez-vous qui se chevauchent', () => {
    const ruban = construireRuban([
      rdv('a', '10:00', 120),
      rdv('b', '11:00', 60),
      rdv('c', '12:00', 30),
    ])
    expect(ruban.blocs.map((b) => [b.id, b.rang])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 0],
    ])
    expect(ruban.rangs).toBe(2)
  })

  it('donne une demi-heure au moins à chaque bloc', () => {
    const [bloc] = construireRuban([rdv('a', '10:00', 5)]).blocs
    expect(bloc?.fin).toBe(630)
  })
})

describe('placeSurLeRuban', () => {
  it('place un instant en pourcentage', () => {
    expect(placeSurLeRuban(15 * 60, { debut: 540, fin: 1140 })).toBe(60)
  })
})
