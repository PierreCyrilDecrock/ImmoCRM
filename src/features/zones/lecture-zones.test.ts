import { describe, expect, it, vi } from 'vitest'
import { fauxClientTables } from '../../lib/faux-client'
import {
  lireEtatBiensConnus,
  lireEtatZones,
  lireNombresDeRues,
  lireZonesAvecArchivees,
} from './lecture-zones'

// Le vrai client lit l'adresse de la page : absent ici, chaque lecture reçoit son faux client.
vi.mock('../../lib/supabase', () => ({ exigerSupabase: () => null }))

const ZONE = { id: 'z1', nom: 'Centre inventé', type: 'zone', archived_at: null }
const panne = { data: null, error: { message: 'refus simulé' }, status: 500 }
const lignes = (data: unknown[]) => ({ data, error: null })

describe('lireEtatZones', () => {
  it('rend les zones avec leur synthèse', async () => {
    const { client } = fauxClientTables({
      zones: lignes([ZONE]),
      zones_synthese: lignes([{ zone_id: 'z1', biens: 3 }]),
    })
    const lecture = await lireEtatZones(client)
    expect(lecture.phase).toBe('pret')
    if (lecture.phase !== 'pret') return
    expect(lecture.zones).toEqual([ZONE])
    expect(lecture.syntheses.get('z1')).toMatchObject({ biens: 3 })
  })

  it('signale l’échec d’une des deux lectures au lieu d’afficher des zones sans chiffres', async () => {
    const { client } = fauxClientTables({ zones: lignes([ZONE]), zones_synthese: panne })
    expect((await lireEtatZones(client)).phase).toBe('erreur')
  })
})

describe('lireEtatBiensConnus', () => {
  it('rend les biens dans l’ordre demandé et oublie ceux qui n’existent plus', async () => {
    const { client } = fauxClientTables({ biens: lignes([{ id: 'a' }, { id: 'b' }]) })
    const lecture = await lireEtatBiensConnus(client, ['b', 'absent', 'a'])
    expect(lecture.phase === 'pret' && lecture.biens.map((bien) => bien.id)).toEqual(['b', 'a'])
  })

  it('signale une lecture en échec', async () => {
    const { client } = fauxClientTables({ biens: panne })
    expect((await lireEtatBiensConnus(client, ['a'])).phase).toBe('erreur')
  })
})

describe('lireZonesAvecArchivees', () => {
  it('rend une liste vide si la lecture échoue', async () => {
    const { client } = fauxClientTables({ zones: panne })
    expect(await lireZonesAvecArchivees(client)).toEqual([])
  })
})

describe('lireNombresDeRues', () => {
  it('compte les rues de chaque zone, sans chiffre pour celle dont la lecture échoue', async () => {
    const { client, demandes } = fauxClientTables({
      zone_rues: [
        lignes([
          { rue_id: 'r1', nom: 'Rue A' },
          { rue_id: 'r2', nom: 'Rue B' },
        ]),
        panne,
      ],
    })
    const nombres = await lireNombresDeRues(client, ['z1', 'z2'])
    expect([...nombres]).toEqual([['z1', 2]])
    expect(demandes).toHaveLength(2)
  })
})
