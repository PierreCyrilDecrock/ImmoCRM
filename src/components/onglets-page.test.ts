import { describe, expect, it } from 'vitest'
import { ongletDeLAdresse, parametresAvecOnglet } from './onglets-page'

const VALEURS = ['ensemble', 'activite', 'taches'] as const

describe('ongletDeLAdresse', () => {
  it('lit l’onglet de l’adresse', () => {
    expect(ongletDeLAdresse('activite', VALEURS, 'ensemble')).toBe('activite')
  })

  it('revient à l’onglet par défaut si l’adresse n’en dit rien ou un inconnu', () => {
    expect(ongletDeLAdresse(null, VALEURS, 'ensemble')).toBe('ensemble')
    expect(ongletDeLAdresse('infos', VALEURS, 'ensemble')).toBe('ensemble')
  })
})

describe('parametresAvecOnglet', () => {
  it('écrit l’onglet choisi et garde les autres paramètres', () => {
    const suite = parametresAvecOnglet(new URLSearchParams('vue=liste'), 'taches', 'ensemble')
    expect(suite.toString()).toBe('vue=liste&onglet=taches')
  })

  it('retire l’onglet par défaut de l’adresse', () => {
    const suite = parametresAvecOnglet(
      new URLSearchParams('onglet=taches&vue=liste'),
      'ensemble',
      'ensemble',
    )
    expect(suite.toString()).toBe('vue=liste')
  })

  it('accepte un autre nom de paramètre, sans toucher à l’original', () => {
    const origine = new URLSearchParams('periode=mois')
    const suite = parametresAvecOnglet(origine, 'revenu', 'effort', 'volet')
    expect(suite.get('volet')).toBe('revenu')
    expect(origine.has('volet')).toBe(false)
  })
})
