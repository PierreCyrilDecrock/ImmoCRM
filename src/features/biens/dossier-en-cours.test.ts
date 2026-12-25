import { describe, expect, it } from 'vitest'
import { avertissementArchivage, verrousBien } from './dossier-en-cours'

describe('verrousBien', () => {
  it('ne verrouille rien sans mandat ni vente', () => {
    expect(verrousBien({ mandatActif: false, venteEnCours: false })).toEqual({})
  })

  it('verrouille le prix sous mandat actif, et le statut pendant une vente', () => {
    expect(Object.keys(verrousBien({ mandatActif: true, venteEnCours: false }))).toEqual(['prix'])
    expect(Object.keys(verrousBien({ mandatActif: true, venteEnCours: true })).sort()).toEqual([
      'prix',
      'statut',
    ])
  })
})

describe('avertissementArchivage', () => {
  it('nomme le mandat et la vente encore en cours', () => {
    expect(avertissementArchivage({ mandatActif: false, venteEnCours: false })).toBeNull()
    expect(avertissementArchivage({ mandatActif: true, venteEnCours: false })).toBe(
      'Attention : ce bien a un mandat actif. L’archiver ne le clôture pas.',
    )
    expect(avertissementArchivage({ mandatActif: true, venteEnCours: true })).toBe(
      'Attention : ce bien a un mandat actif et une vente en cours. L’archiver ne les clôture pas.',
    )
  })
})
