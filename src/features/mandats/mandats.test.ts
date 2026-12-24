import { describe, expect, it } from 'vitest'
import { fauxClientTables } from '../../lib/faux-client'
import type { Passage, ProjetVendeur } from '../projets/pipeline-vendeur'
import { mandatEssai } from './mandat-essai'
import {
  cloturerMandat,
  completerMandats,
  listerMandatsActifsDesBiens,
  listerMandatsLies,
  lireMandatsActifs,
  mandatActifDuBien,
  MAX_MANDATS_ACTIFS,
  modifierMandat,
  signerMandat,
  signerMandatDuProjet,
} from './mandats'
import type { ValeursMandat } from './regles-mandat'

const panne = { data: null, error: { message: 'refus simulé' }, status: 500 }
const lignes = (data: unknown[], count: number | null = null) => ({ data, error: null, count })
const ligne = (data: unknown) => ({ data, error: null })

const valeurs: ValeursMandat = {
  type: 'exclusif',
  numero: 'T-1',
  date_signature: '2026-11-17',
  date_debut: '2026-11-17',
  duree_mois: null,
  date_fin: '2027-02-17',
  reconduction: false,
  prix_vente: 300000,
  honoraires_montant: null,
  honoraires_pourcentage: null,
  honoraires_charge: 'vendeur',
  hors_etablissement: false,
  demande_expresse: false,
  notes: '',
}

describe('lecture des mandats', () => {
  it('attache à chaque mandat son bien, son projet et le vendeur', async () => {
    const { client } = fauxClientTables({
      biens: lignes([{ id: 'b1' }]),
      projets_vendeurs: lignes([{ id: 'pv1', contact_id: 'c1' }]),
      contacts: lignes([{ id: 'c1' }]),
    })
    const resultat = await completerMandats(client, [
      mandatEssai({ bien_id: 'b1', projet_vendeur_id: 'pv1' }),
    ])
    expect(resultat.ok && resultat.donnees[0]).toMatchObject({
      bien: { id: 'b1' },
      projet: { id: 'pv1' },
      contact: { id: 'c1' },
    })
  })

  it('ne demande rien sans mandat', async () => {
    const { client, demandes } = fauxClientTables({})
    expect(await completerMandats(client, [])).toEqual({ ok: true, donnees: [] })
    expect(await listerMandatsLies(client, { projetIds: [] })).toEqual({ ok: true, donnees: [] })
    expect(await listerMandatsActifsDesBiens(client, [])).toEqual({ ok: true, donnees: [] })
    expect(demandes).toEqual([])
  })

  it('signale une liste tronquée au-delà du maximum', async () => {
    const { client } = fauxClientTables({ mandats: lignes([], MAX_MANDATS_ACTIFS + 1) })
    const resultat = await lireMandatsActifs(client)
    expect(resultat.ok && resultat.donnees.tronque).toBe(true)
  })

  it('rend `null` pour un bien sans mandat actif', async () => {
    const { client, demandes } = fauxClientTables({ mandats: lignes([]) })
    expect(await mandatActifDuBien(client, 'b1')).toEqual({ ok: true, donnees: null })
    expect(demandes[0]?.appels).toContainEqual(['eq', 'etat', 'actif'])
  })
})

describe('signerMandat', () => {
  it('n’envoie pas les champs laissés vides', async () => {
    const { client, demandes } = fauxClientTables({ signer_mandat: lignes([{ id: 'm1' }]) })
    const resultat = await signerMandat(client, 'pv1', valeurs)
    expect(resultat.ok && resultat.donnees.id).toBe('m1')
    const envoi = demandes[0]?.appels[0]?.[2] as Record<string, unknown>
    expect(envoi).toMatchObject({ p_projet: 'pv1', p_prix_vente: 300000 })
    expect(Object.keys(envoi)).not.toContain('p_duree_mois')
    expect(Object.keys(envoi)).not.toContain('p_honoraires_montant')
  })

  it('signale un mandat qui n’a pas été créé', async () => {
    const { client } = fauxClientTables({ signer_mandat: lignes([]) })
    expect((await signerMandat(client, 'pv1', valeurs)).ok).toBe(false)
  })
})

describe('signerMandatDuProjet', () => {
  const projet = { id: 'pv1', contact_id: 'c1' } as ProjetVendeur
  const passage = {
    source: { source: 'pige' },
    projet: {
      etape: 'mandat_signe',
      etat: 'gagne',
      mandat_type: 'exclusif',
      mandat_le: '2026-11-17',
      motif_vente: 'Mutation',
    },
  } as unknown as Passage

  it('enregistre la source puis les critères, et laisse l’étape à la signature', async () => {
    const { client, demandes } = fauxClientTables({
      contacts: ligne({ id: 'c1' }),
      projets_vendeurs: ligne({ id: 'pv1' }),
      signer_mandat: lignes([{ id: 'm1' }]),
    })
    expect((await signerMandatDuProjet(client, projet, passage, valeurs)).ok).toBe(true)
    expect(demandes.map((d) => d.cible)).toEqual(['contacts', 'projets_vendeurs', 'signer_mandat'])
    expect(demandes[1]?.appels).toContainEqual(['update', { motif_vente: 'Mutation' }])
  })

  it('ne signe rien si les critères n’ont pas pu être enregistrés', async () => {
    const { client, demandes } = fauxClientTables({
      contacts: ligne({ id: 'c1' }),
      projets_vendeurs: panne,
    })
    expect((await signerMandatDuProjet(client, projet, passage, valeurs)).ok).toBe(false)
    expect(demandes.map((d) => d.cible)).not.toContain('signer_mandat')
  })
})

describe('modifier et clôturer un mandat', () => {
  async function ecrit(avant: string | null, coche: boolean) {
    const { client, demandes } = fauxClientTables({ mandats: ligne({ id: 'm1' }) })
    await modifierMandat(
      client,
      mandatEssai({ demande_expresse_le: avant }),
      { ...valeurs, demande_expresse: coche },
      '2026-11-20',
    )
    const update = demandes[0]?.appels.find((appel) => appel[0] === 'update')?.[1]
    return (update as { demande_expresse_le: string | null }).demande_expresse_le
  }

  it('date la demande expresse le jour où la case est cochée, sans la redater ensuite', async () => {
    expect(await ecrit(null, true)).toBe('2026-11-20')
    expect(await ecrit('2026-11-10', true)).toBe('2026-11-10')
    expect(await ecrit('2026-11-10', false)).toBeNull()
  })

  it('clôt un mandat à la date donnée', async () => {
    const { client, demandes } = fauxClientTables({ mandats: ligne({ id: 'm1' }) })
    await cloturerMandat(client, 'm1', 'resilie', '2026-11-20')
    expect(demandes[0]?.appels).toContainEqual([
      'update',
      { etat: 'resilie', etat_le: '2026-11-20' },
    ])
  })
})
