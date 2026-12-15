import { describe, expect, it } from 'vitest'
import { adresseOngletReglages, ONGLETS_REGLAGES, ongletDeReglages } from './onglets-reglages'

describe('onglets de Réglages', () => {
  it('compte six onglets, Général en premier', () => {
    expect(ONGLETS_REGLAGES.map((o) => o.valeur)).toEqual([
      'general',
      'automatisations',
      'modeles',
      'agenda',
      'donnees',
      'apparence',
    ])
  })

  it("ouvre Général quand l'adresse n'en dit pas plus", () => {
    expect(ongletDeReglages(undefined)).toBe('general')
  })

  it('reconnaît chaque onglet et refuse un inconnu', () => {
    for (const onglet of ONGLETS_REGLAGES)
      expect(ongletDeReglages(onglet.valeur)).toBe(onglet.valeur)
    expect(ongletDeReglages('securite')).toBeNull()
  })

  it("donne l'adresse courte à Général et `/reglages/<onglet>` aux autres", () => {
    expect(adresseOngletReglages('general')).toBe('/reglages')
    expect(adresseOngletReglages('modeles')).toBe('/reglages/modeles')
    for (const onglet of ONGLETS_REGLAGES) {
      expect(ongletDeReglages(adresseOngletReglages(onglet.valeur).split('/')[2])).toBe(
        onglet.valeur,
      )
    }
  })
})
