import { describe, expect, it } from 'vitest'
import { ligneEssai } from '../historique/ligne-essai'
import { traceVersContour } from './contour'
import { progressionZone } from './progression'

const photo = (periode: string, biens: number, prise = `${periode}T09:00:00Z`) => ({
  periode,
  created_at: prise,
  chiffres: { biens, contacts: 1, mandats: 0, ventes: 0 },
})
const carre = (cote: number) =>
  traceVersContour([
    [45, 4],
    [45, 4 + cote],
    [45 + cote, 4 + cote],
    [45 + cote, 4],
  ])
const trace = (jour: string, avant: number | null, apres: number, reste = {}) =>
  ligneEssai(jour, 'contour', avant === null ? null : carre(avant), carre(apres), {
    objet: 'zones',
    objet_id: 'z1',
    ...reste,
  })

describe('progressionZone', () => {
  const photos = [photo('2027-03-01', 55), photo('2027-04-01', 60), photo('2027-06-01', 96)]

  it('range un relevé par mois ; un mois sans photo est un trou', () => {
    const { mois, releves } = progressionZone(photos, [], '2027-06-18')
    expect(mois.map((m) => [m.mois, m.valeurs?.biens ?? null])).toEqual([
      ['2027-03', 55],
      ['2027-04', 60],
      ['2027-05', null],
      ['2027-06', 96],
    ])
    expect(releves).toBe(3)
  })

  it('pose le repère sur le premier relevé qui suit le nouveau tracé', () => {
    const { mois } = progressionZone(photos, [trace('2027-04-08', 0.01, 0.02)], '2027-06-18')
    expect(mois.map((m) => m.contours)).toEqual([
      [],
      [],
      [],
      [{ jour: '2027-04-08', sens: 'agrandi' }],
    ])
  })

  it('départage un tracé et un relevé du même jour à l’heure près', () => {
    const lignes = [trace('2027-04-01', 0.02, 0.01, { change_le: '2027-04-01T08:00:00.123+00:00' })]
    const { mois } = progressionZone(photos, lignes, '2027-06-18')
    expect(mois[1]?.contours).toEqual([{ jour: '2027-04-01', sens: 'réduit' }])
  })

  it('ne marque ni le premier tracé, ni un tracé d’avant le premier relevé', () => {
    const lignes = [trace('2027-01-10', null, 0.01), trace('2027-02-10', 0.01, 0.02)]
    const { mois, contoursApres } = progressionZone(photos, lignes, '2027-06-18')
    expect(mois.every((m) => m.contours.length === 0)).toBe(true)
    expect(contoursApres).toEqual([])
  })

  it('annonce un tracé changé depuis le dernier relevé', () => {
    const lignes = [trace('2027-06-10', 0.01, 0.0101)]
    expect(progressionZone(photos, lignes, '2027-06-18').contoursApres).toEqual([
      { jour: '2027-06-10', sens: 'modifié' },
    ])
  })

  it('une photo prise juste après minuit à Paris reste dans son mois', () => {
    const { mois } = progressionZone(
      [photo('2027-06-01', 9, '2027-05-31T22:10:00Z')],
      [],
      '2027-06-18',
    )
    expect([mois[0]?.mois, mois[0]?.releveLe]).toEqual(['2027-06', '2027-06-01'])
  })

  it('s’arrête à douze mois et passe l’année', () => {
    const { mois } = progressionZone(
      [photo('2026-12-01', 1), photo('2028-01-01', 2)],
      [],
      '2028-02-03',
    )
    expect([mois.length, mois[0]?.mois, mois.at(-1)?.mois]).toEqual([12, '2027-03', '2028-02'])
  })

  it('sans photo, rien', () => {
    expect(progressionZone([], [], '2027-06-18')).toMatchObject({ mois: [], releves: 0 })
  })
})
