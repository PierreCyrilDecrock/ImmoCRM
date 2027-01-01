import { describe, expect, it } from 'vitest'
import { bornesEstimation, phraseAvis, phraseEstimation, pointsEstimation } from './estimation'
import { ligneEssai, VENTE_ESSAI } from './ligne-essai'

const PROJET = { estimation_basse: 268000, estimation_haute: 282000, prix_espere: 298000 }
/** Les espaces des nombres sont insécables : on les lit comme des espaces. */
const lisible = (texte: string | null | undefined) => texte?.replace(/\s/g, ' ')

describe('pointsEstimation', () => {
  it('donne un point par jour où un montant a changé', () => {
    expect(pointsEstimation(VENTE_ESSAI, PROJET, true)).toEqual([
      { jour: '2027-01-26', basse: null, haute: null, espere: 310000 },
      { jour: '2027-02-04', basse: 260000, haute: 275000, espere: 310000 },
      { jour: '2027-04-02', basse: 260000, haute: 275000, espere: 298000 },
      { jour: '2027-04-09', basse: 268000, haute: 282000, espere: 298000 },
    ])
  })

  it('part des montants déjà connus quand l’historique a commencé après', () => {
    const lignes = [ligneEssai('2027-04-22', 'prix_espere', 310000, 298000)]
    expect(pointsEstimation(lignes, PROJET, false)).toEqual([
      { jour: null, basse: 268000, haute: 282000, espere: 310000 },
      { jour: '2027-04-22', basse: 268000, haute: 282000, espere: 298000 },
    ])
  })
})

describe('phraseEstimation', () => {
  const phrase = (...points: [number | null, number | null, number | null][]) =>
    lisible(
      phraseEstimation(
        points.map(([basse, haute, espere], rang) => ({
          jour: `2027-01-0${rang + 1}`,
          basse,
          haute,
          espere,
        })),
      ),
    )

  it('dit comment l’écart a bougé', () => {
    expect(lisible(phraseEstimation(pointsEstimation(VENTE_ESSAI, PROJET, true)))).toBe(
      'L’écart est passé de 35 000 € à 16 000 € au-dessus de votre estimation haute',
    )
    expect(phrase([100000, 110000, 120000], [100000, 110000, 105000])).toBe(
      'Le prix espéré était 10 000 € au-dessus de votre estimation haute, il est maintenant dans votre estimation',
    )
  })

  it('reste juste quand il manque un des deux montants', () => {
    expect(phrase([null, null, 120000], [null, null, 115000])).toBe(
      'Prix espéré : 120 000 €, puis 115 000 €',
    )
    expect(phrase([null, null, 120000], [100000, 110000, 120000])).toBe(
      'Le prix espéré est 10 000 € au-dessus de votre estimation haute',
    )
  })

  it('se tait tant que rien n’a changé', () => {
    expect(phrase([100000, 110000, 120000])).toBeUndefined()
    expect(phraseEstimation([])).toBeNull()
  })
})

describe('bornesEstimation', () => {
  it('encadre les montants par des nombres ronds', () => {
    const points = pointsEstimation(VENTE_ESSAI, PROJET, true)
    expect(bornesEstimation(points, 278000)).toEqual({ min: 250000, max: 320000 })
  })

  it('garde une largeur quand tous les montants sont égaux', () => {
    const point = { jour: null, basse: 200000, haute: 200000, espere: 200000 }
    const { min, max } = bornesEstimation([point], null)
    expect(min).toBeLessThan(200000)
    expect(max).toBeGreaterThan(200000)
  })
})

describe('phraseAvis', () => {
  it('donne les dates d’un avis remis plusieurs fois', () => {
    expect(phraseAvis(VENTE_ESSAI, '2027-06-18')).toBe(
      'Avis de valeur remis le 6 février, puis le 10 avril.',
    )
    expect(phraseAvis(VENTE_ESSAI.slice(0, 8), '2027-06-18')).toBeNull()
  })
})
