import { describe, expect, it } from 'vitest'
import {
  ENTREES_BARRE_DU_BAS,
  ENTREES_NAVIGATION,
  FAMILLES_MENU,
  FAMILLES_NAVIGATION,
  entreeActive,
  etatAvecTitre,
  menuActif,
  titreTransmis,
} from './navigation'

describe('FAMILLES_NAVIGATION', () => {
  it('range les rubriques en cinq familles, dans l’ordre des maquettes', () => {
    expect(
      FAMILLES_NAVIGATION.map((famille) => [famille.nom, famille.entrees.map((e) => e.libelle)]),
    ).toEqual([
      [null, ["Aujourd'hui", 'Tâches et agenda']],
      ['Portefeuille', ['Contacts', 'Biens et mandats', 'Projets', 'Ventes']],
      ['Prospection', ['Carte du secteur', 'Zones', 'Campagnes', 'Pige']],
      ['Pilotage', ['Tableau de bord', 'Revue du vendredi', 'Objectifs', 'Journal']],
      ['Mon activité', ['Commissions et frais', 'Formation et échéances', 'Fiches inactives']],
    ])
  })

  it('n’a pas deux fois la même adresse, ni de page « Plus »', () => {
    const chemins = ENTREES_NAVIGATION.map((entree) => entree.chemin)
    expect(new Set(chemins).size).toBe(chemins.length)
    expect(chemins.some((chemin) => chemin.startsWith('/plus'))).toBe(false)
    expect(chemins).toContain('/reglages')
  })
})

describe('barre du bas et feuille Menu', () => {
  it('porte Aujourd’hui, Tâches, Contacts et Biens', () => {
    expect(ENTREES_BARRE_DU_BAS.map((entree) => entree.libelle)).toEqual([
      "Aujourd'hui",
      'Tâches',
      'Contacts',
      'Biens',
    ])
  })

  it('met Projets et Ventes en tête du Menu, sans répéter la barre', () => {
    expect(FAMILLES_MENU[0]?.entrees.map((entree) => entree.libelle)).toEqual(['Projets', 'Ventes'])
    expect(FAMILLES_MENU.map((famille) => famille.nom)).toEqual([
      'Portefeuille',
      'Prospection',
      'Pilotage',
      'Mon activité',
    ])
  })

  it('donne une place à chaque entrée : dans la barre ou dans le Menu', () => {
    const places = [
      ...ENTREES_BARRE_DU_BAS.map((entree) => entree.chemin),
      ...FAMILLES_MENU.flatMap((famille) => famille.entrees.map((entree) => entree.chemin)),
      '/reglages',
    ]
    for (const entree of ENTREES_NAVIGATION) expect(places).toContain(entree.chemin)
  })

  it('allume Menu pour une page de la feuille, pas pour une page de la barre', () => {
    expect(menuActif('/projets')).toBe(true)
    expect(menuActif('/ventes/4')).toBe(true)
    expect(menuActif('/reglages/apparence')).toBe(true)
    expect(menuActif('/campagnes/c1/terrain')).toBe(true)
    expect(menuActif('/')).toBe(false)
    expect(menuActif('/contacts/3')).toBe(false)
    expect(menuActif('/mandats/m1')).toBe(false)
    expect(menuActif('/composants')).toBe(false)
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
    expect(entreeActive('/reglages/apparence/themes/t1')?.libelle).toBe('Réglages')
    expect(entreeActive('/revue/passees')?.libelle).toBe('Revue du vendredi')
    expect(entreeActive('/tableau-de-bord/attente-acte')?.libelle).toBe('Tableau de bord')
    expect(entreeActive('/projets/vendeurs/P3')?.libelle).toBe('Projets')
  })

  it('allume Biens et mandats sur une fiche mandat', () => {
    expect(entreeActive('/mandats/m1/compte-rendu')?.libelle).toBe('Biens et mandats')
  })

  it('ne confond pas deux adresses qui commencent pareil', () => {
    expect(entreeActive('/biens-vendus')).toBeNull()
  })

  it('n’allume rien pour une adresse hors navigation', () => {
    expect(entreeActive('/inconnu')).toBeNull()
    expect(entreeActive('/composants')).toBeNull()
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
