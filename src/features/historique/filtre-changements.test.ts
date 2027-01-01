import { afterEach, describe, expect, it, vi } from 'vitest'

/** Le module garde son choix en mémoire : chaque essai repart d'un module neuf. */
async function ouvrir(depart: Record<string, string>, refuse = false) {
  vi.resetModules()
  const garde = new Map(Object.entries(depart))
  const essayer = <T>(geste: () => T) => {
    if (refuse) throw new Error('refusé')
    return geste()
  }
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (cle: string) => essayer(() => garde.get(cle) ?? null),
      setItem: (cle: string, valeur: string) => essayer(() => garde.set(cle, valeur)),
      removeItem: (cle: string) => essayer(() => garde.delete(cle)),
    },
  })
  return { garde, filtre: await import('./filtre-changements') }
}

afterEach(() => vi.unstubAllGlobals())

describe('filtre « Changements »', () => {
  it('est éteint au départ, puis gardé sur l’appareil', async () => {
    const { garde, filtre } = await ouvrir({})
    expect(filtre.lireFiltreChangements()).toBe(false)
    filtre.choisirFiltreChangements(true)
    expect(filtre.lireFiltreChangements()).toBe(true)
    expect([...garde]).toEqual([['immocrm.changements', 'oui']])
    expect((await ouvrir({ 'immocrm.changements': 'oui' })).filtre.lireFiltreChangements()).toBe(
      true,
    )
  })

  it('vit le temps de la page quand le stockage est refusé', async () => {
    const { filtre } = await ouvrir({}, true)
    expect(filtre.lireFiltreChangements()).toBe(false)
    filtre.choisirFiltreChangements(true)
    expect(filtre.lireFiltreChangements()).toBe(true)
  })
})
