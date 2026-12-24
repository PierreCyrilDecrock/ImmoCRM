import { describe, expect, it } from 'vitest'
import { fauxClientTables } from '../../lib/faux-client'
import { projetAcquereurEssai } from './projet-acquereur-essai'
import {
  changerEtapeAcquereur,
  completerProjetsAcquereurs,
  listerProjetsAcquereursDuContact,
  lirePipelineAcquereur,
  MAX_PROJETS_ACQUEREURS_PIPELINE,
  reprendreProjetAcquereur,
  sortirProjetAcquereur,
} from './projets-acquereurs'

const lignes = (data: unknown[], count: number | null = null) => ({ data, error: null, count })
const ligne = (data: unknown) => ({ data, error: null })
const refus = (code: string) => ({ data: null, error: { code, message: 'refus' }, status: 400 })

describe('completerProjetsAcquereurs', () => {
  it('ne demande rien sans projet', async () => {
    const { client, demandes } = fauxClientTables({})
    expect(await completerProjetsAcquereurs(client, [])).toEqual({ ok: true, donnees: [] })
    expect(demandes).toEqual([])
  })

  it('donne à chaque projet sa tâche la plus proche et son nombre de biens proposés', async () => {
    const projet = projetAcquereurEssai({
      id: 'pa1',
      contact_id: 'c1',
      co_acquereur_id: null,
      bien_origine_id: null,
    })
    const { client } = fauxClientTables({
      contacts: lignes([{ id: 'c1' }]),
      // La base les rend déjà triées : la première est la prochaine.
      taches: lignes([
        { id: 't1', projet_acquereur_id: 'pa1' },
        { id: 't2', projet_acquereur_id: 'pa1' },
      ]),
      biens_proposes: lignes([
        { id: '1', projet_acquereur_id: 'pa1' },
        { id: '2', projet_acquereur_id: 'pa1' },
      ]),
    })
    const resultat = await completerProjetsAcquereurs(client, [projet])
    expect(resultat.ok && resultat.donnees[0]).toMatchObject({
      contact: { id: 'c1' },
      coAcquereur: null,
      bienOrigine: null,
      prochaine: { id: 't1' },
      nbProposes: 2,
    })
  })
})

describe('listes de projets', () => {
  it('réunit les projets d’un contact, seul ou co-acquéreur, les plus récents d’abord', async () => {
    const ancien = projetAcquereurEssai({ id: 'a', created_at: '2026-01-01T00:00:00Z' })
    const recent = projetAcquereurEssai({ id: 'b', created_at: '2026-05-01T00:00:00Z' })
    const { client } = fauxClientTables({
      projets_acquereurs: [lignes([ancien]), lignes([recent])],
      contacts: lignes([]),
      biens: lignes([]),
      taches: lignes([]),
      biens_proposes: lignes([]),
    })
    const resultat = await listerProjetsAcquereursDuContact(client, 'c1')
    expect(resultat.ok && resultat.donnees.map((p) => p.id)).toEqual(['b', 'a'])
  })

  it('garde 30 jours les offres acceptées et signale un tableau tronqué', async () => {
    const { client, demandes } = fauxClientTables({
      projets_acquereurs: [lignes([], MAX_PROJETS_ACQUEREURS_PIPELINE + 1), lignes([])],
    })
    const resultat = await lirePipelineAcquereur(client, '2026-11-17')
    expect(resultat.ok && resultat.donnees.tronque).toBe(true)
    expect(demandes[1]?.appels).toContainEqual(['gte', 'offre_le', '2026-10-18'])
  })
})

describe('changer d’étape, sortir et reprendre', () => {
  it.each([
    ['visites', 'au moins un bien proposé'],
    ['qualification', 'Vérifiez-les'],
  ] as const)('explique un refus au passage à « %s »', async (etape, extrait) => {
    const { client } = fauxClientTables({ projets_acquereurs: refus('23514') })
    const resultat = await changerEtapeAcquereur(client, 'pa1', { etape })
    expect(!resultat.ok && resultat.erreur.message).toContain(extrait)
  })

  it('dit qu’un projet refusé à la sortie a déjà quitté le pipeline', async () => {
    const { client } = fauxClientTables({ sortir_projet_acquereur: refus('22023') })
    const resultat = await sortirProjetAcquereur(client, 'pa1', {
      p_genre: 'perdu',
      p_motif: 'abandon',
    } as unknown as Parameters<typeof sortirProjetAcquereur>[2])
    expect(!resultat.ok && resultat.erreur.message).toContain('déjà quitté le pipeline')
  })

  it('reprendre un projet efface le motif de perte, la relance et l’offre passée', async () => {
    const { client, demandes } = fauxClientTables({ projets_acquereurs: ligne({ id: 'pa1' }) })
    await reprendreProjetAcquereur(client, 'pa1')
    expect(demandes[0]?.appels).toContainEqual([
      'update',
      {
        etat: 'actif',
        recontacter_le: null,
        motif_perte: null,
        motif_perte_detail: '',
        offre_bien_id: null,
        offre_le: null,
      },
    ])
  })
})
