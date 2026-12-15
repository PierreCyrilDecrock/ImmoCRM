import { describe, expect, it } from 'vitest'
import { ENTREE_REGLAGES, FAMILLES_NAVIGATION } from './navigation'
import {
  GROUPES_REPLIABLES,
  REPLIS_PAR_DEFAUT,
  basculerRepli,
  familleDeLEntree,
  lireReplis,
  ouvrirRepli,
  replierZone,
} from './navigation-repli'

describe('zones repliables de la colonne', () => {
  it('compte les quatre familles et les fiches récentes', () => {
    expect(GROUPES_REPLIABLES).toEqual([
      'Portefeuille',
      'Prospection',
      'Pilotage',
      'Mon activité',
      'Consultés récemment',
    ])
  })

  it('replie Prospection, Pilotage et Mon activité tant que rien n’est gardé', () => {
    expect(lireReplis(null)).toEqual(['Prospection', 'Pilotage', 'Mon activité'])
    expect(lireReplis('pas du json')).toBe(REPLIS_PAR_DEFAUT)
    expect(lireReplis('{"a":1}')).toBe(REPLIS_PAR_DEFAUT)
  })

  it('relit ce qui est gardé, sans les noms inconnus', () => {
    expect(lireReplis('[]')).toEqual([])
    expect(lireReplis('["Pilotage","Ancienne famille","Portefeuille"]')).toEqual([
      'Portefeuille',
      'Pilotage',
    ])
  })

  it('bascule une zone, dans l’ordre de la colonne', () => {
    expect(basculerRepli(['Pilotage'], 'Portefeuille')).toEqual(['Portefeuille', 'Pilotage'])
    expect(basculerRepli(['Portefeuille', 'Pilotage'], 'Portefeuille')).toEqual(['Pilotage'])
  })

  it('ouvre une zone repliée, et rend la même liste si elle est déjà ouverte', () => {
    expect(ouvrirRepli(['Prospection', 'Pilotage'], 'Pilotage')).toEqual(['Prospection'])
    const replis = ['Prospection']
    expect(ouvrirRepli(replis, 'Pilotage')).toBe(replis)
  })

  it('replie une zone ouverte, et rend la même liste si elle l’est déjà', () => {
    expect(replierZone(['Pilotage'], 'Prospection')).toEqual(['Prospection', 'Pilotage'])
    const replis = ['Pilotage']
    expect(replierZone(replis, 'Pilotage')).toBe(replis)
  })

  it('trouve la famille de la page en cours', () => {
    const pige = FAMILLES_NAVIGATION[2]?.entrees[3] ?? null
    expect(familleDeLEntree(pige)).toBe('Prospection')
    expect(familleDeLEntree(FAMILLES_NAVIGATION[0]?.entrees[0] ?? null)).toBeNull()
    expect(familleDeLEntree(ENTREE_REGLAGES)).toBeNull()
    expect(familleDeLEntree(null)).toBeNull()
  })
})
