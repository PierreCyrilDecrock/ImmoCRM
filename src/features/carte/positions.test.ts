import { afterEach, describe, expect, it, vi } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { bienEssai } from '../biens/bien-essai'
import { enregistrerPosition, placerApresEnregistrement, placerLesBiens } from './positions'

function serviceRepond(score: number) {
  return new Response(
    JSON.stringify({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [1.7, 46.8] },
          properties: {
            name: '3 Rue X',
            housenumber: '3',
            street: 'Rue X',
            type: 'housenumber',
            score,
          },
        },
      ],
    }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('enregistrerPosition', () => {
  it('écrit les trois colonnes de la position sur le bien', async () => {
    const { client, appels } = fauxClient({ data: bienEssai(), error: null })
    await enregistrerPosition(client, 'b1', {
      latitude: 46.8000001,
      longitude: 1.7,
      source: 'manuelle',
    })
    expect(appels).toContainEqual(['from', 'biens'])
    expect(appels).toContainEqual([
      'update',
      { latitude: 46.8, longitude: 1.7, position_source: 'manuelle' },
    ])
    expect(appels).toContainEqual(['eq', 'id', 'b1'])
  })
})

describe('placerLesBiens', () => {
  const biens = [
    { id: 'b1', adresse: '3 rue X', code_postal: '00000', ville: 'Villefictive' },
    { id: 'b2', adresse: 'lieu inconnu', code_postal: '', ville: '' },
  ]

  it('place ceux que le service reconnaît, liste les autres, au rythme permis', async () => {
    const reponses = [serviceRepond(0.9), serviceRepond(0.1)]
    const appel = vi.fn(() => Promise.resolve(reponses.shift() ?? serviceRepond(0)))
    vi.stubGlobal('fetch', appel)
    const { client } = fauxClient({ data: bienEssai(), error: null })
    const pauses: number[] = []
    const avances: number[] = []
    const bilan = await placerLesBiens(client, biens, {
      attendre: (ms) => {
        pauses.push(ms)
        return Promise.resolve()
      },
      onAvance: (n) => avances.push(n),
    })
    expect(bilan.places).toBe(1)
    expect(bilan.introuvables.map((b) => b.id)).toEqual(['b2'])
    expect(bilan.erreur).toBeNull()
    expect(pauses).toEqual([200])
    expect(avances).toEqual([1, 2])
    expect(appel).toHaveBeenCalledTimes(2)
  })

  it('s’arrête à la première panne du service', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    const { client } = fauxClient({ data: null, error: null })
    const bilan = await placerLesBiens(client, biens, { attendre: () => Promise.resolve() })
    expect(bilan.places).toBe(0)
    expect(bilan.erreur).toContain("n'a pas pu être joint")
  })

  it('s’arrête quand on le demande', async () => {
    const appel = vi.fn(() => Promise.resolve(serviceRepond(0.9)))
    vi.stubGlobal('fetch', appel)
    const { client } = fauxClient({ data: bienEssai(), error: null })
    const arret = new AbortController()
    arret.abort()
    const bilan = await placerLesBiens(client, biens, { signal: arret.signal })
    expect(bilan.places).toBe(0)
    expect(appel).not.toHaveBeenCalled()
  })
})

describe('placerApresEnregistrement', () => {
  it('ne cherche rien pour un bien déjà placé (suggestion choisie)', async () => {
    const appel = vi.fn()
    vi.stubGlobal('fetch', appel)
    const { client } = fauxClient({ data: null, error: null })
    expect(await placerApresEnregistrement(client, bienEssai({ latitude: 46.8 }))).toBe(
      'deja_place',
    )
    expect(appel).not.toHaveBeenCalled()
  })

  it('cherche et enregistre la position d’un bien sans position', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(serviceRepond(0.9))),
    )
    const { client, appels } = fauxClient({ data: bienEssai(), error: null })
    expect(await placerApresEnregistrement(client, bienEssai())).toBe('place')
    expect(appels).toContainEqual([
      'update',
      { latitude: 46.8, longitude: 1.7, position_source: 'numero' },
    ])
  })
})
