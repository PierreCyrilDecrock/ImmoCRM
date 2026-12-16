import { describe, expect, it } from 'vitest'
import { ENTREE_REGLAGES, FAMILLES_NAVIGATION, familleDeLEntree } from './navigation'
import {
  ENTREES_EPINGLABLES,
  FAVORIS_PAR_DEFAUT,
  MEMOIRE_PAR_DEFAUT,
  basculerFavori,
  entreesFavorites,
  libelleCycle,
  lireMemoireColonne,
  nomCourt,
  tailleSuivante,
} from './navigation-colonne'

describe('taille de la colonne', () => {
  it('passe d’ouvert à réduit, à minimum, puis revient à ouvert', () => {
    expect(tailleSuivante('ouvert')).toBe('reduit')
    expect(tailleSuivante('reduit')).toBe('minimum')
    expect(tailleSuivante('minimum')).toBe('ouvert')
  })

  it('nomme ce que le bouton fait', () => {
    expect(libelleCycle('ouvert')).toBe('Réduire le menu')
    expect(libelleCycle('reduit')).toBe('Réduire le menu au minimum')
    expect(libelleCycle('minimum')).toBe('Rouvrir le menu complet')
  })
})

describe('mémoire de la colonne', () => {
  it('prend les valeurs par défaut quand rien n’est gardé ou que le texte est abîmé', () => {
    expect(lireMemoireColonne(null)).toBe(MEMOIRE_PAR_DEFAUT)
    expect(lireMemoireColonne('pas du json')).toBe(MEMOIRE_PAR_DEFAUT)
    expect(lireMemoireColonne('[1,2]')).toEqual({
      taille: 'ouvert',
      favoris: FAVORIS_PAR_DEFAUT,
    })
  })

  it('relit la taille et les favoris gardés', () => {
    expect(lireMemoireColonne('{"taille":"minimum","favoris":["/journal","/contacts"]}')).toEqual({
      taille: 'minimum',
      favoris: ['/journal', '/contacts'],
    })
  })

  it('ignore une taille inconnue, une adresse disparue et un doublon', () => {
    expect(
      lireMemoireColonne('{"taille":"enorme","favoris":["/contacts","/ancienne","/contacts"]}'),
    ).toEqual({ taille: 'ouvert', favoris: ['/contacts'] })
  })

  it('garde une liste de favoris vide : c’est un choix', () => {
    expect(lireMemoireColonne('{"taille":"reduit","favoris":[]}').favoris).toEqual([])
  })

  it('ne propose pas d’épingler le quotidien ni Réglages', () => {
    const chemins = ENTREES_EPINGLABLES.map((entree) => entree.chemin)
    expect(chemins).not.toContain('/')
    expect(chemins).not.toContain('/taches')
    expect(chemins).not.toContain(ENTREE_REGLAGES.chemin)
    expect(chemins).toHaveLength(15)
  })

  it('a des favoris par défaut qui existent', () => {
    expect(entreesFavorites(FAVORIS_PAR_DEFAUT).map((entree) => entree.libelle)).toEqual([
      'Contacts',
      'Biens et mandats',
      'Carte du secteur',
    ])
  })
})

describe('favoris', () => {
  it('épingle à la suite, retire sans toucher aux autres', () => {
    expect(basculerFavori(['/contacts'], '/journal')).toEqual(['/contacts', '/journal'])
    expect(basculerFavori(['/contacts', '/journal'], '/contacts')).toEqual(['/journal'])
  })

  it('n’épingle pas une page qui n’a pas sa place dans les favoris', () => {
    const favoris = ['/contacts']
    expect(basculerFavori(favoris, '/')).toBe(favoris)
    expect(basculerFavori(favoris, '/reglages')).toBe(favoris)
  })

  it('rend les entrées dans l’ordre où elles ont été épinglées', () => {
    expect(entreesFavorites(['/journal', '/contacts']).map((entree) => entree.chemin)).toEqual([
      '/journal',
      '/contacts',
    ])
  })
})

describe('noms courts et familles', () => {
  it('abrège les noms longs, pas les autres', () => {
    const biens = ENTREES_EPINGLABLES.find((entree) => entree.chemin === '/biens')
    const contacts = ENTREES_EPINGLABLES.find((entree) => entree.chemin === '/contacts')
    expect(biens && nomCourt(biens)).toBe('Biens')
    expect(contacts && nomCourt(contacts)).toBe('Contacts')
  })

  it('donne un nom court et un dessin à chaque famille', () => {
    for (const famille of FAMILLES_NAVIGATION) {
      if (famille.nom === null) continue
      expect(famille.court, famille.nom).toBeTruthy()
      expect(famille.icone, famille.nom).toBeTruthy()
    }
  })

  it('décrit chaque entrée d’une famille', () => {
    for (const entree of ENTREES_EPINGLABLES) {
      expect(entree.description, entree.chemin).toBeTruthy()
    }
  })

  it('trouve la famille de la page en cours', () => {
    const pige = FAMILLES_NAVIGATION[2]?.entrees[3] ?? null
    expect(familleDeLEntree(pige)?.nom).toBe('Prospection')
    expect(familleDeLEntree(FAMILLES_NAVIGATION[0]?.entrees[0] ?? null)).toBeNull()
    expect(familleDeLEntree(ENTREE_REGLAGES)).toBeNull()
    expect(familleDeLEntree(null)).toBeNull()
  })
})
