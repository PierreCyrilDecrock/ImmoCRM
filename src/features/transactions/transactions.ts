import type { SupabaseClient } from '@supabase/supabase-js'
import {
  appeler,
  creer,
  lire,
  listerPage,
  modifier,
  type Modification,
  type PageLignes,
  type Resultat,
} from '../../lib/donnees'
import type { Bien } from '../biens/biens'
import type { Contact } from '../contacts/contacts'
import type { Mandat } from '../mandats/regles-mandat'
import type {
  EtatTransaction,
  Offre,
  Transaction,
  ValeursAcceptation,
  ValeursAnnulation,
  ValeursEncaissement,
  ValeursOffre,
  ValeursPassage,
  ValeursRefus,
} from './regles-transaction'
import { toursDuPlusRecent, type AuteurTour, type TourOffre, type ValeursTour } from './tours-offre'

/**
 * Offres et transactions : lecture et écriture. Les règles (étapes, délais, saisies) sont dans
 * `regles-transaction.ts`. La base tient le reste à jour (migration 0022) : accepter une offre
 * crée la transaction, passe le bien « sous offre » et gagne le projet acquéreur ; l'acte
 * signé termine le mandat (le bien passe « vendu ») ; une annulation remet le bien en mandat
 * et rouvre le projet acquéreur.
 */

/** Une transaction avec ses fiches liées, pour l'affichage. */
export type TransactionAffichee = {
  id: string
  transaction: Transaction
  bien: Bien | null
  mandat: Mandat | null
  /** Le vendeur : le contact principal du projet de vente. */
  vendeur: Contact | null
  /** L'acquéreur principal et le co-acquéreur du projet d'achat. */
  acquereur: Contact | null
  coAcquereur: Contact | null
  notaireVendeur: Contact | null
  notaireAcquereur: Contact | null
}

/** Une offre avec son bien et son acquéreur, pour les listes des fiches. */
export type OffreAffichee = {
  id: string
  offre: Offre
  /** Ses tours de négociation, du plus récent au plus ancien ; le dernier est l'offre. */
  tours: TourOffre[]
  bien: Bien | null
  acquereur: Contact | null
  /** La transaction ouverte par l'offre acceptée, s'il y en a une. */
  transaction: Transaction | null
  /** Le bien de l'offre a déjà une vente en cours : une autre offre ne s'accepte pas. */
  venteEnCours: boolean
}

/** Au plus autant de transactions en cours sur le tableau du pipeline. */
export const MAX_TRANSACTIONS_PIPELINE = 200

export const TAILLE_PAGE_TRANSACTIONS = 50

function distincts(valeurs: readonly (string | null | undefined)[]): string[] {
  return [
    ...new Set(
      valeurs.filter((valeur): valeur is string => valeur !== null && valeur !== undefined),
    ),
  ]
}

/** Lit des lignes par leurs identifiants (archivées comprises) ; liste vide sans identifiant. */
async function parIdentifiants<
  T extends
    'biens' | 'contacts' | 'mandats' | 'projets_vendeurs' | 'projets_acquereurs' | 'transactions',
>(client: SupabaseClient, table: T, ids: string[]) {
  if (ids.length === 0) return { ok: true as const, donnees: { lignes: [], total: null } }
  return listerPage(client, table, {
    archives: 'avec',
    filtres: [{ colonne: 'id', genre: 'parmi', valeur: ids }],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: ids.length,
  })
}

/** Les biens de ces identifiants (archivés compris), pour l'export d'un contact. */
export async function lireBiensParIds(
  client: SupabaseClient,
  ids: string[],
): Promise<Resultat<Bien[]>> {
  const lu = await parIdentifiants(client, 'biens', distincts(ids))
  return lu.ok ? { ok: true, donnees: lu.donnees.lignes } : lu
}

/** Ajoute à chaque transaction son bien, son mandat et les parties (quatre lectures au plus). */
export async function completerTransactions(
  client: SupabaseClient,
  transactions: readonly Transaction[],
): Promise<Resultat<TransactionAffichee[]>> {
  const [biens, mandats, vendeurs, acquereurs] = await Promise.all([
    parIdentifiants(client, 'biens', distincts(transactions.map((t) => t.bien_id))),
    parIdentifiants(client, 'mandats', distincts(transactions.map((t) => t.mandat_id))),
    parIdentifiants(
      client,
      'projets_vendeurs',
      distincts(transactions.map((t) => t.projet_vendeur_id)),
    ),
    parIdentifiants(
      client,
      'projets_acquereurs',
      distincts(transactions.map((t) => t.projet_acquereur_id)),
    ),
  ])
  if (!biens.ok) return biens
  if (!mandats.ok) return mandats
  if (!vendeurs.ok) return vendeurs
  if (!acquereurs.ok) return acquereurs
  const projetsVendeurs = new Map(vendeurs.donnees.lignes.map((p) => [p.id, p]))
  const projetsAcquereurs = new Map(acquereurs.donnees.lignes.map((p) => [p.id, p]))
  const contacts = await parIdentifiants(
    client,
    'contacts',
    distincts([
      ...vendeurs.donnees.lignes.map((p) => p.contact_id),
      ...acquereurs.donnees.lignes.flatMap((p) => [p.contact_id, p.co_acquereur_id]),
      ...transactions.flatMap((t) => [t.notaire_vendeur_id, t.notaire_acquereur_id]),
    ]),
  )
  if (!contacts.ok) return contacts
  const parBien = new Map(biens.donnees.lignes.map((bien) => [bien.id, bien]))
  const parMandat = new Map(mandats.donnees.lignes.map((mandat) => [mandat.id, mandat]))
  const parContact = new Map(contacts.donnees.lignes.map((contact) => [contact.id, contact]))
  const contact = (id: string | null | undefined) =>
    id === null || id === undefined ? null : (parContact.get(id) ?? null)
  return {
    ok: true,
    donnees: transactions.map((transaction) => {
      const vendeur =
        transaction.projet_vendeur_id === null
          ? undefined
          : projetsVendeurs.get(transaction.projet_vendeur_id)
      const achat =
        transaction.projet_acquereur_id === null
          ? undefined
          : projetsAcquereurs.get(transaction.projet_acquereur_id)
      return {
        id: transaction.id,
        transaction,
        bien: parBien.get(transaction.bien_id) ?? null,
        mandat: parMandat.get(transaction.mandat_id) ?? null,
        vendeur: contact(vendeur?.contact_id),
        acquereur: contact(achat?.contact_id),
        coAcquereur: contact(achat?.co_acquereur_id),
        notaireVendeur: contact(transaction.notaire_vendeur_id),
        notaireAcquereur: contact(transaction.notaire_acquereur_id),
      }
    }),
  }
}

/** Le tableau du pipeline : les transactions en cours. `tronque` : il y en a plus que le maximum. */
export async function lirePipelineTransactions(
  client: SupabaseClient,
): Promise<Resultat<{ transactions: TransactionAffichee[]; tronque: boolean }>> {
  const page = await listerPage(client, 'transactions', {
    filtres: [{ colonne: 'etat', genre: 'egal', valeur: 'en_cours' }],
    tri: [{ colonne: 'etape_le' }, { colonne: 'created_at' }, { colonne: 'id' }],
    debut: 0,
    taille: MAX_TRANSACTIONS_PIPELINE,
    compter: true,
  })
  if (!page.ok) return page
  const transactions = await completerTransactions(client, page.donnees.lignes)
  if (!transactions.ok) return transactions
  const total = page.donnees.total ?? page.donnees.lignes.length
  return {
    ok: true,
    donnees: { transactions: transactions.donnees, tronque: total > MAX_TRANSACTIONS_PIPELINE },
  }
}

/** Une page des transactions terminées (vendues ou annulées), les plus récentes d'abord. */
export async function lirePageTransactionsParEtat(
  client: SupabaseClient,
  options: { etat: Exclude<EtatTransaction, 'en_cours'>; debut: number; compter: boolean },
): Promise<Resultat<PageLignes<TransactionAffichee>>> {
  const page = await listerPage(client, 'transactions', {
    filtres: [{ colonne: 'etat', genre: 'egal', valeur: options.etat }],
    tri: [
      {
        colonne: options.etat === 'vendue' ? 'honoraires_encaisses_le' : 'annulee_le',
        croissant: false,
      },
      { colonne: 'id' },
    ],
    debut: options.debut,
    taille: TAILLE_PAGE_TRANSACTIONS,
    compter: options.compter,
  })
  if (!page.ok) return page
  const lignes = await completerTransactions(client, page.donnees.lignes)
  if (!lignes.ok) return lignes
  return { ok: true, donnees: { lignes: lignes.donnees, total: page.donnees.total } }
}

/** Nombre de transactions de chaque état (vues de l'onglet). `null` : inconnu. */
export async function compterTransactionsParEtat(
  client: SupabaseClient,
): Promise<Record<EtatTransaction, number | null>> {
  const etats = ['en_cours', 'vendue', 'annulee'] as const
  const comptes = await Promise.all(
    etats.map((etat) =>
      listerPage(client, 'transactions', {
        filtres: [{ colonne: 'etat', genre: 'egal', valeur: etat }],
        tri: [{ colonne: 'id' }],
        debut: 0,
        taille: 1,
        compter: true,
      }),
    ),
  )
  const nombre = (rang: number) => {
    const compte = comptes[rang]
    return compte !== undefined && compte.ok ? compte.donnees.total : null
  }
  return { en_cours: nombre(0), vendue: nombre(1), annulee: nombre(2) }
}

/** Une transaction, avec ses fiches liées. */
export async function lireTransactionAffichee(
  client: SupabaseClient,
  id: string,
): Promise<Resultat<TransactionAffichee>> {
  const lu = await lire(client, 'transactions', id)
  if (!lu.ok) return lu
  const complet = await completerTransactions(client, [lu.donnees])
  if (!complet.ok) return complet
  const affichee = complet.donnees[0]
  return affichee === undefined
    ? { ok: false, erreur: { genre: 'introuvable', message: 'Transaction introuvable.' } }
    : { ok: true, donnees: affichee }
}

/** Ce à quoi une transaction est liée, pour les fiches et l'export d'un contact. */
export type LienTransaction =
  | { bienId: string }
  | { projetAcquereurIds: string[] }
  | { projetVendeurIds: string[] }
  | { mandatId: string }
  | { notaireId: string }

/** Les transactions liées à une fiche, la plus récente d'abord. */
export async function listerTransactionsLiees(
  client: SupabaseClient,
  lien: LienTransaction,
  archives: 'sans' | 'avec' = 'sans',
): Promise<Resultat<Transaction[]>> {
  const lire = (filtre: Parameters<typeof listerPage<'transactions'>>[2]['filtres']) =>
    listerPage(client, 'transactions', {
      archives,
      filtres: filtre ?? [],
      tri: [{ colonne: 'offre_acceptee_le', croissant: false }, { colonne: 'id' }],
      debut: 0,
      taille: 200,
    })
  if ('notaireId' in lien) {
    const [vendeur, acquereur] = await Promise.all([
      lire([{ colonne: 'notaire_vendeur_id', genre: 'egal', valeur: lien.notaireId }]),
      lire([{ colonne: 'notaire_acquereur_id', genre: 'egal', valeur: lien.notaireId }]),
    ])
    if (!vendeur.ok) return vendeur
    if (!acquereur.ok) return acquereur
    return { ok: true, donnees: [...vendeur.donnees.lignes, ...acquereur.donnees.lignes] }
  }
  if ('projetAcquereurIds' in lien || 'projetVendeurIds' in lien) {
    const ids = 'projetAcquereurIds' in lien ? lien.projetAcquereurIds : lien.projetVendeurIds
    if (ids.length === 0) return { ok: true, donnees: [] }
  }
  const page = await lire([
    'bienId' in lien
      ? { colonne: 'bien_id', genre: 'egal', valeur: lien.bienId }
      : 'mandatId' in lien
        ? { colonne: 'mandat_id', genre: 'egal', valeur: lien.mandatId }
        : 'projetAcquereurIds' in lien
          ? { colonne: 'projet_acquereur_id', genre: 'parmi', valeur: lien.projetAcquereurIds }
          : { colonne: 'projet_vendeur_id', genre: 'parmi', valeur: lien.projetVendeurIds },
  ])
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

// ---------------------------------------------------------------------------
// Offres
// ---------------------------------------------------------------------------

/** Au plus autant de tours lus pour les offres d'une fiche. */
const MAX_TOURS = 2000

/**
 * Les offres d'un projet d'achat ou d'un bien, la plus récente d'abord, avec leurs tours
 * et leur transaction.
 */
export async function listerOffres(
  client: SupabaseClient,
  lien: { projetAcquereurIds: string[] } | { bienId: string },
  archives: 'sans' | 'avec' = 'sans',
): Promise<Resultat<OffreAffichee[]>> {
  if ('projetAcquereurIds' in lien && lien.projetAcquereurIds.length === 0) {
    return { ok: true, donnees: [] }
  }
  const page = await listerPage(client, 'offres', {
    archives,
    filtres: [
      'bienId' in lien
        ? { colonne: 'bien_id', genre: 'egal', valeur: lien.bienId }
        : { colonne: 'projet_acquereur_id', genre: 'parmi', valeur: lien.projetAcquereurIds },
    ],
    tri: [
      { colonne: 'offre_le', croissant: false },
      { colonne: 'created_at', croissant: false },
      { colonne: 'id' },
    ],
    debut: 0,
    taille: 200,
  })
  if (!page.ok) return page
  const offres = page.donnees.lignes
  const idsBiens = distincts(offres.map((offre) => offre.bien_id))
  const [biens, projets, tours, transactions] = await Promise.all([
    parIdentifiants(client, 'biens', idsBiens),
    parIdentifiants(
      client,
      'projets_acquereurs',
      distincts(offres.map((offre) => offre.projet_acquereur_id)),
    ),
    offres.length === 0
      ? { ok: true as const, donnees: { lignes: [] as TourOffre[], total: null } }
      : listerPage(client, 'offres_tours', {
          filtres: [
            { colonne: 'offre_id', genre: 'parmi', valeur: offres.map((offre) => offre.id) },
          ],
          tri: [{ colonne: 'rang', croissant: false }, { colonne: 'id' }],
          debut: 0,
          taille: MAX_TOURS,
        }),
    // Les ventes de ces biens : celle de chaque offre acceptée, et une vente en cours.
    idsBiens.length === 0
      ? { ok: true as const, donnees: { lignes: [] as Transaction[], total: null } }
      : listerPage(client, 'transactions', {
          archives: 'avec',
          filtres: [{ colonne: 'bien_id', genre: 'parmi', valeur: idsBiens }],
          tri: [{ colonne: 'id' }],
          debut: 0,
          taille: 200,
        }),
  ])
  if (!biens.ok) return biens
  if (!projets.ok) return projets
  if (!tours.ok) return tours
  if (!transactions.ok) return transactions
  const contacts = await parIdentifiants(
    client,
    'contacts',
    distincts(projets.donnees.lignes.map((projet) => projet.contact_id)),
  )
  if (!contacts.ok) return contacts
  const parBien = new Map(biens.donnees.lignes.map((bien) => [bien.id, bien]))
  const parProjet = new Map(projets.donnees.lignes.map((projet) => [projet.id, projet]))
  const parContact = new Map(contacts.donnees.lignes.map((contact) => [contact.id, contact]))
  const parOffre = new Map(transactions.donnees.lignes.map((t) => [t.offre_id, t]))
  const enVente = new Set(
    transactions.donnees.lignes
      .filter((t) => t.etat === 'en_cours' && t.archived_at == null)
      .map((t) => t.bien_id),
  )
  return {
    ok: true,
    donnees: offres.map((offre) => {
      const projet = parProjet.get(offre.projet_acquereur_id)
      return {
        id: offre.id,
        offre,
        tours: toursDuPlusRecent(tours.donnees.lignes.filter((t) => t.offre_id === offre.id)),
        bien: parBien.get(offre.bien_id) ?? null,
        acquereur: projet === undefined ? null : (parContact.get(projet.contact_id) ?? null),
        transaction: parOffre.get(offre.id) ?? null,
        venteEnCours: enVente.has(offre.bien_id),
      }
    }),
  }
}

/** Enregistre une nouvelle offre d'un projet d'achat. */
export function creerOffre(
  client: SupabaseClient,
  projetAcquereurId: string,
  valeurs: ValeursOffre,
): Promise<Resultat<Offre>> {
  return creer(client, 'offres', { ...valeurs, projet_acquereur_id: projetAcquereurId })
}

/** Refuse une offre : la réponse est définitive. */
export function refuserOffre(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursRefus,
): Promise<Resultat<Offre>> {
  return modifier(client, 'offres', id, valeurs)
}

/** Ajoute un tour à une offre. La base lui donne son rang et met l'offre à jour. */
export function ajouterTour(
  client: SupabaseClient,
  offreId: string,
  auteur: AuteurTour,
  valeurs: ValeursTour,
): Promise<Resultat<TourOffre>> {
  return creer(client, 'offres_tours', { ...valeurs, offre_id: offreId, auteur })
}

/** Corrige un tour, le jour de sa saisie seulement (la base le vérifie). */
export function corrigerTour(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursTour,
): Promise<Resultat<TourOffre>> {
  return modifier(client, 'offres_tours', id, valeurs)
}

/**
 * Accepte une offre : la transaction est créée (au montant du dernier tour), le bien passe « sous offre » et le projet acquéreur est gagné, en une
 * seule opération. Renvoie la transaction.
 */
export async function accepterOffre(
  client: SupabaseClient,
  offreId: string,
  valeurs: ValeursAcceptation,
): Promise<Resultat<Transaction>> {
  const resultat = await appeler(client, 'accepter_offre', {
    p_offre: offreId,
    p_accepte_le: valeurs.accepte_le,
    ...(valeurs.honoraires_prevus === null
      ? {}
      : { p_honoraires_prevus: valeurs.honoraires_prevus }),
    ...(valeurs.honoraires_part === null ? {} : { p_honoraires_part: valeurs.honoraires_part }),
    ...(valeurs.notaire_vendeur_id === null
      ? {}
      : { p_notaire_vendeur: valeurs.notaire_vendeur_id }),
    ...(valeurs.notaire_acquereur_id === null
      ? {}
      : { p_notaire_acquereur: valeurs.notaire_acquereur_id }),
    ...(valeurs.compromis_prevu_le === null
      ? {}
      : { p_compromis_prevu_le: valeurs.compromis_prevu_le }),
  })
  if (!resultat.ok) return resultat
  const transaction = resultat.donnees[0]
  return transaction === undefined
    ? { ok: false, erreur: { genre: 'inconnue', message: 'La transaction n’a pas été créée.' } }
    : { ok: true, donnees: transaction }
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

/** Les champs d'une transaction que modifie le formulaire « Modifier » de sa fiche. */
export type ValeursTransaction = Pick<
  Modification<'transactions'>,
  | 'prix_vente'
  | 'honoraires_prevus'
  | 'honoraires_part'
  | 'notaire_vendeur_id'
  | 'notaire_acquereur_id'
  | 'compromis_prevu_le'
  | 'pret_limite_le'
  | 'acte_prevu_le'
  | 'notes'
>

export function modifierTransaction(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursTransaction,
): Promise<Resultat<Transaction>> {
  return modifier(client, 'transactions', id, valeurs)
}

/** Change l'étape d'une transaction, avec les dates que demandait le passage. */
export function changerEtapeTransaction(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursPassage,
): Promise<Resultat<Transaction>> {
  return modifier(client, 'transactions', id, valeurs)
}

/**
 * Les honoraires sont encaissés, avec leur date et le montant réellement reçu : la
 * transaction est vendue. Sert aussi à corriger un encaissement déjà noté (l'état ne change
 * pas : il reste « vendue »).
 */
export function encaisserHonoraires(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursEncaissement,
): Promise<Resultat<Transaction>> {
  return modifier(client, 'transactions', id, valeurs)
}

/** Annule la vente : le bien revient en mandat et le projet acquéreur rouvre (par la base). */
export function annulerTransaction(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursAnnulation,
): Promise<Resultat<Transaction>> {
  return modifier(client, 'transactions', id, valeurs)
}
