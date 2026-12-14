import { describe, expect, it } from 'vitest'
import { ENTREES_NAVIGATION } from '../../lib/navigation'
import {
  detailBien,
  detailContact,
  estUnTelephone,
  pagesTrouvees,
  PAGES_ALLER_A,
  rangSuivant,
} from './palette'

describe('pages de « Aller à »', () => {
  it('reprend toutes les pages de la navigation, plus Composants', () => {
    for (const entree of ENTREES_NAVIGATION) {
      expect(PAGES_ALLER_A.some((page) => page.chemin === entree.chemin)).toBe(true)
    }
    expect(PAGES_ALLER_A.some((page) => page.chemin === '/composants')).toBe(true)
  })

  it('« revue » mène d’abord à la revue du vendredi', () => {
    const pages = pagesTrouvees('revue')
    expect(pages[0]?.chemin).toBe('/revue')
    expect(pages.map((page) => page.chemin)).toContain('/revue/passees')
  })

  it('cherche sans accent ni majuscule, et par mots-clés', () => {
    expect(pagesTrouvees('TACHES')[0]?.chemin).toBe('/taches')
    expect(pagesTrouvees('réglages')[0]?.chemin).toBe('/reglages')
    expect(pagesTrouvees('frais')[0]?.chemin).toBe('/finances')
    expect(pagesTrouvees('depenses')[0]?.chemin).toBe('/finances')
    expect(pagesTrouvees('composants')[0]?.chemin).toBe('/composants')
  })

  it('met devant la page dont le nom commence par la saisie', () => {
    // « Agenda du téléphone » commence par « agenda » ; Tâches et agenda le contient seulement.
    const pages = pagesTrouvees('agenda')
    expect(pages[0]?.chemin).toBe('/reglages/agenda')
    expect(pages.map((page) => page.chemin)).toContain('/taches')
  })

  it('exige chaque mot tapé, et se borne', () => {
    expect(pagesTrouvees('revue vendredi')[0]?.chemin).toBe('/revue')
    expect(pagesTrouvees('revue zzz')).toEqual([])
    expect(pagesTrouvees('')).toEqual([])
    expect(pagesTrouvees('   ')).toEqual([])
    expect(pagesTrouvees('e').length).toBeLessThanOrEqual(4)
    expect(pagesTrouvees('e', PAGES_ALLER_A, 2)).toHaveLength(2)
  })
})

describe('estUnTelephone', () => {
  it('reconnaît un morceau de numéro', () => {
    expect(estUnTelephone('06 12')).toBe(true)
    expect(estUnTelephone('06.12.34')).toBe(true)
    expect(estUnTelephone('+33 6 12')).toBe(true)
    expect(estUnTelephone('0612')).toBe(true)
  })

  it('laisse passer une adresse', () => {
    expect(estUnTelephone('12 rue des Lilas')).toBe(false)
    expect(estUnTelephone('lilas')).toBe(false)
    expect(estUnTelephone('35000')).toBe(false)
    expect(estUnTelephone('')).toBe(false)
  })
})

describe('lignes de détail', () => {
  it('dit le téléphone, le rôle et la température d’un contact', () => {
    expect(
      detailContact({ telephones: ['+33639984578'], roles: ['vendeur'], temperature: 'chaud' }),
    ).toBe('06 39 98 45 78 · vendeur · chaud')
  })

  it('saute ce qui manque', () => {
    expect(detailContact({ telephones: [], roles: [], temperature: null })).toBe('')
    expect(detailContact({ telephones: [], roles: [], temperature: 'tiede' })).toBe('tiède')
  })

  it('dit le statut et le prix d’un bien', () => {
    expect(detailBien({ statut: 'en_mandat', prix: 289000 })).toMatch(/^En mandat · 289\s000\s€$/)
    expect(detailBien({ statut: 'repere', prix: null })).toBe('Repéré')
  })
})

describe('rangSuivant', () => {
  it('descend et remonte en repartant de l’autre bout', () => {
    expect(rangSuivant(0, 3, 1)).toBe(1)
    expect(rangSuivant(2, 3, 1)).toBe(0)
    expect(rangSuivant(0, 3, -1)).toBe(2)
  })

  it('part du haut ou du bas sans ligne choisie, et rend -1 sans ligne', () => {
    expect(rangSuivant(-1, 3, 1)).toBe(0)
    expect(rangSuivant(-1, 3, -1)).toBe(2)
    expect(rangSuivant(0, 0, 1)).toBe(-1)
  })
})
