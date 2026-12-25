import { describe, expect, it } from 'vitest'
import { fauxClientTables } from '../../lib/faux-client'
import { lireCompteursBien, sommeOuNull } from './compteurs-fiche'

describe('sommeOuNull', () => {
  it('additionne les comptages, ou renonce si l’un a échoué', () => {
    expect(sommeOuNull([2, 0, 3])).toBe(5)
    expect(sommeOuNull([])).toBe(0)
    expect(sommeOuNull([2, null])).toBeNull()
  })
})

describe('lireCompteursBien', () => {
  const compte = (count: number) => ({ data: null, error: null, count })
  const lignes = (data: unknown[]) => ({ data, error: null })

  it('compte chaque acquéreur une fois, sans le projet du vendeur', async () => {
    const { client } = fauxClientTables({
      activites: compte(0),
      taches: compte(0),
      biens_proposes: lignes([{ projet_acquereur_id: 'a' }, { projet_acquereur_id: 'a' }]),
      projets_acquereurs: lignes([{ id: 'a' }, { id: 'b' }]),
    })
    expect((await lireCompteursBien(client, 'bien-fictif')).acquereurs).toBe(2)
  })

  it('renonce si une lecture échoue', async () => {
    const { client } = fauxClientTables({
      activites: compte(0),
      taches: compte(0),
      biens_proposes: 'panne',
      projets_acquereurs: lignes([]),
    })
    expect((await lireCompteursBien(client, 'bien-fictif')).acquereurs).toBeNull()
  })
})
