import { describe, expect, it } from 'vitest'
import { annonceFrise, type EtapeFrise } from './frise-etapes'

const ETAPES: EtapeFrise[] = [
  { valeur: 'premier_contact', libelle: 'Premier contact', etat: 'passee' },
  { valeur: 'decouverte', libelle: 'Découverte', etat: 'passee' },
  { valeur: 'estimation', libelle: 'Estimation', etat: 'en_cours' },
  { valeur: 'suivi', libelle: 'Suivi', etat: 'a_venir' },
  { valeur: 'mandat', libelle: 'Mandat signé', etat: 'a_venir' },
]

describe('annonceFrise', () => {
  it('dit le rang de l’étape en cours', () => {
    expect(annonceFrise(ETAPES)).toBe('Étape 3 sur 5 : Estimation')
    expect(annonceFrise([])).toBeNull()
  })
})
