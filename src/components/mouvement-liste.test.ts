import { describe, expect, it } from 'vitest'
import { mouvementDeListe } from './mouvement-liste'

describe('mouvementDeListe', () => {
  it('ne bouge pas pour les mêmes lignes, une suite ajoutée ou une liste vide', () => {
    expect(mouvementDeListe(['a', 'b'], ['a', 'b']).genre).toBe('rien')
    expect(mouvementDeListe(['a', 'b'], ['a', 'b', 'c']).genre).toBe('rien')
    expect(mouvementDeListe(['a'], []).genre).toBe('rien')
  })

  it('rejoue la cascade pour une liste jamais vue ou entièrement nouvelle', () => {
    expect(mouvementDeListe(null, ['a']).genre).toBe('cascade')
    expect(mouvementDeListe([], ['a']).genre).toBe('cascade')
    expect(mouvementDeListe(['a', 'b'], ['c', 'd']).genre).toBe('cascade')
  })

  it('sépare les lignes restées, arrivées et parties au filtre ou au tri', () => {
    expect(mouvementDeListe(['a', 'b', 'c'], ['c', 'a', 'd'])).toEqual({
      genre: 'reorganiser',
      restees: ['c', 'a'],
      arrivees: ['d'],
      parties: ['b'],
    })
  })
})
