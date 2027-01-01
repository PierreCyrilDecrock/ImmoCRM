import { describe, expect, it } from 'vitest'
import { dossier } from './jeu-pilotage-essai'
import { lireReleveRevenu, previsionsPassees, type ReleveRevenu } from './previsions'

const releve = (jour: string, mois: Record<string, [number, number]>): ReleveRevenu => ({
  jour,
  mois: Object.entries(mois).map(([cle, [signe, potentiel]]) => ({ mois: cle, signe, potentiel })),
})

const vente = (encaisseLe: string, montant: number, reste = {}) =>
  dossier('vente', { id: encaisseLe, etat: 'vendue', encaisseLe, part: montant, ...reste })

describe('lireReleveRevenu', () => {
  it('lit le jour de la prise à Paris, pas en temps universel', () => {
    expect(
      lireReleveRevenu({
        created_at: '2027-04-30T22:30:00Z',
        chiffres: { mois: [{ mois: '2027-06', signe: 5000, potentiel: 200 }] },
      }),
    ).toEqual(releve('2027-05-01', { '2027-06': [5000, 200] }))
  })
  it('écarte un relevé illisible', () => {
    expect(
      lireReleveRevenu({ created_at: '2027-05-01T10:00:00Z', chiffres: { mois: 'x' } }),
    ).toBeNull()
    expect(
      lireReleveRevenu({
        created_at: '2027-05-01T10:00:00Z',
        chiffres: { mois: [{ mois: '2027-06' }] },
      }),
    ).toBeNull()
  })
})

describe('previsionsPassees', () => {
  const releves = [
    releve('2027-03-01', { '2027-04': [3000, 0], '2027-06': [0, 4000] }),
    releve('2027-04-05', { '2027-05': [7000, 1000] }),
    releve('2027-05-03', { '2027-06': [6000, 500] }),
    releve('2027-06-07', { '2027-06': [9999, 0] }),
  ]
  const ventes = [
    vente('2027-04-30', 3000),
    vente('2027-05-12', 2000, { encaisse: 2500 }),
    vente('2027-06-02', 6000),
  ]

  it('met en face de chaque mois ce qui était prévu un mois et trois mois avant', () => {
    const { mois } = previsionsPassees(releves, ventes, '2027-06-18')
    expect(
      mois.map((m) => [m.mois, m.unMoisAvant?.total, m.troisMoisAvant?.total, m.encaisse]),
    ).toEqual([
      ['2027-04', 3000, undefined, 3000],
      ['2027-05', 8000, undefined, 2500],
      ['2027-06', 6500, 4000, 6000],
    ])
    expect(mois.map((m) => m.enCours)).toEqual([false, false, true])
  })

  it('ne compare que les mois finis', () => {
    const bilan = previsionsPassees(releves, ventes, '2027-06-18')
    expect([bilan.comparables, bilan.prevu, bilan.encaisse]).toEqual([2, 11000, 5500])
  })

  it('un mois sans relevé reste un trou, il ne vaut pas zéro', () => {
    const troues = releves.filter((r) => r.jour !== '2027-04-05')
    const bilan = previsionsPassees(troues, ventes, '2027-06-18')
    expect(bilan.mois.map((m) => m.unMoisAvant?.total ?? null)).toEqual([3000, null, 6500])
    expect([bilan.comparables, bilan.prevu, bilan.encaisse]).toEqual([1, 3000, 3000])
  })

  it('prend le relevé le plus proche, à quinze jours près', () => {
    const proches = [
      releve('2027-04-26', { '2027-06': [1, 0] }),
      releve('2027-05-10', { '2027-06': [2, 0] }),
    ]
    expect(previsionsPassees(proches, [], '2027-06-18').mois[0]?.unMoisAvant?.total).toBe(1)
    const loin = [releve('2027-05-17', { '2027-06': [2, 0] })]
    expect(previsionsPassees(loin, [], '2027-06-18').mois).toEqual([])
  })

  it('dit le premier mois comparable tant qu’il n’est pas arrivé', () => {
    const debut = [releve('2026-12-31', { '2027-01': [1, 0], '2027-02': [2, 0] })]
    expect(previsionsPassees(debut, [], '2027-01-01')).toMatchObject({
      mois: [],
      premierMois: '2027-02',
    })
    expect(previsionsPassees([], [], '2027-01-01').premierMois).toBeNull()
  })

  it('passe l’année et s’arrête à douze mois', () => {
    const jours = Array.from({ length: 16 }, (_, rang) => {
      const date = new Date(Date.UTC(2026, 11 + rang, 1)).toISOString().slice(0, 7)
      const vise = new Date(Date.UTC(2026, 12 + rang, 1)).toISOString().slice(0, 7)
      return releve(`${date}-01`, { [vise]: [100, 0] })
    })
    const { mois } = previsionsPassees(jours, [], '2028-03-15')
    expect([mois.length, mois[0]?.mois, mois.at(-1)?.mois]).toEqual([12, '2027-04', '2028-03'])
  })

  it('ne compte ni une vente annulée, ni un montant à préciser', () => {
    const liste = [
      vente('2027-04-10', 1000, { etat: 'annulee' }),
      vente('2027-04-11', 0, { part: null }),
      vente('2027-04-12', 700),
    ]
    const avril = previsionsPassees(releves, liste, '2027-06-18').mois[0]
    expect([avril?.encaisse, avril?.ventes.length, avril?.sansMontant]).toEqual([700, 2, 1])
  })
})
