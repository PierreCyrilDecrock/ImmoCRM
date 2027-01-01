import { describe, expect, it } from 'vitest'
import { fauxClientTables } from '../../lib/faux-client'
import { lireHistorique, TAILLE_PAGE_HISTORIQUE } from './lecture'
import { ligneEssai } from './ligne-essai'

const CIBLE = { objet: 'biens', ids: ['b1'], champs: ['statut'] } as const

describe('lireHistorique', () => {
  it('lit page par page jusqu’au bout, les seuls champs demandés', async () => {
    const pleine = Array.from({ length: TAILLE_PAGE_HISTORIQUE }, () =>
      ligneEssai('2027-04-02', 'statut', 'repere', 'en_veille'),
    )
    const { client, demandes } = fauxClientTables({
      historique: [
        { data: pleine, error: null },
        { data: pleine.slice(0, 3), error: null },
      ],
    })
    const lues = await lireHistorique(client, CIBLE)
    expect(lues.ok && lues.donnees).toHaveLength(TAILLE_PAGE_HISTORIQUE + 3)
    expect(demandes).toHaveLength(2)
    expect(demandes[0]?.appels).toContainEqual(['in', 'champ', ['statut']])
  })

  it('ne demande rien sans fiche, et rend l’erreur telle quelle', async () => {
    const vide = fauxClientTables({})
    expect(await lireHistorique(vide.client, { ...CIBLE, ids: [] })).toEqual({
      ok: true,
      donnees: [],
    })
    expect(vide.demandes).toEqual([])
    expect((await lireHistorique(fauxClientTables({ historique: 'panne' }).client, CIBLE)).ok).toBe(
      false,
    )
  })
})
