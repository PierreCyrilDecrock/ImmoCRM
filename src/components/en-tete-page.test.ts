import { describe, expect, it } from 'vitest'
import { positionDansListe, retourDuFil } from './en-tete-page'

describe('retourDuFil', () => {
  it('ramène à la dernière page parente', () => {
    expect(
      retourDuFil([
        { libelle: 'Projets', vers: '/projets' },
        { libelle: 'Vendeurs', vers: '/projets?vue=vendeurs' },
        { libelle: 'Léa Fausse' },
      ]),
    ).toEqual({ libelle: 'Vendeurs', vers: '/projets?vue=vendeurs' })
  })

  it('saute un maillon sans adresse', () => {
    expect(
      retourDuFil([
        { libelle: 'Contacts', vers: '/contacts' },
        { libelle: 'Groupe' },
        { libelle: 'Fiche' },
      ]),
    ).toEqual({ libelle: 'Contacts', vers: '/contacts' })
  })

  it('ne propose rien sans page parente', () => {
    expect(retourDuFil([])).toBeNull()
    expect(retourDuFil([{ libelle: 'Contacts' }])).toBeNull()
  })
})

describe('positionDansListe', () => {
  it('dit le rang à partir de 1', () => {
    expect(positionDansListe(2, 20)).toBe('3 sur 20')
    expect(positionDansListe(1, 3, 'Estimation')).toBe('2 sur 3 dans « Estimation »')
  })

  it('se tait quand le rang est inconnu ou hors de la liste', () => {
    expect(positionDansListe(null, 20)).toBeNull()
    expect(positionDansListe(20, 20)).toBeNull()
    expect(positionDansListe(-1, 20)).toBeNull()
    expect(positionDansListe(0, 0)).toBeNull()
  })
})
