import { describe, expect, it } from 'vitest'
import { dateOrigineTache, reportsAlerte, reportsTache, type LigneReport } from './reports'

/** Un changement d'échéance d'une tâche, à l'heure donnée (temps universel). */
function echeance(moment: string, de: string, vers: string, origine = 'fiche'): LigneReport {
  return {
    champ: 'echeance',
    ancienne: de,
    nouvelle: vers,
    origine,
    jour: moment.slice(0, 10),
    change_le: `${moment}+00:00`,
  }
}

function alerte(moment: string, jusquAu: string, motif = 'reportee'): LigneReport {
  return {
    champ: 'report',
    ancienne: null,
    nouvelle: { cle: 'export', jusqu_au: jusquAu, motif },
    origine: 'fiche',
    jour: moment.slice(0, 10),
    change_le: `${moment}+00:00`,
  }
}

const dates = (lignes: LigneReport[]) => reportsTache(lignes).map(({ de, vers }) => `${de}>${vers}`)

describe('reportsTache', () => {
  it('compte chaque report, dans l’ordre', () => {
    expect(
      dates([
        echeance('2027-01-06T09:00:00', '2027-01-06', '2027-01-08'),
        echeance('2027-01-04T09:00:00', '2027-01-04', '2027-01-06'),
      ]),
    ).toEqual(['2027-01-04>2027-01-06', '2027-01-06>2027-01-08'])
  })

  it('ne compte aucun report quand « Annuler » rend l’ancienne date', () => {
    expect(
      dates([
        echeance('2027-01-04T09:00:00', '2027-01-04', '2027-01-11'),
        echeance('2027-01-04T09:00:05', '2027-01-11', '2027-01-04'),
      ]),
    ).toEqual([])
  })

  it('garde le report d’avant quand seul le suivant est annulé', () => {
    expect(
      dates([
        echeance('2027-01-04T09:00:00', '2027-01-04', '2027-01-06'),
        echeance('2027-01-04T14:00:00', '2027-01-06', '2027-01-11'),
        echeance('2027-01-04T14:00:05', '2027-01-11', '2027-01-06'),
      ]),
    ).toEqual(['2027-01-04>2027-01-06'])
  })

  it('reconnaît une annulation à cheval sur minuit', () => {
    expect(
      dates([
        echeance('2027-01-04T23:59:58', '2027-01-04', '2027-01-06'),
        echeance('2027-01-05T00:00:03', '2027-01-06', '2027-01-04'),
      ]),
    ).toEqual([])
  })

  it('une date avancée un autre jour n’efface pas le report, et n’en est pas un', () => {
    expect(
      dates([
        echeance('2027-01-04T09:00:00', '2027-01-04', '2027-01-11'),
        echeance('2027-01-06T09:00:00', '2027-01-11', '2027-01-04'),
      ]),
    ).toEqual(['2027-01-04>2027-01-11'])
  })

  it('ne compte pas une tâche déplacée par la base, qui n’annule rien non plus', () => {
    expect(
      dates([
        echeance('2027-01-04T09:00:00', '2027-01-04', '2027-01-06'),
        echeance('2027-01-04T10:00:00', '2027-01-06', '2027-01-04', 'automatisation'),
        echeance('2027-01-04T11:00:00', '2027-01-04', '2027-01-20', 'automatisation'),
      ]),
    ).toEqual(['2027-01-04>2027-01-06'])
  })

  it('ignore les autres champs', () => {
    expect(
      dates([{ ...echeance('2027-01-04T09:00:00', 'a_faire', 'faite'), champ: 'etat' }]),
    ).toEqual([])
  })
})

describe('dateOrigineTache', () => {
  it('donne la date d’avant le premier changement', () => {
    const lignes = [
      echeance('2027-01-06T09:00:00', '2027-01-06', '2027-01-08'),
      echeance('2027-01-04T09:00:00', '2027-01-04', '2027-01-06', 'automatisation'),
    ]
    expect(dateOrigineTache(lignes, '2027-01-08')).toBe('2027-01-04')
  })

  it('donne la date actuelle d’une tâche jamais déplacée', () => {
    expect(dateOrigineTache([], '2027-01-08')).toBe('2027-01-08')
  })
})

describe('reportsAlerte', () => {
  it('garde chaque traitement et chaque report', () => {
    expect(
      reportsAlerte([
        alerte('2027-01-11T09:00:00', '2027-01-12', 'traitee'),
        alerte('2027-01-04T09:00:00', '2027-01-11'),
      ]).map(({ jusquAu, motif }) => `${motif} ${jusquAu}`),
    ).toEqual(['reportee 2027-01-11', 'traitee 2027-01-12'])
  })

  it('« Annuler » ramène l’alerte au jour même : le report qui précède ne compte pas', () => {
    expect(
      reportsAlerte([
        alerte('2027-01-04T09:00:00', '2027-01-08'),
        alerte('2027-01-08T09:00:00', '2027-01-15'),
        alerte('2027-01-08T09:00:05', '2027-01-08'),
      ]).map(({ jusquAu }) => jusquAu),
    ).toEqual(['2027-01-08'])
  })

  it('une annulation sans report connu ne compte pas', () => {
    expect(reportsAlerte([alerte('2027-01-08T09:00:05', '2027-01-08')])).toEqual([])
  })
})
