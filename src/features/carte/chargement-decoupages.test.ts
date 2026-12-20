import { describe, expect, it } from 'vitest'
import { choixEffectif } from './chargement-decoupages'

describe('choixEffectif', () => {
  it('au premier lancement : les quartiers, ou les communes faute de quartiers', () => {
    expect(choixEffectif(null, ['communes', 'quartiers', 'iris'])).toBe('quartiers')
    expect(choixEffectif(null, ['communes', 'iris'])).toBe('communes')
  })
  it('garde le choix de l’appareil, « Aucune » comprise', () => {
    expect(choixEffectif('iris', ['communes', 'iris'])).toBe('iris')
    expect(choixEffectif('aucune', ['communes', 'iris'])).toBe('aucune')
  })
  it('un choix devenu indisponible retombe sur le choix par défaut', () => {
    expect(choixEffectif('quartiers', ['communes', 'iris'])).toBe('communes')
  })
})
