import { describe, expect, it } from 'vitest'
import {
  calculerChaine,
  effortDuCalcul,
  etapesCalcul,
  formaterTaux,
  formaterVolume,
  jourDesTauxReels,
  phraseEcart,
  tauxReel,
  tauxReels,
  tauxReelsDisponibles,
  type Parametres,
} from './calcul'

/** L'exemple de la recette : 60 000 €, 6 000 € par vente, 10 %, 40 %, 50 %. */
const EXEMPLE: Parametres = {
  honorairesVises: 60_000,
  honoraireMoyen: 6_000,
  taux: { contactsEstimations: 10, estimationsMandats: 40, mandatsVentes: 50 },
}

describe('calculerChaine', () => {
  it('remonte le pipeline depuis l’objectif annuel', () => {
    const chaine = calculerChaine(EXEMPLE)
    expect(chaine).not.toBeNull()
    if (chaine === null) return
    // 60 000 ÷ 6 000 = 10 ventes ; 10 ÷ 50 % = 20 mandats ; 20 ÷ 40 % = 50 estimations ;
    // 50 ÷ 10 % = 500 nouveaux contacts.
    expect(chaine.ventes.an).toBe(10)
    expect(chaine.mandats.an).toBe(20)
    expect(chaine.estimations.an).toBe(50)
    expect(chaine.contacts.an).toBe(500)
  })

  it('donne les volumes par mois (÷ 12) et par semaine (÷ 52)', () => {
    const chaine = calculerChaine(EXEMPLE)
    if (chaine === null) throw new Error('calcul impossible')
    expect(chaine.contacts.mois).toBeCloseTo(41.67, 2)
    expect(chaine.contacts.semaine).toBeCloseTo(9.62, 2)
    expect(chaine.estimations.semaine).toBeCloseTo(0.96, 2)
    expect(chaine.ventes.mois).toBeCloseTo(0.83, 2)
    expect(formaterVolume(chaine.contacts.semaine)).toBe('9,6')
    expect(formaterVolume(chaine.estimations.semaine)).toBe('1')
    expect(formaterVolume(chaine.contacts.mois)).toBe('41,7')
  })

  it('arrondit chaque étage au nombre entier supérieur, et part de ce nombre', () => {
    const chaine = calculerChaine({
      honorairesVises: 50_000,
      honoraireMoyen: 7_000,
      taux: { contactsEstimations: 12, estimationsMandats: 35, mandatsVentes: 60 },
    })
    // 50 000 ÷ 7 000 = 7,14 → 8 ventes ; 8 ÷ 60 % = 13,3 → 14 mandats ;
    // 14 ÷ 35 % = 40 estimations ; 40 ÷ 12 % = 333,3 → 334 contacts.
    expect(chaine?.ventes.an).toBe(8)
    expect(chaine?.mandats.an).toBe(14)
    expect(chaine?.estimations.an).toBe(40)
    expect(chaine?.contacts.an).toBe(334)
  })

  it('ne gonfle pas un résultat exact à cause des virgules', () => {
    // 20 ÷ 0,4 vaut 50 tout rond : pas 51.
    const chaine = calculerChaine({
      ...EXEMPLE,
      taux: { contactsEstimations: 30, estimationsMandats: 40, mandatsVentes: 50 },
    })
    expect(chaine?.estimations.an).toBe(50)
    // 50 ÷ 30 % = 166,7 → 167.
    expect(chaine?.contacts.an).toBe(167)
  })

  it('met à jour toute la chaîne quand un taux change', () => {
    const avant = calculerChaine(EXEMPLE)
    const apres = calculerChaine({ ...EXEMPLE, taux: { ...EXEMPLE.taux, mandatsVentes: 25 } })
    expect(avant?.ventes.an).toBe(10)
    expect(apres?.ventes.an).toBe(10)
    // Deux fois moins de mandats vendus : deux fois plus de mandats, d'estimations, de contacts.
    expect(apres?.mandats.an).toBe(40)
    expect(apres?.estimations.an).toBe(100)
    expect(apres?.contacts.an).toBe(1000)
  })

  it('met à jour toute la chaîne quand l’objectif ou l’honoraire moyen change', () => {
    const chaine = calculerChaine({ ...EXEMPLE, honoraireMoyen: 5_000 })
    expect(chaine?.ventes.an).toBe(12)
    expect(chaine?.mandats.an).toBe(24)
    expect(chaine?.estimations.an).toBe(60)
    expect(chaine?.contacts.an).toBe(600)
  })

  it('accepte un taux de 100 %', () => {
    const chaine = calculerChaine({
      ...EXEMPLE,
      taux: { contactsEstimations: 100, estimationsMandats: 100, mandatsVentes: 100 },
    })
    expect(chaine?.contacts.an).toBe(10)
  })

  it('refuse le calcul sans montant ou avec un taux nul ou au-delà de 100 %', () => {
    expect(calculerChaine({ ...EXEMPLE, honorairesVises: 0 })).toBeNull()
    expect(calculerChaine({ ...EXEMPLE, honoraireMoyen: 0 })).toBeNull()
    expect(calculerChaine({ ...EXEMPLE, taux: { ...EXEMPLE.taux, mandatsVentes: 0 } })).toBeNull()
    expect(
      calculerChaine({ ...EXEMPLE, taux: { ...EXEMPLE.taux, contactsEstimations: 120 } }),
    ).toBeNull()
    expect(calculerChaine({ ...EXEMPLE, honorairesVises: Number.NaN })).toBeNull()
  })
})

describe('etapesCalcul', () => {
  it('écrit le calcul pas à pas, à refaire à la main', () => {
    const chaine = calculerChaine(EXEMPLE)
    if (chaine === null) throw new Error('calcul impossible')
    expect(etapesCalcul(EXEMPLE, chaine)).toEqual([
      '60 000 € ÷ 6 000 € par vente = 10 ventes',
      '10 ventes ÷ 50 % = 20 mandats',
      '20 mandats ÷ 40 % = 50 estimations',
      '50 estimations ÷ 10 % = 500 nouveaux contacts',
    ])
  })

  it('accorde au singulier', () => {
    const parametres = {
      honorairesVises: 5_000,
      honoraireMoyen: 6_000,
      taux: { contactsEstimations: 100, estimationsMandats: 100, mandatsVentes: 100 },
    }
    const chaine = calculerChaine(parametres)
    if (chaine === null) throw new Error('calcul impossible')
    expect(etapesCalcul(parametres, chaine)[3]).toBe('1 estimation ÷ 100 % = 1 nouveau contact')
  })
})

describe('effortDuCalcul', () => {
  it('arrondit au-dessus l’effort hebdomadaire demandé', () => {
    const chaine = calculerChaine(EXEMPLE)
    if (chaine === null) throw new Error('calcul impossible')
    expect(effortDuCalcul(chaine)).toEqual({ contacts: 10, estimations: 1 })
  })
})

describe('formaterTaux', () => {
  it('écrit un pourcentage à une décimale au plus', () => {
    expect(formaterTaux(10)).toBe('10 %')
    expect(formaterTaux(12.5)).toBe('12,5 %')
    expect(formaterTaux(33.333)).toBe('33,3 %')
  })
})

describe('taux réels', () => {
  it('attend trois mois après la première fiche', () => {
    expect(jourDesTauxReels(null)).toBeNull()
    expect(jourDesTauxReels('2026-09-15')).toBe('2026-12-15')
    expect(tauxReelsDisponibles(null, '2026-12-11')).toBe(false)
    expect(tauxReelsDisponibles('2026-09-15', '2026-12-14')).toBe(false)
    expect(tauxReelsDisponibles('2026-09-15', '2026-12-15')).toBe(true)
    expect(tauxReelsDisponibles('2025-01-02', '2026-12-11')).toBe(true)
  })

  it('calcule chaque taux à une décimale, aval ÷ amont', () => {
    expect(tauxReel(420, 38)).toBe(9)
    expect(tauxReel(38, 15)).toBe(39.5)
    expect(tauxReel(3, 1)).toBe(33.3)
  })

  it('ne propose pas un taux sans amont ou sans aval, et plafonne à 100 %', () => {
    expect(tauxReel(0, 5)).toBeNull()
    expect(tauxReel(12, 0)).toBeNull()
    expect(tauxReel(4, 6)).toBe(100)
  })

  it('donne les trois taux de la période', () => {
    expect(
      tauxReels({
        premiereDonnee: '2026-01-10',
        debut: '2026-01-10',
        fin: '2026-12-11',
        contacts: 420,
        estimations: 38,
        mandats: 15,
        ventes: 0,
      }),
    ).toEqual({ contactsEstimations: 9, estimationsMandats: 39.5, mandatsVentes: null })
  })

  it('dit l’écart avec le taux saisi, en points', () => {
    expect(phraseEcart(10, 10)).toBe('identique')
    expect(phraseEcart(10, 9)).toBe('−1 point')
    expect(phraseEcart(40, 42.5)).toBe('+2,5 points')
    expect(phraseEcart(50, 48.5)).toBe('−1,5 point')
  })
})
