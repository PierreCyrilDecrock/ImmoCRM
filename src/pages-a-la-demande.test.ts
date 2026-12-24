import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aLaDemande, PAGES, prechargerPages } from './pages-a-la-demande'

const Vide = () => null

describe('pages à la demande', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('donne à la route le composant par défaut du module', async () => {
    expect(await aLaDemande(async () => ({ default: Vide }))()).toEqual({ Component: Vide })
  })

  it('précharge les pages après un délai, sauf la démonstration, et ignore les échecs', () => {
    const biens = vi.fn(async () => ({ default: Vide }))
    const enPanne = vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')))
    const demonstration = vi.fn(async () => ({ default: Vide }))
    prechargerPages({ Biens: biens, Journal: enPanne, Composants: demonstration })
    expect(biens).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3000)
    expect(biens).toHaveBeenCalledOnce()
    expect(enPanne).toHaveBeenCalledOnce()
    expect(demonstration).not.toHaveBeenCalled()
  })

  it('s’annule si l’on repart avant le délai', () => {
    const biens = vi.fn(async () => ({ default: Vide }))
    prechargerPages({ Biens: biens })()
    vi.advanceTimersByTime(10000)
    expect(biens).not.toHaveBeenCalled()
  })

  it('couvre toutes les pages de l’application connectée', () => {
    expect(Object.keys(PAGES).length).toBeGreaterThan(30)
  })
})
