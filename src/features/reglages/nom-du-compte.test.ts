import { describe, expect, it } from 'vitest'
import { nomDuCompte } from './nom-du-compte'

describe('nomDuCompte', () => {
  it('prend le nom des Réglages, espaces resserrés', () => {
    expect(nomDuCompte('  Alex   Fictif ', 'alex@exemple.fr')).toBe('Alex Fictif')
  })

  it('prend le début du courriel sans nom', () => {
    expect(nomDuCompte('', 'alex.fictif@exemple.fr')).toBe('alex.fictif')
  })

  it('dit « Mon compte » sans rien', () => {
    expect(nomDuCompte(' ', undefined)).toBe('Mon compte')
    expect(nomDuCompte('', '@exemple.fr')).toBe('Mon compte')
  })
})
