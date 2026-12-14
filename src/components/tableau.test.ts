import { describe, expect, it } from 'vitest'
import { classesCellule, placeTelephone, repartirColonnes, type ColonneTableau } from './tableau'

const COLONNES: ColonneTableau[] = [
  { cle: 'nom', titre: 'Nom' },
  { cle: 'role', titre: 'Rôle' },
  { cle: 'temperature', titre: 'Température', telephone: 'fin' },
  { cle: 'dernier', titre: 'Dernier échange', telephone: 'masquee', masqueeTablette: true },
]

describe('placeTelephone', () => {
  it('met la première colonne en titre et les autres en détail, par défaut', () => {
    expect(placeTelephone(COLONNES[0] as ColonneTableau, 0)).toBe('titre')
    expect(placeTelephone(COLONNES[1] as ColonneTableau, 1)).toBe('detail')
    expect(placeTelephone(COLONNES[2] as ColonneTableau, 2)).toBe('fin')
  })
})

describe('repartirColonnes', () => {
  it('range les colonnes de la carte du téléphone et laisse les masquées', () => {
    const { titre, detail, fin } = repartirColonnes(COLONNES)
    expect(titre.map((c) => c.cle)).toEqual(['nom'])
    expect(detail.map((c) => c.cle)).toEqual(['role'])
    expect(fin.map((c) => c.cle)).toEqual(['temperature'])
  })
})

describe('classesCellule', () => {
  it('masque à la tablette et aligne les nombres à droite', () => {
    expect(classesCellule(COLONNES[3] as ColonneTableau)).toBe('max-lg:hidden')
    expect(classesCellule({ cle: 'prix', titre: 'Prix', droite: true })).toBe(
      'text-right tabular-nums',
    )
    expect(classesCellule(COLONNES[0] as ColonneTableau)).toBe('')
  })
})
