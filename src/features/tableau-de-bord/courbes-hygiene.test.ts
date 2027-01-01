import { describe, expect, it } from 'vitest'
import { courbesHygiene, morceaux, phraseSemaineLue, phraseTendance } from './courbes-hygiene'

const photo = (periode: string, sans: number, retard = 0, vendeurs = 0) => ({
  periode,
  chiffres: { sans_action: sans, en_retard: retard, vendeurs },
})

describe('courbesHygiene', () => {
  it('une semaine sans photo est un trou, pas un zéro', () => {
    const { semaines, series, releves } = courbesHygiene(
      [photo('2027-05-31', 5), photo('2027-06-14', 0, 3)],
      '2027-06-18',
    )
    expect(semaines).toEqual(['2027-05-31', '2027-06-07', '2027-06-14'])
    expect(series.sans_action).toEqual([5, null, 0])
    expect(series.en_retard).toEqual([0, null, 3])
    expect(releves).toBe(2)
  })

  it('s’arrête à douze semaines et passe l’année', () => {
    const photos = [photo('2026-12-28', 9), photo('2027-01-04', 8), photo('2026-09-07', 20)]
    const { semaines, series } = courbesHygiene(photos, '2027-01-08')
    expect(semaines).toHaveLength(12)
    expect(semaines[0]).toBe('2026-10-19')
    expect(series.sans_action.slice(-2)).toEqual([9, 8])
    expect(series.sans_action[0]).toBeNull()
  })

  it('ignore une photo illisible', () => {
    const lues = courbesHygiene(
      [{ periode: '2027-06-14', chiffres: { sans_action: 'x' } }],
      '2027-06-18',
    )
    expect(lues).toMatchObject({ semaines: [], releves: 0 })
  })
})

describe('morceaux', () => {
  it('coupe la ligne à chaque trou', () => {
    expect(morceaux([5, 4, null, 3, null, 2, 1])).toEqual([[0, 1], [3], [5, 6]])
    expect(morceaux([null, null])).toEqual([])
  })
})

describe('phraseTendance', () => {
  it('compare le premier et le dernier relevé', () => {
    expect(phraseTendance([11, null, 4])).toBe(
      'Les contacts sans prochaine action sont passés de 11 à 4 en 2 semaines.',
    )
    expect(phraseTendance([4, 4])).toBe(
      'Les contacts sans prochaine action sont au même nombre qu’il y a une semaine : 4.',
    )
    expect(phraseTendance([null, 4])).toBeNull()
  })
})

describe('phraseSemaineLue', () => {
  it('finit par un seul point, même après un mois abrégé', () => {
    expect(phraseSemaineLue('2026-12-28', false, '2027-01-01')).toBe('Semaine 53, du 28 déc.')
    expect(phraseSemaineLue('2027-06-14', false, '2027-06-18')).toBe('Semaine 24, du 14 juin.')
    expect(phraseSemaineLue('2026-12-28', true, '2027-01-01')).toBe(
      'Semaine 53, du 28 déc. : pas de relevé.',
    )
  })
})
