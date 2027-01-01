import { describe, expect, it } from 'vitest'
import type { PrixBien } from './biens'
import { ligneEssai } from '../historique/ligne-essai'
import { lignesDePrix, prixEffaces } from './historique-prix'

function prix(jour: string, montant: number, reste: Partial<PrixBien> = {}): PrixBien {
  const le = `${jour}T10:00:00+00:00`
  return {
    id: `${jour}-${montant}`,
    user_id: 'u1',
    bien_id: 'b1',
    created_at: le,
    updated_at: le,
    archived_at: null,
    prix: montant,
    motif: null,
    motif_detail: '',
    origine: 'bien',
    ...reste,
  }
}

const lire = (...args: Parameters<typeof lignesDePrix>) =>
  lignesDePrix(...args).map(({ prix: montant, detail }) => [montant, detail.replace(/\s/g, ' ')])

describe('lignesDePrix', () => {
  it('donne l’écart, le motif et l’origine, et range le prix effacé à sa date', () => {
    const efface = ligneEssai('2027-02-18', 'prix', 310000, null, { objet: 'biens' })
    expect(
      lire(
        [
          prix('2027-05-14', 289000, { motif: 'retours_visites', origine: 'avenant' }),
          prix('2027-04-20', 299000, { origine: 'mandat' }),
          prix('2027-01-26', 310000),
        ],
        prixEffaces([efface]),
      ),
    ).toEqual([
      [289000, '− 10 000 € (− 3,3 %) · Retours des visites · par avenant'],
      [299000, '− 11 000 € (− 3,5 %) · à la signature du mandat'],
      [null, ''],
      [310000, 'noté sur la fiche'],
    ])
  })

  it('ne compte pas une correction comme une baisse', () => {
    expect(
      lire([
        prix('2027-04-20', 299000, { motif: 'correction_erreur' }),
        prix('2027-04-19', 2990000),
        prix('2027-01-26', 310000, { origine: null }),
      ]),
    ).toEqual([
      [299000, 'Correction d’une erreur'],
      [2990000, 'Prix corrigé ensuite'],
      [310000, ''],
    ])
  })
})
