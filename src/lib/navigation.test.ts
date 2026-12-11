import { describe, expect, it } from 'vitest'
import { ENTREES_NAVIGATION, entreeActive, etatAvecTitre, titreTransmis } from './navigation'

describe('ENTREES_NAVIGATION', () => {
  it('propose les six entrées prévues, dans l’ordre', () => {
    expect(ENTREES_NAVIGATION.map((entree) => entree.libelle)).toEqual([
      "Aujourd'hui",
      'Contacts',
      'Biens',
      'Pipelines',
      'Tâches',
      'Plus',
    ])
  })

  it('n’a pas deux fois la même adresse', () => {
    const chemins = ENTREES_NAVIGATION.map((entree) => entree.chemin)
    expect(new Set(chemins).size).toBe(chemins.length)
  })
})

describe('entreeActive', () => {
  it('reconnaît l’accueil', () => {
    expect(entreeActive('/')?.libelle).toBe("Aujourd'hui")
  })

  it('reconnaît une page principale, avec ou sans barre finale', () => {
    expect(entreeActive('/contacts')?.libelle).toBe('Contacts')
    expect(entreeActive('/contacts/')?.libelle).toBe('Contacts')
  })

  it('garde l’entrée allumée sur une sous-page', () => {
    expect(entreeActive('/plus/reglages')?.libelle).toBe('Plus')
  })

  it('ne confond pas deux adresses qui commencent pareil', () => {
    expect(entreeActive('/biens-vendus')).toBeNull()
  })

  it('n’allume pas l’accueil pour une adresse inconnue', () => {
    expect(entreeActive('/inconnu')).toBeNull()
  })
})

describe('etatAvecTitre', () => {
  it('ajoute le titre à l’état sans perdre le parcours de la liste', () => {
    expect(etatAvecTitre({ parcours: 'cle' }, ' 12 rue Fictive ')).toEqual({
      parcours: 'cle',
      titre: '12 rue Fictive',
    })
  })

  it('crée l’état quand il n’y en avait pas', () => {
    expect(etatAvecTitre(undefined, 'Camille Fictif')).toEqual({ titre: 'Camille Fictif' })
  })

  it('laisse l’état tel quel sans titre', () => {
    const etat = { parcours: 'cle' }
    expect(etatAvecTitre(etat, undefined)).toBe(etat)
    expect(etatAvecTitre(etat, '   ')).toBe(etat)
    expect(etatAvecTitre(undefined, '')).toBeUndefined()
  })
})

describe('titreTransmis', () => {
  it('relit le titre passé avec la navigation', () => {
    expect(titreTransmis({ parcours: 'cle', titre: '12 rue Fictive' })).toBe('12 rue Fictive')
  })

  it('ne dit rien sans titre : adresse collée, rechargement', () => {
    expect(titreTransmis(null)).toBeNull()
    expect(titreTransmis(undefined)).toBeNull()
    expect(titreTransmis({ parcours: 'cle' })).toBeNull()
  })

  it('ignore un titre vide, trop long ou qui n’est pas un texte', () => {
    expect(titreTransmis({ titre: '  ' })).toBeNull()
    expect(titreTransmis({ titre: 42 })).toBeNull()
    expect(titreTransmis({ titre: 'x'.repeat(201) })).toBeNull()
  })

  it('relit ce que etatAvecTitre a rangé', () => {
    expect(titreTransmis(etatAvecTitre({ parcours: 'cle' }, 'Noa Essai'))).toBe('Noa Essai')
  })
})
