import { describe, expect, it } from 'vitest'
import { dossier } from '../tableau-de-bord/jeu-pilotage-essai'
import { commissionDe } from './commissions'
import {
  ecartDesCommissions,
  ecartSigne,
  moisDuTableau,
  partsCategories,
  ventesSansMontant,
} from './ecran-finances'
import { synthese } from './synthese'
import { preparerTrajet, brouillonTrajet } from './trajets'

/** Jeu fictif : adresses inventées. */
const encaisseeMoins = commissionDe(
  dossier('vente', {
    id: 'v1',
    titre: '1 rue de l’Exemple',
    etat: 'vendue',
    honoraires: 9000,
    part: 7000,
    encaisseLe: '2026-03-20',
    encaisse: 5800,
  }),
)
const encaisseeJuste = commissionDe(
  dossier('vente', { id: 'v2', etat: 'vendue', part: 4000, encaisseLe: '2026-05-10' }),
)
const encaisseePlus = commissionDe(
  dossier('vente', {
    id: 'v3',
    etat: 'vendue',
    part: 3000,
    encaisseLe: '2026-06-10',
    encaisse: 3500,
  }),
)
const sansMontant = commissionDe(dossier('vente', { id: 'v4', etat: 'en_cours', part: null }))

const euros = (n: number) => `${n} €`

describe('écran Commissions et frais', () => {
  it('écrit un écart signé', () => {
    expect(ecartSigne(-1200, euros)).toBe('−1200 €')
    expect(ecartSigne(500, euros)).toBe('+500 €')
    expect(ecartSigne(0, euros)).toBe('0 €')
  })

  it('nomme la vente quand un seul écart existe', () => {
    expect(ecartDesCommissions([encaisseeMoins, encaisseeJuste, sansMontant])).toEqual({
      montant: -1200,
      ou: 'sur la vente 1 rue de l’Exemple',
    })
  })

  it('compte les ventes quand plusieurs écarts existent, et rien sans écart', () => {
    expect(ecartDesCommissions([encaisseeMoins, encaisseePlus])).toEqual({
      montant: -700,
      ou: 'sur 2 ventes',
    })
    expect(ecartDesCommissions([encaisseeJuste, sansMontant])).toBeNull()
  })

  it('compte les ventes aux honoraires à préciser', () => {
    expect(ventesSansMontant([encaisseeMoins, sansMontant])).toBe(1)
  })

  it('range les frais par catégorie, la plus lourde d’abord, avec leur part', () => {
    const { parCategorie } = synthese(
      2026,
      [],
      [
        { depense_le: '2026-02-01', montant: 3000, categorie: 'formation' },
        { depense_le: '2026-02-02', montant: 9000, categorie: 'deplacements' },
      ],
      [],
    )
    const parts = partsCategories(parCategorie)
    expect(parts.map((p) => [p.categorie, p.part])).toEqual([
      ['deplacements', 75],
      ['formation', 25],
    ])
    expect(partsCategories(synthese(2026, [], [], []).parCategorie)).toEqual([])
  })

  it('montre les mois jusqu’à aujourd’hui, le plus récent en tête', () => {
    const { mois } = synthese(2026, [], [], [])
    const lignes = moisDuTableau(mois, '2026-03-15')
    expect(lignes.map((m) => m.mois)).toEqual(['2026-03', '2026-02', '2026-01'])
    expect(moisDuTableau(mois, '2027-01-05')).toHaveLength(12)
  })

  it('double les kilomètres d’un aller et retour', () => {
    const brouillon = { ...brouillonTrajet('2026-12-15'), motif: 'Visite', distance: '12' }
    expect(preparerTrajet({ ...brouillon, allerRetour: true }, '2026-12-15')).toMatchObject({
      ok: true,
      valeurs: { distance: 24 },
    })
  })
})
