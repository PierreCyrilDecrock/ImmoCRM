import { describe, expect, it } from 'vitest'
import { ignorerDessinTardif } from './dessin-garde'

/** Une toile comme celle de Leaflet : le dessin s’appuie sur `_ctx`, retiré avec la carte. */
function fausseToile() {
  return {
    _ctx: {} as object | undefined,
    dessins: 0,
    _redraw() {
      if (this._ctx === undefined) throw new TypeError('toile déjà détruite')
      this.dessins += 1
    },
  }
}

describe('ignorerDessinTardif', () => {
  it('laisse dessiner tant que la carte est là', () => {
    const toile = ignorerDessinTardif(fausseToile())
    toile._redraw()
    expect(toile.dessins).toBe(1)
  })

  it('ignore le dessin demandé après le retrait de la carte', () => {
    const toile = ignorerDessinTardif(fausseToile())
    toile._ctx = undefined
    expect(() => toile._redraw()).not.toThrow()
    expect(toile.dessins).toBe(0)
  })
})
