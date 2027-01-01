import { describe, expect, it } from 'vitest'
import { ligneEssai } from './ligne-essai'
import { versionsRecherche } from './recherche'

const AUJOURDHUI = '2027-06-18'
const lisible = (texte: string | undefined) => texte?.replace(/\s/g, ' ')
const budget = (min: number | null, max: number | null) => ({ budget_min: min, budget_max: max })

const DEPART = [
  ligneEssai('2027-03-10', 'budget', budget(null, null), budget(230000, 250000)),
  ligneEssai('2027-03-10', 'surface_min', null, 80),
  ligneEssai('2027-03-10', 'secteurs', [], ['Centre']),
  ligneEssai('2027-03-10', 'urgence', null, 'trois_six_mois'),
]
const ASSOUPLIE = [
  ligneEssai('2027-05-03', 'budget', budget(230000, 250000), budget(260000, 280000)),
  ligneEssai('2027-05-03', 'surface_min', 80, 70),
  ligneEssai('2027-05-03', 'secteurs', ['Centre'], ['Centre', 'Gare']),
  ligneEssai('2027-05-03', 'urgence', 'trois_six_mois', 'moins_3_mois'),
]

describe('versionsRecherche', () => {
  it('résume ce qui s’est assoupli, puis donne chaque version', () => {
    const versions = versionsRecherche([...DEPART, ...ASSOUPLIE], AUJOURDHUI)
    expect(lisible(versions?.resume)).toBe(
      'Assouplie le 3 mai : budget + 30 000 €, 10 m² de moins, un secteur ajouté',
    )
    expect(versions?.suite.map(({ texte }) => lisible(texte))).toEqual([
      'Budget : 230 000 € à 250 000 €, puis 260 000 € à 280 000 €',
      'Surface minimale : 80 m², puis 70 m²',
      'Secteurs : Centre, puis Centre, Gare',
      'Urgence : 3 à 6 mois, puis moins de 3 mois',
      'Première recherche',
    ])
    expect(versions?.suite[0]?.valeur).toBe('+ 12 %')
    expect(lisible(versions?.suite[4]?.detail)).toBe(
      'Budget : 230 000 € à 250 000 € · Surface minimale : 80 m² · Secteurs : Centre · Urgence : 3 à 6 mois',
    )
  })

  it('ne compte pas comme un changement un critère rempli pour la première fois', () => {
    expect(versionsRecherche(DEPART, AUJOURDHUI)).toBeNull()
    expect(versionsRecherche([], AUJOURDHUI)).toBeNull()
  })

  it('reconnaît une recherche resserrée, et un mélange des deux', () => {
    const plusGrand = ligneEssai('2027-05-10', 'pieces_min', 3, 4)
    expect(versionsRecherche([plusGrand], AUJOURDHUI)?.resume).toBe(
      'Resserrée le 10 mai : 1 pièce de plus',
    )
    const plusCher = ligneEssai('2027-05-10', 'budget', budget(null, 200000), budget(null, 210000))
    expect(lisible(versionsRecherche([plusGrand, plusCher], AUJOURDHUI)?.resume)).toBe(
      'Changée le 10 mai : budget + 10 000 €, 1 pièce de plus',
    )
  })

  it('compte les versions quand il y en a plusieurs', () => {
    const suite = ligneEssai('2027-06-01', 'surface_min', 70, 60)
    expect(versionsRecherche([...ASSOUPLIE, suite], AUJOURDHUI)?.resume).toMatch(
      /^Changée 2 fois\. Assouplie le 1 juin : 10 m² de moins$/,
    )
  })
})
