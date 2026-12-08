import { describe, expect, it } from 'vitest'
import { fauxClient } from './faux-client'
import { viderDonneesTest } from './remise-a-zero'

describe('remise à zéro du projet de test', () => {
  it('refuse sur le projet réel, sans rien envoyer', async () => {
    const { client, appels } = fauxClient({ data: 0, error: null })
    const bilan = await viderDonneesTest(client, 'reel')
    expect(bilan).toEqual({
      ok: false,
      message: 'Les données ne peuvent être vidées que sur le projet de test.',
    })
    expect(appels).toEqual([])
  })

  it('lit les photos, puis appelle la fonction de la base', async () => {
    const { client, appels } = fauxClient({ data: [], error: null })
    await viderDonneesTest(client, 'test')
    const noms = appels.map((appel) => appel[0])
    expect(appels).toContainEqual(['from', 'biens_photos'])
    expect(appels).toContainEqual(['rpc', 'vider_donnees_test', {}])
    // Aucune photo : rien à retirer du stockage.
    expect(noms).not.toContain('remove')
    expect(noms.indexOf('rpc')).toBeGreaterThan(noms.indexOf('range'))
  })

  it('rapporte le refus de la base, en français', async () => {
    const { client } = fauxClient({
      data: null,
      error: {
        code: '22023',
        message: 'Les données ne peuvent être vidées que sur le projet de test.',
      },
      status: 400,
    })
    const bilan = await viderDonneesTest(client, 'test')
    expect(bilan).toEqual({
      ok: false,
      message: 'Les données ne peuvent être vidées que sur le projet de test.',
    })
  })
})
