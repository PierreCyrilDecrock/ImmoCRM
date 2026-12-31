import { describe, expect, it } from 'vitest'
import { estimationEnBref, lignesLeProjet, sourceEnBref } from './fiche-projet-vendeur'

const AUJOURDHUI = '2026-12-14'
/** Les espaces insécables, lues comme des espaces. */
const lisible = (texte: string | null) => texte?.replace(/[\u00a0\u202f]/g, ' ') ?? null
const projet = {
  motif_vente_choix: 'succession',
  motif_vente: '',
  echeance_souhaitee: '2027-06-30',
  estimation_basse: 380000,
  estimation_haute: 410000,
  avis_remis_le: null,
  prix_espere: 420000,
}
const contact = { source: 'recommandation', source_detail: 'Me Exemple' }

describe('estimationEnBref', () => {
  it('dit la fourchette et l’avis de valeur', () => {
    expect(lisible(estimationEnBref(projet, AUJOURDHUI))).toBe('380 – 410 k€ · avis à remettre')
    expect(estimationEnBref({ ...projet, avis_remis_le: '2026-12-06' }, AUJOURDHUI)).toMatch(
      /· avis remis le .*6 déc\./,
    )
  })

  it('ne dit rien sans estimation', () => {
    expect(
      estimationEnBref({ ...projet, estimation_basse: null, estimation_haute: null }, AUJOURDHUI),
    ).toBeNull()
  })
})

describe('sourceEnBref', () => {
  it('dit la source et son détail', () => {
    expect(sourceEnBref(contact)).toBe('Recommandation · Me Exemple')
    expect(sourceEnBref({ source: 'pige', source_detail: ' ' })).toBe('Pige')
    expect(sourceEnBref({ source: null, source_detail: '' })).toBeNull()
    expect(sourceEnBref(null)).toBeNull()
  })
})

describe('lignesLeProjet', () => {
  it('montre motif, délai, source et estimation', () => {
    expect(lignesLeProjet(projet, contact, AUJOURDHUI).map(([nom]) => nom)).toEqual([
      'Motif',
      'Délai',
      'Source',
      'Estimation',
    ])
  })

  it('montre le prix espéré tant qu’il n’y a pas d’estimation, et seulement ce qui est noté', () => {
    const lignes = lignesLeProjet(
      {
        ...projet,
        motif_vente_choix: null,
        motif_vente: '',
        echeance_souhaitee: null,
        estimation_basse: null,
        estimation_haute: null,
      },
      null,
      AUJOURDHUI,
    )
    expect(lignes).toEqual([['Prix espéré', expect.stringContaining('420')]])
  })
})
