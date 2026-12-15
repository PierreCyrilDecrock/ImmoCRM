import { describe, expect, it } from 'vitest'
import { criteresPassageVente, resumeHonorairesVente } from './fiche-vente'
import { transactionEssai } from './transaction-essai'

// Lundi 14 décembre 2026.
const AUJOURDHUI = '2026-12-14'

const depot = (faite: boolean) => ({
  nature: 'depot_pret',
  faite_le: faite ? '2026-12-12' : null,
  archived_at: null,
})

describe('criteresPassageVente', () => {
  const auCompromis = transactionEssai({ etape: 'compromis', compromis_le: '2026-12-01' })

  it('vers Financement : compromis, rétractation finie, dossier de prêt', () => {
    // Compromis du 1er déc. : rétractation jusqu'au 11 déc. inclus, finie aujourd'hui.
    expect(criteresPassageVente(auCompromis, 'financement', [depot(false)], AUJOURDHUI)).toEqual([
      { libelle: 'Compromis signé le 1 déc.', acquis: true },
      { libelle: 'Rétractation finie le 11 déc.', acquis: true },
      { libelle: 'Dossier de prêt déposé', acquis: false },
    ])
  })
  it('tant que la rétractation court, le critère dit jusqu’à quand', () => {
    const recent = transactionEssai({ etape: 'compromis', compromis_le: '2026-12-10' })
    expect(criteresPassageVente(recent, 'financement', [], AUJOURDHUI)).toEqual([
      { libelle: 'Compromis signé le 10 déc.', acquis: true },
      { libelle: 'Rétractation jusqu’au 21 déc. inclus', acquis: false },
    ])
  })
  it('sans prêt, pas de dossier de prêt', () => {
    const comptant = { ...auCompromis, sans_pret: true }
    expect(criteresPassageVente(comptant, 'financement', [depot(true)], AUJOURDHUI)).toHaveLength(2)
    expect(criteresPassageVente(comptant, 'acte', [], AUJOURDHUI)).toEqual([
      { libelle: 'Achat sans prêt', acquis: true },
    ])
  })
  it('vers Compromis, Acte et Honoraires', () => {
    expect(criteresPassageVente(transactionEssai(), 'compromis', [], AUJOURDHUI)).toEqual([
      { libelle: 'Offre acceptée le 20 nov.', acquis: true },
      { libelle: 'Compromis signé', acquis: false },
    ])
    expect(criteresPassageVente(auCompromis, 'acte', [], AUJOURDHUI)).toEqual([
      { libelle: 'Accord de prêt', acquis: false },
    ])
    expect(
      criteresPassageVente(
        transactionEssai({ acte_le: '2026-12-12' }),
        'honoraires',
        [],
        AUJOURDHUI,
      ),
    ).toEqual([{ libelle: 'Acte signé le 12 déc.', acquis: true }])
  })
  it('à la dernière étape, l’acte puis l’encaissement', () => {
    const fin = transactionEssai({ etape: 'honoraires', acte_le: '2026-12-12' })
    expect(criteresPassageVente(fin, null, [], AUJOURDHUI)).toEqual([
      { libelle: 'Acte signé le 12 déc.', acquis: true },
      { libelle: 'Honoraires encaissés', acquis: false },
    ])
  })
})

describe('resumeHonorairesVente', () => {
  it('prévus, votre part et le mois de l’encaissement prévu', () => {
    const vente = transactionEssai({
      honoraires_prevus: 10750,
      honoraires_part: 7525,
      acte_prevu_le: '2027-03-05',
    })
    const resume = resumeHonorairesVente(vente, AUJOURDHUI)
    expect(resume.prevus).toMatch(/^10.750.€ · votre part 7.525.€$/)
    expect(resume.encaissement).toEqual({ nom: 'Encaissement prévu', valeur: 'mars 2027' })
    expect(resume.ecart).toBeNull()
  })
  it('l’encaissement fait, avec l’écart au prévu', () => {
    const vente = transactionEssai({
      etat: 'vendue',
      honoraires_prevus: 12000,
      honoraires_part: 7000,
      honoraires_encaisses: 6500,
      honoraires_encaisses_le: '2026-12-12',
    })
    const resume = resumeHonorairesVente(vente, AUJOURDHUI)
    expect(resume.encaissement.nom).toBe('Encaissés')
    expect(resume.encaissement.valeur).toMatch(/^6.500.€ le 12 déc\.$/)
    expect(resume.ecart).toMatch(/^−500.€ par rapport au prévu$/)
  })
  it('sans montant ni date', () => {
    const vente = transactionEssai({ honoraires_prevus: null, honoraires_part: null })
    const resume = resumeHonorairesVente(vente, AUJOURDHUI)
    expect(resume.prevus).toBe('À préciser')
    expect(resume.encaissement.valeur).toBe('Date à préciser')
  })
})
