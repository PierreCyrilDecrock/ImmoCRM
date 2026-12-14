import { describe, expect, it } from 'vitest'
import { formaterNombre } from '../lib/nombres'
import { debutValide, libelleSuivants, pageAffichee } from './pagination'

describe('pageAffichee', () => {
  it('dit « 1 à 8 sur 248 » et propose la suite', () => {
    const page = pageAffichee(0, 8, { lues: 50, total: 248, resteALire: true })
    expect(page.libelle).toBe('1 à 8 sur 248')
    expect(page.aPrecedente).toBe(false)
    expect(page.aSuivante).toBe(true)
    expect(page.lireJusqua).toBeNull()
  })

  it('demande la lecture de la page suivante quand elle n’est pas lue', () => {
    const page = pageAffichee(48, 8, { lues: 50, total: 248, resteALire: true })
    expect(page.libelle).toBe('49 à 50 sur 248')
    expect(page.lireJusqua).toBe(63)
  })

  it('s’arrête à la dernière page', () => {
    const page = pageAffichee(240, 8, { lues: 248, total: 248, resteALire: false })
    expect(page.libelle).toBe('241 à 248 sur 248')
    expect(page.aSuivante).toBe(false)
    expect(page.aPrecedente).toBe(true)
  })

  it('écrit les milliers à la française', () => {
    expect(pageAffichee(1000, 10, { lues: 1010, total: 1248, resteALire: true }).libelle).toBe(
      `${formaterNombre(1001)} à ${formaterNombre(1010)} sur ${formaterNombre(1248)}`,
    )
  })

  it('se fie au reste à lire quand le total est inconnu', () => {
    const page = pageAffichee(0, 8, { lues: 8, total: null, resteALire: true })
    expect(page.libelle).toBe('1 à 8')
    expect(page.aSuivante).toBe(true)
    expect(page.lireJusqua).toBe(15)
    expect(pageAffichee(0, 8, { lues: 5, total: null, resteALire: false }).aSuivante).toBe(false)
  })

  it('dit 0 pour une liste vide', () => {
    expect(pageAffichee(0, 8, { lues: 0, total: 0, resteALire: false }).libelle).toBe('0 sur 0')
  })
})

describe('debutValide', () => {
  it('aligne le début sur une page et le garde dans la liste', () => {
    expect(debutValide(13, 8, { lues: 248, total: 248, resteALire: false })).toBe(8)
    expect(debutValide(999, 8, { lues: 248, total: 248, resteALire: false })).toBe(240)
    expect(debutValide(-4, 8, { lues: 248, total: 248, resteALire: false })).toBe(0)
  })
})

describe('libelleSuivants', () => {
  it('propose les 10 suivants tant qu’il en reste plus', () => {
    expect(libelleSuivants(10, 10, { lues: 10, total: 48, resteALire: true })).toBe(
      'Afficher les 10 suivants',
    )
  })

  it('accorde la fin de la liste', () => {
    expect(libelleSuivants(40, 10, { lues: 48, total: 48, resteALire: false })).toBe(
      'Afficher les 8 derniers',
    )
    expect(libelleSuivants(47, 10, { lues: 48, total: 48, resteALire: false })).toBe(
      'Afficher le dernier',
    )
    expect(libelleSuivants(7, 10, { lues: 8, total: 8, resteALire: false }, true)).toBe(
      'Afficher la dernière',
    )
    expect(libelleSuivants(10, 10, { lues: 10, total: 30, resteALire: true }, true)).toBe(
      'Afficher les 10 suivantes',
    )
  })

  it('se tait quand tout est montré', () => {
    expect(libelleSuivants(48, 10, { lues: 48, total: 48, resteALire: false })).toBeNull()
    expect(libelleSuivants(8, 10, { lues: 8, total: null, resteALire: false })).toBeNull()
    expect(libelleSuivants(8, 10, { lues: 8, total: null, resteALire: true })).toBe(
      'Afficher les 10 suivants',
    )
  })
})
