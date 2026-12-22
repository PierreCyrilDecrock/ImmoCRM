import { describe, expect, it } from 'vitest'
import { changementDeListe } from './changement-liste'

describe('changementDeListe', () => {
  it('ne dit rien quand la liste ne change pas ou change entièrement', () => {
    expect(changementDeListe(['a', 'b'], ['a', 'b'])).toBeNull()
    expect(changementDeListe([], ['a'])).toBeNull()
    expect(changementDeListe(['a', 'b'], ['c', 'd'])).toBeNull()
  })

  it('sépare les lignes restées, arrivées et parties', () => {
    expect(changementDeListe(['a', 'b', 'c'], ['c', 'a', 'd'])).toEqual({
      restees: ['c', 'a'],
      arrivees: ['d'],
      parties: ['b'],
    })
  })
})
