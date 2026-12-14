import { describe, expect, it } from 'vitest'
import {
  adresseListe,
  conditionsContacts,
  FILTRES_VIDES,
  lireFiltres,
  listeRestreinte,
  nombreFiltres,
  pageDeLAdresse,
  parametresAvecPage,
  triApplique,
  type FiltresContacts,
} from './filtres'

const FILTRES: FiltresContacts = {
  recherche: 'Camille 06 39',
  role: 'vendeur',
  etiquette: 'investisseur',
  source: 'pige',
  temperature: 'chaud',
  tri: 'dernier_echange',
}

describe('nombreFiltres et listeRestreinte', () => {
  it('comptent les filtres choisis, sans la recherche ni le tri', () => {
    expect(nombreFiltres(FILTRES_VIDES)).toBe(0)
    expect(nombreFiltres(FILTRES)).toBe(4)
    expect(nombreFiltres({ ...FILTRES_VIDES, recherche: 'camille' })).toBe(0)
    expect(nombreFiltres({ ...FILTRES_VIDES, tri: 'nom' })).toBe(0)
  })

  it('disent si la liste est restreinte', () => {
    expect(listeRestreinte(FILTRES_VIDES)).toBe(false)
    expect(listeRestreinte({ ...FILTRES_VIDES, recherche: '   ' })).toBe(false)
    expect(listeRestreinte({ ...FILTRES_VIDES, recherche: 'camille' })).toBe(true)
    expect(listeRestreinte({ ...FILTRES_VIDES, temperature: 'froid' })).toBe(true)
  })
})

describe('conditionsContacts', () => {
  it('ne pose aucune condition sans recherche ni filtre', () => {
    expect(conditionsContacts(FILTRES_VIDES)).toEqual([])
    expect(conditionsContacts(FILTRES_VIDES, 'archives')).toEqual([])
  })

  it('combine chaque mot cherché, chaque filtre et l’onglet', () => {
    expect(conditionsContacts(FILTRES, 'sans_action')).toEqual([
      { colonne: 'recherche', genre: 'contient', valeur: 'camille' },
      { colonne: 'recherche', genre: 'contient', valeur: '0639' },
      { colonne: 'roles', genre: 'comprend', valeur: ['vendeur'] },
      { colonne: 'etiquettes', genre: 'comprend', valeur: ['investisseur'] },
      { colonne: 'source', genre: 'egal', valeur: 'pige' },
      { colonne: 'temperature', genre: 'egal', valeur: 'chaud' },
      { colonne: 'prochaine_action_le', genre: 'vide' },
    ])
  })

  it('ne garde que les fiches sans prochaine action dans cet onglet', () => {
    expect(conditionsContacts(FILTRES_VIDES, 'sans_action')).toEqual([
      { colonne: 'prochaine_action_le', genre: 'vide' },
    ])
  })

  it('trouve un numéro écrit en morceaux, « 0612 45 78 90 »', () => {
    expect(conditionsContacts({ ...FILTRES_VIDES, recherche: '0612 45 78 90' })).toEqual([
      { colonne: 'recherche', genre: 'contient', valeur: '0612457890' },
    ])
  })
})

describe('triApplique', () => {
  it('garde l’ordre choisi sur ordinateur', () => {
    expect(triApplique('prochaine_action', 'tous', true)).toBe('prochaine_action')
    expect(triApplique('dernier_echange', 'archives', true)).toBe('dernier_echange')
    expect(triApplique('dernier_echange', 'sans_action', true)).toBe('dernier_echange')
  })

  it('reste de A à Z au téléphone et à la tablette', () => {
    expect(triApplique('prochaine_action', 'tous', false)).toBe('nom')
    expect(triApplique('dernier_echange', 'tous', false)).toBe('nom')
  })

  it('range par nom l’onglet Sans prochaine action trié par prochaine action', () => {
    expect(triApplique('prochaine_action', 'sans_action', true)).toBe('nom')
  })
})

describe('page de l’adresse', () => {
  it('lit la page, la première par défaut', () => {
    expect(pageDeLAdresse(null)).toBe(1)
    expect(pageDeLAdresse('3')).toBe(3)
    expect(pageDeLAdresse('0')).toBe(1)
    expect(pageDeLAdresse('-2')).toBe(1)
    expect(pageDeLAdresse('deux')).toBe(1)
    expect(pageDeLAdresse('9999999999')).toBe(1)
  })

  it('écrit la page sans perdre l’onglet, et n’écrit pas la première', () => {
    const avant = new URLSearchParams('onglet=archives&page=4')
    expect(parametresAvecPage(avant, 2).toString()).toBe('onglet=archives&page=2')
    expect(parametresAvecPage(avant, 1).toString()).toBe('onglet=archives')
    expect(avant.toString()).toBe('onglet=archives&page=4')
  })

  it('garde l’adresse de la liste pour le retour de la fiche', () => {
    expect(adresseListe('')).toBe('/contacts')
    expect(adresseListe('?page=3')).toBe('/contacts?page=3')
    expect(adresseListe('?onglet=sans_action&page=2&autre=x')).toBe(
      '/contacts?onglet=sans_action&page=2',
    )
    expect(adresseListe('?onglet=pirate&page=1')).toBe('/contacts')
  })
})

describe('lireFiltres', () => {
  it('relit ce qui a été mis en mémoire', () => {
    expect(lireFiltres(JSON.stringify(FILTRES))).toEqual(FILTRES)
  })

  it('repart de zéro si la mémoire est vide ou illisible', () => {
    expect(lireFiltres(null)).toEqual(FILTRES_VIDES)
    expect(lireFiltres('pas du JSON')).toEqual(FILTRES_VIDES)
    expect(lireFiltres('42')).toEqual(FILTRES_VIDES)
  })

  it('ignore une valeur inconnue sans perdre les autres', () => {
    const memoire = JSON.stringify({ ...FILTRES, role: 'pirate', source: 12, tri: 'hasard' })
    expect(lireFiltres(memoire)).toEqual({
      ...FILTRES,
      role: '',
      source: '',
      tri: FILTRES_VIDES.tri,
    })
  })

  it('relit une mémoire d’avant l’étape H.7 (avec la vue, sans le tri)', () => {
    const ancienne = JSON.stringify({ ...FILTRES_VIDES, tri: undefined, sansAction: true })
    expect(lireFiltres(ancienne)).toEqual(FILTRES_VIDES)
  })
})
