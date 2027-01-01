import { describe, expect, it } from 'vitest'
import { offreEssai, tourEssai } from './transaction-essai'
import {
  auteurSuivant,
  preparerTour,
  resumeOffre,
  resumeTours,
  tourCorrigeable,
  toursDuPlusRecent,
  validiteOffre,
  type BrouillonTour,
} from './tours-offre'

// Jeudi 10 décembre 2026.
const AUJOURDHUI = '2026-12-10'

const offre = offreEssai({ montant: 230000, offre_le: '2026-12-01' })
const t1 = tourEssai({ id: 't1', rang: 1, montant: 230000, tour_le: '2026-12-01' })
const t2 = tourEssai({
  id: 't2',
  rang: 2,
  auteur: 'vendeur',
  montant: 246000,
  tour_le: '2026-12-03',
})
const t3 = tourEssai({ id: 't3', rang: 3, montant: 238000, tour_le: '2026-12-05' })

const saisie = (valeurs: Partial<BrouillonTour> = {}): BrouillonTour => ({
  montant: '242 000',
  le: AUJOURDHUI,
  conditions: '',
  details: '',
  ...valeurs,
})

describe('tours d’une offre', () => {
  it('se lisent du plus récent au plus ancien', () => {
    expect(toursDuPlusRecent([t1, t3, t2]).map((tour) => tour.rang)).toEqual([3, 2, 1])
  })

  it('alternent : le suivant vient de l’autre partie', () => {
    expect(auteurSuivant([t1])).toBe('vendeur')
    expect(auteurSuivant([t2, t1])).toBe('acquereur')
  })

  it('se corrigent le jour de leur saisie, à Paris, tant que l’offre est ouverte', () => {
    // 23 h 30 UTC le 9 : déjà le 10 à Paris.
    const duJour = tourEssai({ created_at: '2026-12-09T23:30:00Z' })
    const veille = tourEssai({ created_at: '2026-12-09T22:30:00Z' })
    expect(tourCorrigeable(offre, duJour, AUJOURDHUI)).toBe(true)
    expect(tourCorrigeable(offre, veille, AUJOURDHUI)).toBe(false)
    expect(tourCorrigeable({ ...offre, etat: 'acceptee' }, duJour, AUJOURDHUI)).toBe(false)
  })
})

describe('preparerTour', () => {
  it('prépare le tour de l’autre partie, sans son rang', () => {
    expect(
      preparerTour(offre, [t3, t2, t1], null, saisie({ details: ' Ferme ' }), AUJOURDHUI),
    ).toEqual({
      ok: true,
      valeurs: { montant: 242000, tour_le: AUJOURDHUI, conditions: '', details: 'Ferme' },
    })
  })

  it('demande un montant lisible et une date entre le dernier tour et aujourd’hui', () => {
    const erreurs = (valeurs: Partial<BrouillonTour>) => {
      const lu = preparerTour(offre, [t3, t2, t1], null, saisie(valeurs), AUJOURDHUI)
      return lu.ok ? [] : Object.keys(lu.erreurs)
    }
    expect(erreurs({ montant: '' })).toEqual(['montant'])
    expect(erreurs({ montant: 'abc' })).toEqual(['montant'])
    expect(erreurs({ le: '2026-12-11' })).toEqual(['le'])
    expect(erreurs({ le: '2026-12-04' })).toEqual(['le'])
    expect(erreurs({ le: '2026-12-05' })).toEqual([])
    expect(erreurs({ details: 'a'.repeat(1001) })).toEqual(['details'])
    expect(erreurs({ conditions: 'a'.repeat(2001) })).toEqual(['conditions'])
  })

  it('refuse un vendeur sous l’offre et un acquéreur au-dessus de la demande', () => {
    expect(preparerTour(offre, [t1], null, saisie({ montant: '229999' }), AUJOURDHUI).ok).toBe(
      false,
    )
    expect(preparerTour(offre, [t1], null, saisie({ montant: '230000' }), AUJOURDHUI).ok).toBe(true)
    expect(preparerTour(offre, [t2, t1], null, saisie({ montant: '246001' }), AUJOURDHUI).ok).toBe(
      false,
    )
    expect(preparerTour(offre, [t2, t1], null, saisie({ montant: '246000' }), AUJOURDHUI).ok).toBe(
      true,
    )
  })

  it('corrige un tour entre ses deux voisins', () => {
    const tours = [t3, t2, t1]
    const corriger = (valeurs: Partial<BrouillonTour>) =>
      preparerTour(offre, tours, t2, saisie({ le: '2026-12-04', ...valeurs }), AUJOURDHUI).ok
    expect(corriger({})).toBe(true)
    expect(corriger({ le: '2026-12-06' })).toBe(false)
    expect(corriger({ le: '2026-11-30' })).toBe(false)
    // Le troisième tour offre 238 000 € : le vendeur demandait au moins autant.
    expect(corriger({ montant: '237000' })).toBe(false)
  })

  it('garde la première offre avant la fin de sa validité', () => {
    const limitee = { ...offre, validite_le: '2026-12-08' }
    const premiere = (le: string) => preparerTour(limitee, [t1], t1, saisie({ le }), AUJOURDHUI).ok
    expect(premiere('2026-12-08')).toBe(true)
    expect(premiere('2026-12-09')).toBe(false)
  })
})

describe('validiteOffre', () => {
  it('ne vaut plus après une nouvelle proposition de l’acquéreur', () => {
    const limitee = { validite_le: '2026-12-08' }
    expect(validiteOffre(limitee, [t1])).toBe('2026-12-08')
    expect(validiteOffre(limitee, [t2, t1])).toBe('2026-12-08')
    expect(validiteOffre(limitee, [t3, t2, t1])).toBeNull()
  })
})

describe('resumeOffre', () => {
  it('donne le dernier montant, son auteur et sa date', () => {
    expect(resumeOffre({ ...offre, validite_le: '2026-12-08' }, [t1])).toBe(
      '230\u202f000 € le 1 décembre 2026 · valable jusqu’au 8 décembre 2026',
    )
    expect(resumeOffre({ ...offre, etat: 'contre_proposition' }, [t2, t1])).toBe(
      '246\u202f000 € demandés par le vendeur le 3 décembre 2026',
    )
    expect(resumeOffre({ ...offre, etat: 'refusee', reponse_le: '2026-12-06' }, [t3, t2, t1])).toBe(
      '238\u202f000 € le 5 décembre 2026 · refusée le 6 décembre 2026',
    )
    expect(resumeOffre({ ...offre, etat: 'acceptee', reponse_le: '2026-12-06' }, [t1])).toBe(
      '230\u202f000 € le 1 décembre 2026 · acceptée le 6 décembre 2026',
    )
  })
})

describe('resumeTours', () => {
  const simple = (texte: string | null) => texte?.replace(/[\u00a0\u202f]/g, ' ')
  const tours = toursDuPlusRecent([t1, t2, t3])

  it('dit le nombre de tours, la durée, le départ et l’arrivée', () => {
    expect(simple(resumeTours({ etat: 'acceptee' }, tours))).toBe(
      '3 tours en 5 jours : parti de 230 000 €, conclu à 238 000 €',
    )
    expect(simple(resumeTours({ etat: 'refusee' }, tours))).toContain('arrêté à 238 000 €')
    expect(simple(resumeTours({ etat: 'contre_proposition' }, tours.slice(1)))).toBe(
      '2 tours en 3 jours : parti de 230 000 €, maintenant à 246 000 €',
    )
  })

  it('le même jour, ou un seul tour', () => {
    expect(resumeTours({ etat: 'en_cours' }, [{ ...t2, tour_le: t1.tour_le }, t1])).toMatch(
      /^2 tours le même jour : /,
    )
    expect(resumeTours({ etat: 'en_cours' }, [t1])).toBeNull()
  })
})
