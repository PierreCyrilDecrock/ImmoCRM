import { describe, expect, it } from 'vitest'
import { fauxClientTables } from '../../lib/faux-client'
import { transactionEssai, offreEssai, tourEssai } from './transaction-essai'
import {
  accepterOffre,
  ajouterTour,
  annulerTransaction,
  compterTransactionsParEtat,
  completerTransactions,
  listerOffres,
  listerTransactionsLiees,
  lirePipelineTransactions,
  lireTransactionAffichee,
  MAX_TRANSACTIONS_PIPELINE,
} from './transactions'

const panne = { data: null, error: { message: 'refus simulé' }, status: 500 }
const lignes = (data: unknown[], count: number | null = null) => ({ data, error: null, count })

describe('completerTransactions', () => {
  const vente = transactionEssai({
    id: 'tr1',
    bien_id: 'b1',
    mandat_id: 'm1',
    projet_vendeur_id: 'pv1',
    projet_acquereur_id: 'pa1',
    notaire_vendeur_id: 'n1',
    notaire_acquereur_id: null,
  })

  it('attache à chaque vente son bien, son mandat et les bonnes personnes', async () => {
    const { client } = fauxClientTables({
      biens: lignes([{ id: 'b1' }]),
      mandats: lignes([{ id: 'm1' }]),
      projets_vendeurs: lignes([{ id: 'pv1', contact_id: 'vendeur' }]),
      projets_acquereurs: lignes([{ id: 'pa1', contact_id: 'acheteur', co_acquereur_id: 'co' }]),
      contacts: lignes([{ id: 'vendeur' }, { id: 'acheteur' }, { id: 'co' }, { id: 'n1' }]),
    })
    const resultat = await completerTransactions(client, [vente])
    expect(resultat.ok && resultat.donnees[0]).toMatchObject({
      bien: { id: 'b1' },
      mandat: { id: 'm1' },
      vendeur: { id: 'vendeur' },
      acquereur: { id: 'acheteur' },
      coAcquereur: { id: 'co' },
      notaireVendeur: { id: 'n1' },
      notaireAcquereur: null,
    })
  })

  it('ne rend pas une vente à moitié lue quand une lecture échoue', async () => {
    const { client } = fauxClientTables({
      biens: lignes([{ id: 'b1' }]),
      mandats: panne,
      projets_vendeurs: lignes([]),
      projets_acquereurs: lignes([]),
    })
    expect((await completerTransactions(client, [vente])).ok).toBe(false)
  })

  it('signale un tableau tronqué au-delà du maximum', async () => {
    const { client } = fauxClientTables({
      transactions: lignes([], MAX_TRANSACTIONS_PIPELINE + 1),
      contacts: lignes([]),
    })
    const resultat = await lirePipelineTransactions(client)
    expect(resultat.ok && resultat.donnees.tronque).toBe(true)
  })

  it('dit qu’une vente disparue est introuvable', async () => {
    const { client } = fauxClientTables({ transactions: { data: null, error: null } })
    const resultat = await lireTransactionAffichee(client, 'absente')
    expect(!resultat.ok && resultat.erreur.genre).toBe('introuvable')
  })
})

describe('compterTransactionsParEtat', () => {
  it('laisse inconnu le nombre qui n’a pas pu être lu, sans afficher zéro', async () => {
    const { client } = fauxClientTables({
      transactions: [lignes([], 4), panne, lignes([], 0)],
    })
    expect(await compterTransactionsParEtat(client)).toEqual({
      en_cours: 4,
      vendue: null,
      annulee: 0,
    })
  })
})

describe('listerTransactionsLiees', () => {
  it('ne demande rien sans projet', async () => {
    const { client, demandes } = fauxClientTables({})
    expect(await listerTransactionsLiees(client, { projetVendeurIds: [] })).toEqual({
      ok: true,
      donnees: [],
    })
    expect(demandes).toEqual([])
  })

  it('cherche un notaire des deux côtés de la vente', async () => {
    const { client, demandes } = fauxClientTables({
      transactions: [lignes([{ id: 'v' }]), lignes([{ id: 'a' }])],
    })
    const resultat = await listerTransactionsLiees(client, { notaireId: 'n1' })
    expect(resultat.ok && resultat.donnees.map((t) => t.id)).toEqual(['v', 'a'])
    const colonnes = demandes.map((d) => d.appels.find((appel) => appel[0] === 'eq')?.[1])
    expect(colonnes).toEqual(['notaire_vendeur_id', 'notaire_acquereur_id'])
  })

  it.each([
    [{ bienId: 'x' }, 'eq', 'bien_id'],
    [{ mandatId: 'x' }, 'eq', 'mandat_id'],
    [{ projetAcquereurIds: ['x'] }, 'in', 'projet_acquereur_id'],
    [{ projetVendeurIds: ['x'] }, 'in', 'projet_vendeur_id'],
  ] as const)('filtre %o sur la bonne colonne', async (lien, methode, colonne) => {
    const { client, demandes } = fauxClientTables({ transactions: lignes([]) })
    await listerTransactionsLiees(client, lien as Parameters<typeof listerTransactionsLiees>[1])
    expect(demandes[0]?.appels.find((appel) => appel[0] === methode)?.[1]).toBe(colonne)
  })
})

describe('listerOffres', () => {
  it('attache sa transaction à l’offre acceptée seulement', async () => {
    const acceptee = offreEssai({ id: 'o1', etat: 'acceptee', projet_acquereur_id: 'pa1' })
    const refusee = offreEssai({ id: 'o2', etat: 'refusee', projet_acquereur_id: 'pa1' })
    const { client } = fauxClientTables({
      offres: lignes([acceptee, refusee]),
      offres_tours: lignes([
        tourEssai({ id: 't2', offre_id: 'o1', rang: 2, auteur: 'vendeur' }),
        tourEssai({ id: 't0', offre_id: 'o2' }),
        tourEssai({ id: 't1', offre_id: 'o1' }),
      ]),
      biens: lignes([{ id: acceptee.bien_id }]),
      projets_acquereurs: lignes([{ id: 'pa1', contact_id: 'c1' }]),
      transactions: lignes([{ id: 'tr1', offre_id: 'o1' }]),
      contacts: lignes([{ id: 'c1' }]),
    })
    const resultat = await listerOffres(client, { bienId: acceptee.bien_id })
    expect(resultat.ok && resultat.donnees.map((o) => o.transaction?.id ?? null)).toEqual([
      'tr1',
      null,
    ])
    expect(resultat.ok && resultat.donnees[0]?.acquereur?.id).toBe('c1')
    // Chaque offre porte ses tours, le dernier d'abord.
    expect(resultat.ok && resultat.donnees.map((o) => o.tours.map((t) => t.id))).toEqual([
      ['t2', 't1'],
      ['t0'],
    ])
  })
})

describe('listerOffres : vente déjà en cours', () => {
  it('signale les offres d’un bien déjà en vente', async () => {
    const attente = offreEssai({ id: 'o2', etat: 'en_cours', bien_id: 'b1' })
    const { client } = fauxClientTables({
      offres: lignes([attente]),
      offres_tours: lignes([]),
      biens: lignes([{ id: 'b1' }]),
      projets_acquereurs: lignes([{ id: attente.projet_acquereur_id, contact_id: 'c1' }]),
      transactions: lignes([{ id: 'tr1', offre_id: 'o1', bien_id: 'b1', etat: 'en_cours' }]),
      contacts: lignes([{ id: 'c1' }]),
    })
    const resultat = await listerOffres(client, { bienId: 'b1' })
    expect(resultat.ok && resultat.donnees[0]?.venteEnCours).toBe(true)
  })
})

describe('ajouterTour', () => {
  it('envoie l’auteur et le montant, et laisse le rang à la base', async () => {
    const { client, demandes } = fauxClientTables({
      offres_tours: { data: { id: 't2' }, error: null },
    })
    const valeurs = { montant: 241000, tour_le: '2026-11-17', conditions: '', details: '' }
    await ajouterTour(client, 'o1', 'vendeur', valeurs)
    expect(demandes[0]?.appels).toContainEqual([
      'insert',
      { ...valeurs, offre_id: 'o1', auteur: 'vendeur' },
    ])
  })
})

describe('accepter une offre et suivre la vente', () => {
  const sansOptions = {
    accepte_le: '2026-11-17',
    honoraires_prevus: null,
    honoraires_part: null,
    notaire_vendeur_id: null,
    notaire_acquereur_id: null,
    compromis_prevu_le: null,
  }

  it('n’envoie pas les champs laissés vides, pour que la base garde ses valeurs', async () => {
    const { client, demandes } = fauxClientTables({
      accepter_offre: lignes([{ id: 'tr1' }]),
    })
    const resultat = await accepterOffre(client, 'o1', sansOptions)
    expect(resultat.ok && resultat.donnees.id).toBe('tr1')
    expect(demandes[0]?.appels[0]?.[2]).toEqual({ p_offre: 'o1', p_accepte_le: '2026-11-17' })
  })

  it('signale une transaction qui n’a pas été créée', async () => {
    const { client } = fauxClientTables({ accepter_offre: lignes([]) })
    expect((await accepterOffre(client, 'o1', sansOptions)).ok).toBe(false)
  })

  it('enregistre l’annulation d’une vente sur la bonne ligne', async () => {
    const { client, demandes } = fauxClientTables({
      transactions: { data: { id: 'tr1' }, error: null },
    })
    const valeurs = {
      etat: 'annulee' as const,
      annulee_le: '2026-11-17',
      motif_annulation: 'refus_pret' as const,
      motif_annulation_detail: '',
    }
    await annulerTransaction(client, 'tr1', valeurs)
    expect(demandes[0]?.appels).toContainEqual(['update', valeurs])
    expect(demandes[0]?.appels).toContainEqual(['eq', 'id', 'tr1'])
  })
})
