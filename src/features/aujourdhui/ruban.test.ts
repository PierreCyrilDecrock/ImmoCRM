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

  it('donne à chaque bloc un dixième de la frise au moins : son heure reste lisible', () => {
    // De 9 h à 19 h : une heure, même pour un rendez-vous de cinq minutes.
    const [bloc] = construireRuban([rdv('a', '10:00', 5)]).blocs
    expect([bloc?.debut, bloc?.fin]).toEqual([600, 660])
    // De 7 h à 22 h : une heure et demie.
    const larges = construireRuban([rdv('tot', '07:00', 30), rdv('tard', '21:00', 60)])
    expect(larges.blocs.map((b) => b.fin - b.debut)).toEqual([90, 90])
  })

  it('garde dans la frise un rendez-vous de fin de soirée', () => {
    const ruban = construireRuban([rdv('a', '23:30', 30)])
    expect(ruban.fin).toBe(24 * 60)
    const [bloc] = ruban.blocs
    expect(bloc?.fin).toBe(24 * 60)
    expect(24 * 60 - (bloc?.debut ?? 0)).toBeGreaterThanOrEqual((ruban.fin - ruban.debut) / 10 - 1)
  })

  it('passe à la ligne deux rendez-vous courts que leurs blocs feraient se recouvrir', () => {
    const ruban = construireRuban([rdv('a', '14:00', 30), rdv('b', '14:30', 30)])
    expect(ruban.rangs).toBe(2)
  })
})

describe('placeSurLeRuban', () => {
  it('place un instant en pourcentage', () => {
    expect(placeSurLeRuban(15 * 60, { debut: 540, fin: 1140 })).toBe(60)
  })
})
