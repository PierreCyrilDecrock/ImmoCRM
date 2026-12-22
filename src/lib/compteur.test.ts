import { describe, expect, it } from 'vitest'
import { chiffreA } from './compteur'

describe('chiffreA', () => {
  it('monte de zéro à la valeur en gardant le format', () => {
    expect(chiffreA('248', 0)).toBe('0')
    expect(chiffreA('248', 0.5)).toBe('124')
    expect(chiffreA('42\u202f500 €', 0.5)).toBe('21\u202f250 €')
    expect(chiffreA('3,5 %', 0.5)).toBe('1,8 %')
  })

  it('rend le texte tel quel à la fin ou sans nombre', () => {
    expect(chiffreA('42 500 €', 1)).toBe('42 500 €')
    expect(chiffreA('—', 0.3)).toBe('—')
  })
})
