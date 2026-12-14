import { describe, expect, it } from 'vitest'
import { ecouterOuvertureMenu, ouvrirCreation, ouvrirMenuCreation } from './ouverture'

describe('ouvrirMenuCreation', () => {
  it('prévient qui écoute, et plus personne une fois l’écoute arrêtée', () => {
    let ouvertures = 0
    const arreter = ecouterOuvertureMenu(() => ouvertures++)
    ouvrirMenuCreation()
    expect(ouvertures).toBe(1)
    arreter()
    ouvrirMenuCreation()
    expect(ouvertures).toBe(1)
  })
})

describe('ouvrirCreation', () => {
  it('transmet la création demandée ; le menu se demande sans création', () => {
    const demandes: unknown[] = []
    const arreter = ecouterOuvertureMenu((demande) => demandes.push(demande))
    ouvrirCreation('activite')
    ouvrirMenuCreation()
    arreter()
    expect(demandes).toEqual(['activite', null])
  })
})
