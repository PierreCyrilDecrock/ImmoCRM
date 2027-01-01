import { describe, expect, it } from 'vitest'
import { ACTE_ESSAI, ligneEssai } from '../historique/ligne-essai'
import { reportsVente } from './reports-vente'

const JOUR = '2027-06-18'

describe('reportsVente', () => {
  it('compte le retard depuis la date prévue au départ', () => {
    const reports = reportsVente(
      [{ cle: 'echeance-e1', date: '2027-06-11', echeanceId: 'e1' }],
      [{ id: 'e1', nature: 'acte' }],
      ACTE_ESSAI,
      JOUR,
    )
    expect(reports.get('echeance-e1')).toMatchObject({
      resume: 'Repoussée 2 fois, prévue au départ le 7 mai',
      retard: 35,
    })
  })

  it('ne mélange pas les échéances', () => {
    const reports = reportsVente(
      [
        { cle: 'echeance-e1', date: '2027-06-11', echeanceId: 'e1' },
        { cle: 'echeance-e2', date: '2027-04-09', echeanceId: 'e2' },
      ],
      [
        { id: 'e1', nature: 'acte' },
        { id: 'e2', nature: 'obtention_pret' },
      ],
      ACTE_ESSAI,
      JOUR,
    )
    expect([...reports.keys()]).toEqual(['echeance-e1'])
  })

  it('suit le compromis et l’acte prévus, notés sur la vente seule', () => {
    const lignes = [
      ligneEssai('2027-01-10', 'compromis_prevu_le', null, '2027-02-01', { objet: 'transactions' }),
      ligneEssai('2027-01-30', 'compromis_prevu_le', '2027-02-01', '2027-02-08', {
        objet: 'transactions',
      }),
    ]
    const reports = reportsVente(
      [{ cle: 'compromis', date: '2027-02-08', echeanceId: null }],
      [],
      lignes,
      JOUR,
    )
    expect(reports.get('compromis')?.retard).toBe(7)
  })

  it('la fin de la rétractation, calculée par la base, ne se repousse pas', () => {
    const reports = reportsVente(
      [{ cle: 'echeance-r', date: '2027-02-20', echeanceId: 'r' }],
      [{ id: 'r', nature: 'retractation' }],
      [
        ligneEssai('2027-02-08', 'echeance_le', '2027-02-18', '2027-02-20', {
          objet: 'transactions_echeances',
          objet_id: 'r',
        }),
      ],
      JOUR,
    )
    expect(reports.size).toBe(0)
  })
})
