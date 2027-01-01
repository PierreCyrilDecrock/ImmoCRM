import { describe, expect, it } from 'vitest'
import { dateVenteRepoussee, tacheReportee } from './dates-repoussees'
import { ACTE_ESSAI, ligneEssai, TACHE_ESSAI } from './ligne-essai'

const JOUR = '2027-06-18'
const acte = (jour: string, de: string | null, vers: string | null) =>
  ligneEssai(jour, 'acte_prevu_le', de, vers, { objet: 'transactions' })
const echeance = (jour: string, de: string | null, vers: string) =>
  ligneEssai(jour, 'echeance_le', de, vers, { objet: 'transactions_echeances' })

describe('dateVenteRepoussee', () => {
  it('met bout à bout la vente et son échéance, et montre les trois dates', () => {
    expect(dateVenteRepoussee([...ACTE_ESSAI].reverse(), JOUR)).toEqual({
      resume: 'Repoussée 2 fois, prévue au départ le 7 mai',
      depart: '2027-05-07',
      suite: [
        { jour: '2027-05-25', texte: 'Repoussée au 11 juin', valeur: '+ 14 j' },
        { jour: '2027-05-03', texte: 'Repoussée au 28 mai', valeur: '+ 21 j' },
        { jour: '2027-02-08', texte: 'Prévue au départ le 7 mai' },
      ],
    })
  })

  it('se tait si la date n’a pas bougé, ou seulement avancé', () => {
    expect(dateVenteRepoussee([], JOUR)).toBeNull()
    expect(dateVenteRepoussee([acte('2027-02-08', null, '2027-05-07')], JOUR)).toBeNull()
    expect(
      dateVenteRepoussee(
        [
          acte('2027-02-08', null, '2027-05-07'),
          echeance('2027-03-01', '2027-05-07', '2027-04-30'),
        ],
        JOUR,
      ),
    ).toBeNull()
  })

  it('ne compte pas un aller-retour du même jour', () => {
    expect(
      dateVenteRepoussee(
        [
          acte('2027-02-08', null, '2027-05-07'),
          {
            ...echeance('2027-03-01', '2027-05-07', '2027-05-20'),
            change_le: '2027-03-01T09:00:00',
          },
          {
            ...echeance('2027-03-01', '2027-05-20', '2027-05-07'),
            change_le: '2027-03-01T09:05:00',
          },
        ],
        JOUR,
      ),
    ).toBeNull()
  })

  it('une date avancée se lit, sans compter', () => {
    const lue = dateVenteRepoussee(
      [
        acte('2027-02-08', null, '2027-05-07'),
        echeance('2027-03-01', '2027-05-07', '2027-05-28'),
        echeance('2027-03-10', '2027-05-28', '2027-05-21'),
      ],
      JOUR,
    )
    expect(lue?.resume).toBe('Repoussée une fois, prévue au départ le 7 mai')
    expect(lue?.suite[0]).toEqual({
      jour: '2027-03-10',
      texte: 'Avancée au 21 mai',
      valeur: '− 7 j',
    })
  })

  it('reprend la dernière date connue après un effacement', () => {
    const lue = dateVenteRepoussee(
      [
        acte('2027-02-08', null, '2027-05-07'),
        acte('2027-03-01', '2027-05-07', null),
        acte('2027-03-10', null, '2027-05-28'),
      ],
      JOUR,
    )
    expect(lue?.resume).toBe('Repoussée une fois, prévue au départ le 7 mai')
    expect(lue?.suite).toHaveLength(2)
  })

  it('ne devine pas la date de départ d’une vente plus ancienne que l’historique', () => {
    const lue = dateVenteRepoussee([echeance('2027-03-01', '2027-05-07', '2027-05-28')], JOUR)
    expect(lue?.resume).toBe('Repoussée une fois depuis le 31 décembre 2026')
    expect(lue?.suite.at(-1)).toEqual({ jour: null, texte: 'Prévue le 7 mai' })
  })
})

describe('tacheReportee', () => {
  const tache = { echeance: '2027-06-18', created_at: '2027-05-28T08:00:00+00:00' }

  it('dit le nombre de reports et la date de départ', () => {
    const lue = tacheReportee(TACHE_ESSAI, tache, JOUR)
    expect(lue?.resume).toBe('Reportée 3 fois, prévue au départ le 1 juin')
    expect(lue?.suite.map(({ texte, valeur }) => `${texte} ${valeur}`)).toEqual([
      'Repoussée au 18 juin + 9 j',
      'Repoussée au 9 juin + 5 j',
      'Repoussée au 4 juin + 3 j',
    ])
  })

  it('se tait pour un seul report', () => {
    expect(tacheReportee(TACHE_ESSAI.slice(0, 1), tache, JOUR)).toBeNull()
  })

  it('ne compte pas les dates déplacées par la base', () => {
    const lignes = TACHE_ESSAI.map((ligne, rang) =>
      rang === 0 ? ligne : { ...ligne, origine: 'automatisation' },
    )
    expect(tacheReportee(lignes, tache, JOUR)).toBeNull()
  })

  it('une tâche plus ancienne que l’historique dit depuis quand on compte', () => {
    expect(
      tacheReportee(TACHE_ESSAI, { ...tache, created_at: '2026-12-01T08:00:00+00:00' }, JOUR)
        ?.resume,
    ).toBe('Reportée 3 fois depuis le 31 décembre 2026')
  })
})
