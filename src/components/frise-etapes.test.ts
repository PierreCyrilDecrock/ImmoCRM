import { describe, expect, it } from 'vitest'
import {
  annonceFrise,
  bilanCriteres,
  etapeEnCoursEtSuivante,
  type EtapeFrise,
} from './frise-etapes'

const ETAPES: EtapeFrise[] = [
  { valeur: 'premier_contact', libelle: 'Premier contact', etat: 'passee' },
  { valeur: 'decouverte', libelle: 'Découverte', etat: 'passee' },
  { valeur: 'estimation', libelle: 'Estimation', etat: 'en_cours' },
  { valeur: 'suivi', libelle: 'Suivi', etat: 'a_venir' },
  { valeur: 'mandat', libelle: 'Mandat signé', etat: 'a_venir' },
]

describe('etapeEnCoursEtSuivante', () => {
  it('trouve l’étape en cours et la suivante', () => {
    const { enCours, suivante } = etapeEnCoursEtSuivante(ETAPES)
    expect(enCours?.libelle).toBe('Estimation')
    expect(suivante?.libelle).toBe('Suivi')
  })

  it('n’a pas de suivante à la dernière étape, ni rien sans étape en cours', () => {
    const fin = ETAPES.map(
      (e, rang) => ({ ...e, etat: rang === 4 ? 'en_cours' : 'passee' }) as EtapeFrise,
    )
    expect(etapeEnCoursEtSuivante(fin).suivante).toBeNull()
    expect(etapeEnCoursEtSuivante([])).toEqual({ enCours: null, suivante: null })
  })
})

describe('bilanCriteres', () => {
  it('compte les critères remplis', () => {
    expect(
      bilanCriteres([
        { libelle: 'Rendez-vous fait', acquis: true },
        { libelle: 'Fourchette notée', acquis: true },
        { libelle: 'Avis remis', acquis: false },
      ]),
    ).toBe('2 critères sur 3 remplis')
    expect(
      bilanCriteres([
        { libelle: 'A', acquis: false },
        { libelle: 'B', acquis: false },
      ]),
    ).toBe('0 critère sur 2 rempli')
  })

  it('dit quand tout est rempli, et se tait sans critère', () => {
    expect(bilanCriteres([{ libelle: 'A', acquis: true }])).toBe('Le critère est rempli')
    expect(
      bilanCriteres([
        { libelle: 'A', acquis: true },
        { libelle: 'B', acquis: true },
      ]),
    ).toBe('Tous les critères sont remplis')
    expect(bilanCriteres([])).toBeNull()
  })
})

describe('annonceFrise', () => {
  it('dit le rang de l’étape en cours', () => {
    expect(annonceFrise(ETAPES)).toBe('Étape 3 sur 5 : Estimation')
    expect(annonceFrise([])).toBeNull()
  })
})
