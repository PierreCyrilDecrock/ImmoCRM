import { describe, expect, it } from 'vitest'
import {
  ancreLettre,
  groupesParLettre,
  indexDesLettres,
  indexDesLignes,
  lettreDuNom,
  lettreLue,
  lettreSousLePouce,
  LETTRE_AUTRE,
} from './liste-contacts'

const ligne = (id: string, nom_tri: string) => ({ id, nom_tri })

describe('lettreDuNom', () => {
  it('prend la première lettre du nom de classement, en capitale', () => {
    expect(lettreDuNom('martin camille')).toBe('M')
    expect(lettreDuNom('  essai noa')).toBe('E')
  })

  it('range un nom accentué sous sa lettre sans accent', () => {
    expect(lettreDuNom('émile fictif')).toBe('E')
    expect(lettreDuNom('Œuvre')).toBe(LETTRE_AUTRE)
  })

  it('met à part ce qui ne commence pas par une lettre', () => {
    expect(lettreDuNom('2b immo')).toBe(LETTRE_AUTRE)
    expect(lettreDuNom('')).toBe(LETTRE_AUTRE)
  })
})

describe('lettreLue', () => {
  it('dit la lettre, ou ce que « # » regroupe', () => {
    expect(lettreLue('M')).toBe('M')
    expect(lettreLue(LETTRE_AUTRE)).toBe('Chiffres et autres signes')
  })
})

describe('groupesParLettre', () => {
  it('groupe les lignes d’une même lettre, dans l’ordre de la liste', () => {
    const groupes = groupesParLettre([
      ligne('1', '2b immo'),
      ligne('2', 'aubert lea'),
      ligne('3', 'aznar tom'),
      ligne('4', 'essai noa'),
      ligne('5', 'exemple camille'),
    ])
    expect(groupes.map((groupe) => [groupe.lettre, groupe.lignes.map((l) => l.id)])).toEqual([
      ['#', ['1']],
      ['A', ['2', '3']],
      ['E', ['4', '5']],
    ])
  })

  it('ne déplace jamais une ligne : une lettre qui revient forme un nouveau groupe', () => {
    const groupes = groupesParLettre([ligne('1', 'a'), ligne('2', 'b'), ligne('3', 'a')])
    expect(groupes.map((groupe) => groupe.lettre)).toEqual(['A', 'B', 'A'])
  })

  it('rend une liste vide sans ligne', () => {
    expect(groupesParLettre([])).toEqual([])
  })
})

describe('indexDesLettres', () => {
  // 10 noms : 2 commencent par un chiffre, 3 par A, aucun par B à L, 5 par M.
  const debuts = new Map<string, number>(
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((lettre) => {
      if (lettre === 'A') return [lettre, 2]
      if (lettre <= 'M') return [lettre, 5]
      return [lettre, 10]
    }),
  )

  it('ne garde que les lettres présentes, avec le rang où elles commencent', () => {
    expect(indexDesLettres(10, debuts)).toEqual([
      { lettre: '#', rang: 0 },
      { lettre: 'A', rang: 2 },
      { lettre: 'M', rang: 5 },
    ])
  })

  it('n’a pas de « # » quand aucun nom ne commence par un chiffre', () => {
    const sansChiffre = new Map(debuts)
    sansChiffre.set('A', 0)
    expect(indexDesLettres(10, sansChiffre).map((entree) => entree.lettre)).toEqual(['A', 'M'])
  })

  it('est vide pour une liste vide', () => {
    expect(indexDesLettres(0, new Map())).toEqual([])
  })
})

describe('indexDesLignes', () => {
  it('prend la première ligne de chaque lettre d’une liste toute lue', () => {
    expect(
      indexDesLignes([
        ligne('1', 'aubert'),
        ligne('2', 'aznar'),
        ligne('3', 'martin'),
        ligne('4', 'zola'),
      ]),
    ).toEqual([
      { lettre: 'A', rang: 0 },
      { lettre: 'M', rang: 2 },
      { lettre: 'Z', rang: 3 },
    ])
  })
})

describe('lettreSousLePouce', () => {
  const entrees = [
    { lettre: 'A', rang: 0 },
    { lettre: 'M', rang: 5 },
    { lettre: 'Z', rang: 9 },
  ]

  it('trouve la lettre d’après la position dans la colonne', () => {
    expect(lettreSousLePouce(entrees, 0)?.lettre).toBe('A')
    expect(lettreSousLePouce(entrees, 0.5)?.lettre).toBe('M')
    expect(lettreSousLePouce(entrees, 1)?.lettre).toBe('Z')
  })

  it('reste sur la première ou la dernière lettre quand le pouce dépasse', () => {
    expect(lettreSousLePouce(entrees, -0.3)?.lettre).toBe('A')
    expect(lettreSousLePouce(entrees, 1.4)?.lettre).toBe('Z')
  })

  it('ne trouve rien dans un index vide', () => {
    expect(lettreSousLePouce([], 0.5)).toBeNull()
  })
})

describe('ancreLettre', () => {
  it('donne une ancre propre à chaque lettre', () => {
    expect(ancreLettre('M')).toBe('contacts-lettre-M')
    expect(ancreLettre('#')).toBe('contacts-lettre-autre')
  })
})
