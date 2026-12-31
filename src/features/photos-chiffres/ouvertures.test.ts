import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DELAI_PHOTOS_MS, suivreOuvertures } from './ouvertures'

// Le vrai client lit l'adresse de la page, absente ici.
vi.mock('../../lib/supabase', () => ({ exigerSupabase: () => null }))

/** Un faux document : on le cache, on le montre. */
function fauxDocument() {
  const suiveurs = new Set<() => void>()
  return {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (_nom: string, rappel: () => void) => void suiveurs.add(rappel),
    removeEventListener: (_nom: string, rappel: () => void) => void suiveurs.delete(rappel),
    changer(etat: DocumentVisibilityState) {
      this.visibilityState = etat
      suiveurs.forEach((rappel) => rappel())
    },
    suiveurs,
  }
}

const attendre = () => vi.advanceTimersByTimeAsync(DELAI_PHOTOS_MS)

describe('suivreOuvertures', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-31T08:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  function lancer(prendre: (jour: string) => Promise<boolean>, enLigne = () => true) {
    const page = fauxDocument()
    const arreter = suivreOuvertures(prendre, page, enLigne)
    const rouvrir = async () => {
      page.changer('hidden')
      page.changer('visible')
      await attendre()
    }
    return { page, arreter, rouvrir }
  }

  it('attend que l’écran soit ouvert avant de lire quoi que ce soit', async () => {
    const prendre = vi.fn(() => Promise.resolve(true))
    lancer(prendre)
    await vi.advanceTimersByTimeAsync(DELAI_PHOTOS_MS - 1)
    expect(prendre).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(prendre).toHaveBeenCalledExactlyOnceWith('2026-12-31')
  })

  it('ne recommence pas dans la même période, puis reprend le lundi suivant', async () => {
    const prendre = vi.fn(() => Promise.resolve(true))
    const { rouvrir } = lancer(prendre)
    await attendre()
    await rouvrir()
    expect(prendre).toHaveBeenCalledTimes(1)
    // Dimanche 3 janvier, 23 h 30 UTC : lundi 4 à Paris. L'application n'a jamais été fermée.
    vi.setSystemTime(new Date('2027-01-03T23:30:00Z'))
    await rouvrir()
    expect(prendre).toHaveBeenLastCalledWith('2027-01-04')
  })

  it('réessaie à l’ouverture suivante après une lecture incomplète ou une panne', async () => {
    const prendre = vi
      .fn<(jour: string) => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error('panne'))
      .mockResolvedValue(true)
    const { rouvrir } = lancer(prendre)
    await attendre()
    await rouvrir()
    await rouvrir()
    await rouvrir()
    expect(prendre).toHaveBeenCalledTimes(3)
  })

  it('ne tente rien hors connexion, et réessaie à l’ouverture suivante', async () => {
    let reseau = false
    const prendre = vi.fn(() => Promise.resolve(true))
    const { rouvrir } = lancer(prendre, () => reseau)
    await attendre()
    expect(prendre).not.toHaveBeenCalled()
    reseau = true
    await rouvrir()
    expect(prendre).toHaveBeenCalledTimes(1)
  })

  it('ne lance pas deux prises à la fois', async () => {
    const prendre = vi.fn(() => new Promise<boolean>(() => undefined))
    const { rouvrir } = lancer(prendre)
    await attendre()
    await rouvrir()
    expect(prendre).toHaveBeenCalledTimes(1)
  })

  it('s’arrête avec l’écran', async () => {
    const prendre = vi.fn(() => Promise.resolve(true))
    const { page, arreter } = lancer(prendre)
    arreter()
    await attendre()
    expect(prendre).not.toHaveBeenCalled()
    expect(page.suiveurs.size).toBe(0)
  })
})
