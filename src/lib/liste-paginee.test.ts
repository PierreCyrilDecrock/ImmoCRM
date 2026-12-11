import { describe, expect, it } from 'vitest'
import { LECTURE_MAX, tailleJusqua } from './liste-paginee'

describe('tailleJusqua', () => {
  it('lit des pages entières jusqu’à la ligne voulue', () => {
    // 50 lues, la ligne de rang 120 : il en manque 71, soit deux pages.
    expect(tailleJusqua(120, 50, 50)).toBe(100)
  })

  it('lit au moins une page, même si la ligne est déjà lue', () => {
    expect(tailleJusqua(10, 50, 50)).toBe(50)
  })

  it('ne demande jamais plus que ce que la base rend', () => {
    expect(tailleJusqua(30_000, 50, 50)).toBe(LECTURE_MAX)
  })
})
