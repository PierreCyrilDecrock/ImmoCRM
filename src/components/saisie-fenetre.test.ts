import { describe, expect, it } from 'vitest'
import { champDeSaisie, saisiePerdable } from './saisie-fenetre'

describe('champDeSaisie', () => {
  it('retient ce qu’on tape : texte, nombre, date, texte long', () => {
    for (const type of ['text', 'tel', 'email', 'number', 'date', 'time', 'url']) {
      expect(champDeSaisie({ tagName: 'INPUT', type })).toBe(true)
    }
    expect(champDeSaisie({ tagName: 'TEXTAREA', type: 'textarea' })).toBe(true)
  })

  it('ignore les recherches, les cases à cocher et les fichiers', () => {
    for (const type of ['search', 'checkbox', 'radio', 'file', 'range']) {
      expect(champDeSaisie({ tagName: 'INPUT', type })).toBe(false)
    }
    expect(champDeSaisie({ tagName: 'BUTTON', type: 'button' })).toBe(false)
  })
})

describe('saisiePerdable', () => {
  it('rien à perdre sans saisie, ou quand les champs sont vides', () => {
    expect(saisiePerdable([])).toBe(false)
    expect(saisiePerdable([{ value: '', isConnected: true }])).toBe(false)
  })

  it('un champ rempli, ou parti avec une étape précédente, se perdrait', () => {
    expect(saisiePerdable([{ value: 'Rappeler jeudi', isConnected: true }])).toBe(true)
    expect(saisiePerdable([{ value: '', isConnected: false }])).toBe(true)
  })
})
