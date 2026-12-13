import { describe, expect, it } from 'vitest'
import {
  centimesEnSaisie,
  formaterCentimes,
  formaterKilometres,
  lireCentimes,
  lireKilometres,
  sommeKilometres,
} from './montants'

describe('montants', () => {
  it('lit les euros saisis en centimes', () => {
    expect(lireCentimes('12,50')).toBe(1250)
    expect(lireCentimes('12.5')).toBe(1250)
    expect(lireCentimes('1 200 €')).toBe(120000)
    expect(lireCentimes('')).toBeNull()
    expect(lireCentimes('0')).toBe('invalide')
    expect(lireCentimes('12,555')).toBe('invalide')
    expect(lireCentimes('douze')).toBe('invalide')
    expect(lireCentimes('2000000')).toBe('invalide')
  })

  it('remet les centimes en saisie et les écrit en euros', () => {
    expect(centimesEnSaisie(1250)).toBe('12,50')
    expect(centimesEnSaisie(1205)).toBe('12,05')
    expect(centimesEnSaisie(4500)).toBe('45')
    expect(formaterCentimes(123450).replace(/\s/g, ' ')).toBe('1 234,50 €')
  })

  it('lit et additionne les kilomètres', () => {
    expect(lireKilometres('23,4')).toBe(23.4)
    expect(lireKilometres('12 km')).toBe(12)
    expect(lireKilometres('0')).toBe('invalide')
    expect(lireKilometres('6000')).toBe('invalide')
    expect(lireKilometres('')).toBeNull()
    expect(sommeKilometres([0.1, 0.2, 10])).toBe(10.3)
    expect(formaterKilometres(1234.5).replace(/\s/g, ' ')).toBe('1 234,5 km')
  })
})
