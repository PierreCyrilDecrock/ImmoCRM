import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Json } from '../../lib/types-base'

// La couche d'accès aux données est remplacée : on regarde quels appels la conversion fait.
const appels: { table: string; id: string; valeurs: Record<string, unknown> }[] = []
const creations: Record<string, unknown>[] = []
let refuser: (table: string, id: string, valeurs: Record<string, unknown>) => string | null = () =>
  null
let typeRendu = 'zone'

vi.mock('../../lib/donnees', () => ({
  modifier: (_client: unknown, table: string, id: string, valeurs: Record<string, unknown>) => {
    appels.push({ table, id, valeurs })
    const message = refuser(table, id, valeurs)
    if (message !== null)
      return Promise.resolve({ ok: false, erreur: { genre: 'invalide', message } })
    return Promise.resolve({ ok: true, donnees: { id, ...valeurs, type: typeRendu } })
  },
  creer: (_client: unknown, _table: string, valeurs: Record<string, unknown>) => {
    creations.push(valeurs)
    return Promise.resolve({ ok: true, donnees: { id: 'nouvelle', ...valeurs } })
  },
  archiver: (_client: unknown, table: string, id: string) => {
    appels.push({ table, id, valeurs: { archived_at: 'maintenant' } })
    const message = refuser(table, id, { archived_at: 'maintenant' })
    if (message !== null)
      return Promise.resolve({ ok: false, erreur: { genre: 'invalide', message } })
    return Promise.resolve({ ok: true, donnees: { id } })
  },
  restaurer: (_client: unknown, table: string, id: string) => {
    appels.push({ table, id, valeurs: { archived_at: null } })
    return Promise.resolve({ ok: true, donnees: { id } })
  },
  lister: vi.fn(),
  appeler: vi.fn(),
}))

const { convertirEnZone, creerZoneDepuisRue, ecarterZone, reintegrerZone, zonesEcartees } =
  await import('./zones')

const client = {} as SupabaseClient
const CONTOUR: Json = {
  type: 'Polygon',
  coordinates: [
    [
      [4.0, 45.0],
      [4.002, 45.0],
      [4.002, 45.002],
      [4.0, 45.0],
    ],
  ],
}
const CONTOUR_QUI_SE_CROISE: Json = {
  type: 'Polygon',
  coordinates: [
    [
      [4.0, 45.0],
      [4.002, 45.002],
      [4.002, 45.0],
      [4.0, 45.002],
      [4.0, 45.0],
    ],
  ],
}

beforeEach(() => {
  appels.length = 0
  creations.length = 0
  refuser = () => null
  typeRendu = 'zone'
})

describe('convertirEnZone', () => {
  it('change le type et écrit le contour en une seule écriture, sans toucher au nom ni aux notes', async () => {
    const resultat = await convertirEnZone(
      client,
      { id: 'q1', type: 'quartier' },
      { contour: CONTOUR },
    )
    expect(resultat.ok).toBe(true)
    expect(appels).toEqual([
      {
        table: 'zones',
        id: 'q1',
        valeurs: { type: 'zone', parent_id: null, contour: CONTOUR, contour_a_valider: false },
      },
    ])
    expect(appels[0]?.valeurs).not.toHaveProperty('nom')
    expect(appels[0]?.valeurs).not.toHaveProperty('notes')
  })

  it('écrit le nom retouché', async () => {
    await convertirEnZone(
      client,
      { id: 's1', type: 'secteur' },
      { contour: CONTOUR, nom: '  Centre   nord ' },
    )
    expect(appels[0]?.valeurs.nom).toBe('Centre nord')
  })

  it('refuse un contour qui se croise, en français, sans écrire', async () => {
    const resultat = await convertirEnZone(
      client,
      { id: 'q1', type: 'quartier' },
      { contour: CONTOUR_QUI_SE_CROISE },
    )
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) expect(resultat.erreur.message).toMatch(/se croise/)
    expect(appels).toEqual([])
  })

  it('refuse une rue ou une zone déjà dessinée, sans écrire', async () => {
    for (const type of ['rue', 'zone']) {
      const resultat = await convertirEnZone(client, { id: 'x', type }, { contour: CONTOUR })
      expect(resultat.ok).toBe(false)
    }
    expect(appels).toEqual([])
  })

  it('refuse un nom vide', async () => {
    const resultat = await convertirEnZone(
      client,
      { id: 'q1', type: 'quartier' },
      { contour: CONTOUR, nom: '  ' },
    )
    expect(resultat.ok).toBe(false)
    expect(appels).toEqual([])
  })

  it('rend le message de la base quand elle refuse, sans autre écriture', async () => {
    refuser = () => 'Une zone dessinée ne se range dans aucune autre zone.'
    const resultat = await convertirEnZone(
      client,
      { id: 'q1', type: 'quartier' },
      { contour: CONTOUR },
    )
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) expect(resultat.erreur.message).toMatch(/aucune autre zone/)
    expect(appels).toHaveLength(1)
  })

  it('ne se dit pas réussie si la ligne rendue n’est pas devenue une zone', async () => {
    typeRendu = 'quartier'
    const resultat = await convertirEnZone(
      client,
      { id: 'q1', type: 'quartier' },
      { contour: CONTOUR },
    )
    expect(resultat.ok).toBe(false)
  })
})

describe('creerZoneDepuisRue', () => {
  const rue = { id: 'rue1', nom: 'Rue des Lilas', commune: 'Villefictive' }

  it('crée la zone au nom de la rue puis reporte chaque campagne', async () => {
    const resultat = await creerZoneDepuisRue(client, rue, CONTOUR, ['c1', 'c2'])
    expect(resultat.ok).toBe(true)
    expect(creations).toEqual([
      {
        nom: 'Rue des Lilas',
        type: 'zone',
        parent_id: null,
        commune: 'Villefictive',
        notes: '',
        contour: CONTOUR,
      },
    ])
    expect(appels.map((a) => [a.table, a.id, a.valeurs])).toEqual([
      ['campagnes', 'c1', { zone_id: 'nouvelle' }],
      ['campagnes', 'c2', { zone_id: 'nouvelle' }],
    ])
  })

  it('défait tout si un report échoue : campagnes remises sur la rue, zone retirée', async () => {
    refuser = (table, id, valeurs) =>
      table === 'campagnes' && id === 'c3' && valeurs.zone_id === 'nouvelle'
        ? 'Cette campagne n’existe plus.'
        : null
    const resultat = await creerZoneDepuisRue(client, rue, CONTOUR, ['c1', 'c2', 'c3'])
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) {
      expect(resultat.erreur.message).toMatch(/rien n’a été changé/)
      expect(resultat.erreur.message).toMatch(/n’existe plus/)
    }
    const fin = appels.slice(3)
    expect(fin).toEqual([
      { table: 'campagnes', id: 'c1', valeurs: { zone_id: 'rue1' } },
      { table: 'campagnes', id: 'c2', valeurs: { zone_id: 'rue1' } },
      { table: 'zones', id: 'nouvelle', valeurs: { archived_at: 'maintenant' } },
    ])
  })

  it('le dit quand le retour en arrière lui-même échoue', async () => {
    refuser = (table, _id, valeurs) =>
      table === 'campagnes'
        ? valeurs.zone_id === 'nouvelle'
          ? 'Échec.'
          : 'Échec du retour.'
        : null
    // La première campagne échoue : rien à défaire côté campagnes, la zone est retirée.
    const resultat = await creerZoneDepuisRue(client, rue, CONTOUR, ['c1'])
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) expect(resultat.erreur.message).toMatch(/rien n’a été changé/)
  })

  it('refuse un contour invalide avant de créer quoi que ce soit', async () => {
    const resultat = await creerZoneDepuisRue(client, rue, CONTOUR_QUI_SE_CROISE, ['c1'])
    expect(resultat.ok).toBe(false)
    expect(creations).toEqual([])
    expect(appels).toEqual([])
  })
})

describe('ecarterZone (« Ne pas reprendre »)', () => {
  const zone = (
    id: string,
    type: string,
    parent_id: string | null,
    archived_at: string | null = null,
  ) => ({ id, nom: id, type, parent_id, archived_at }) as never

  it('détache les sous-zones puis archive la zone, sans rien supprimer', async () => {
    const zones = [
      zone('s1', 'secteur', null),
      zone('q1', 'quartier', 's1'),
      zone('q2', 'quartier', 's1'),
    ]
    const resultat = await ecarterZone(client, { id: 's1', type: 'secteur' }, zones)
    expect(resultat.ok).toBe(true)
    expect(appels).toEqual([
      { table: 'zones', id: 'q1', valeurs: { parent_id: null } },
      { table: 'zones', id: 'q2', valeurs: { parent_id: null } },
      { table: 'zones', id: 's1', valeurs: { archived_at: 'maintenant' } },
    ])
  })

  it('remet les sous-zones en place si l’archivage est refusé', async () => {
    refuser = (_t, id) => (id === 's1' ? 'Refusé.' : null)
    const zones = [zone('s1', 'secteur', null), zone('q1', 'quartier', 's1')]
    const resultat = await ecarterZone(client, { id: 's1', type: 'secteur' }, zones)
    expect(resultat.ok).toBe(false)
    expect(appels.at(-1)).toEqual({ table: 'zones', id: 'q1', valeurs: { parent_id: 's1' } })
  })

  it('refuse une rue ou une zone dessinée, sans écrire', async () => {
    for (const type of ['rue', 'zone']) {
      expect((await ecarterZone(client, { id: 'x', type }, [])).ok).toBe(false)
    }
    expect(appels).toEqual([])
  })

  it('se défait par reintegrerZone, et la liste des zones écartées ne garde que les archivées', async () => {
    await reintegrerZone(client, 'q1')
    expect(appels).toEqual([{ table: 'zones', id: 'q1', valeurs: { archived_at: null } }])
    const zones = [
      zone('a', 'quartier', null, '2026-12-01'),
      zone('b', 'secteur', null),
      zone('c', 'rue', null, '2026-12-01'),
    ]
    expect(zonesEcartees(zones).map((z) => z.id)).toEqual(['a'])
  })
})
