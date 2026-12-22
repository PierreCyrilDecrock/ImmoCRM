import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { COURBES, deDepart, delaiCascade, DUREES, mouvementReduit } from './mouvement'

describe('mouvement', () => {
  it('a les mêmes durées et courbes qu’en CSS', () => {
    const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
    for (const [nom, duree] of Object.entries(DUREES)) {
      expect(css).toContain(`--duree-${nom}: ${duree}ms;`)
    }
    for (const [nom, courbe] of Object.entries(COURBES)) {
      expect(css).toContain(`--courbe-${nom}: ${courbe};`)
    }
  })

  it('décale les huit premières lignes de 30 ms', () => {
    expect([0, 1, 7, 8, 40].map(delaiCascade)).toEqual([0, 30, 210, 210, 210])
  })

  it('ramène un élément à sa place de départ', () => {
    const avant = { left: 10, top: 100, width: 40, height: 20 }
    const apres = { left: 30, top: 50, width: 80, height: 40 }
    expect(deDepart(avant, apres)).toBe('translate(-20px, 50px) scale(0.5, 0.5)')
    expect(deDepart(avant, { ...apres, width: 400 }, 'hauteur')).toBe(
      'translate(-20px, 50px) scale(0.5, 0.5)',
    )
  })

  it('n’anime rien hors d’un navigateur', () => {
    expect(mouvementReduit()).toBe(true)
  })
})
