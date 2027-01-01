import type { Json } from '../../lib/types-base'
import type { LigneHistorique } from './historique'

let rang = 0

/** Une ligne d'historique inventée, pour les tests et la page Composants. */
export function ligneEssai(
  jour: string,
  champ: string,
  ancienne: Json,
  nouvelle: Json,
  reste: Partial<LigneHistorique> = {},
): LigneHistorique {
  rang += 1
  const moment = `${jour}T10:00:00+00:00`
  return {
    id: `ligne-${rang}`,
    user_id: 'u1',
    created_at: moment,
    updated_at: moment,
    change_le: moment,
    jour,
    objet: 'projets_vendeurs',
    objet_id: 'p1',
    champ,
    genre: 'evenement',
    ancienne,
    // La colonne n'est jamais vide, mais elle peut garder la valeur « rien » du JSON.
    nouvelle: nouvelle as LigneHistorique['nouvelle'],
    origine: 'fiche',
    contact_id: null,
    activite_id: null,
    ...reste,
  }
}

const etat = (valeur: string, etape: string, motif: string | null = null, rappel?: string) => ({
  etat: valeur,
  etape,
  motif_perte: motif,
  recontacter_le: rappel ?? null,
})

const fourchette = (basse: number, haute: number) => ({
  estimation_basse: basse,
  estimation_haute: haute,
})

/** Un projet de vente inventé : 98 jours jusqu'au mandat, dont 43 perdu puis repris. */
export const VENTE_ESSAI: readonly LigneHistorique[] = [
  ligneEssai('2027-01-12', 'etape', null, 'premier_contact'),
  ligneEssai('2027-01-12', 'sortie', null, etat('actif', 'premier_contact')),
  ligneEssai('2027-01-26', 'etape', 'premier_contact', 'decouverte'),
  ligneEssai('2027-01-26', 'prix_espere', null, 310000),
  ligneEssai('2027-01-26', 'echeance_souhaitee', null, '2027-04-30'),
  ligneEssai('2027-02-04', 'etape', 'decouverte', 'estimation'),
  ligneEssai('2027-02-04', 'estimation', fourchetteVide(), fourchette(260000, 275000)),
  ligneEssai('2027-02-06', 'avis_remis_le', null, '2027-02-06'),
  ligneEssai(
    '2027-02-18',
    'sortie',
    etat('actif', 'estimation'),
    etat('perdu', 'estimation', 'mandat_ailleurs'),
  ),
  ligneEssai(
    '2027-04-02',
    'sortie',
    etat('perdu', 'estimation', 'mandat_ailleurs'),
    etat('actif', 'estimation'),
  ),
  ligneEssai('2027-04-02', 'prix_espere', 310000, 298000),
  ligneEssai('2027-04-02', 'echeance_souhaitee', '2027-04-30', '2027-07-31'),
  ligneEssai('2027-04-09', 'etape', 'estimation', 'suivi'),
  ligneEssai('2027-04-09', 'estimation', fourchette(260000, 275000), fourchette(268000, 282000)),
  ligneEssai('2027-04-10', 'avis_remis_le', '2027-02-06', '2027-04-10'),
  ligneEssai('2027-04-20', 'etape', 'suivi', 'mandat_signe'),
  ligneEssai('2027-04-20', 'sortie', etat('actif', 'suivi'), etat('gagne', 'mandat_signe')),
  ligneEssai('2027-05-14', 'echeance_souhaitee', '2027-07-31', '2027-09-30'),
]

function fourchetteVide() {
  return { estimation_basse: null, estimation_haute: null }
}

/** La vie d'un bien inventé, du repérage à l'offre. */
export const BIEN_ESSAI: readonly LigneHistorique[] = (
  [
    ['2027-01-12', null, 'repere'],
    ['2027-02-04', 'repere', 'en_estimation'],
    ['2027-02-18', 'en_estimation', 'en_veille'],
    ['2027-04-02', 'en_veille', 'en_estimation'],
    ['2027-04-20', 'en_estimation', 'en_mandat'],
    ['2027-06-04', 'en_mandat', 'sous_offre'],
  ] as const
).map(([jour, de, vers]) => ligneEssai(jour, 'statut', de, vers, { objet: 'biens' }))

/** L'acte d'une vente inventée, repoussé deux fois : sur la vente, puis sur son échéance. */
export const ACTE_ESSAI: readonly LigneHistorique[] = [
  ligneEssai('2027-02-08', 'acte_prevu_le', null, '2027-05-07', { objet: 'transactions' }),
  ligneEssai('2027-05-03', 'echeance_le', '2027-05-07', '2027-05-28', {
    objet: 'transactions_echeances',
    objet_id: 'e1',
  }),
  ligneEssai('2027-05-25', 'echeance_le', '2027-05-28', '2027-06-11', {
    objet: 'transactions_echeances',
    objet_id: 'e1',
  }),
]

/** Une relance inventée, reportée trois fois. */
export const TACHE_ESSAI: readonly LigneHistorique[] = (
  [
    ['2027-06-01', '2027-06-01', '2027-06-04'],
    ['2027-06-04', '2027-06-04', '2027-06-09'],
    ['2027-06-09', '2027-06-09', '2027-06-18'],
  ] as const
).map(([jour, de, vers]) => ligneEssai(jour, 'echeance', de, vers, { objet: 'taches' }))

/** Une annonce inventée, dont le prix a baissé deux fois. */
export const ANNONCE_ESSAI: readonly LigneHistorique[] = (
  [
    ['2027-03-02', null, 249000],
    ['2027-04-06', 249000, 239000],
    ['2027-06-11', 239000, 229000],
  ] as const
).map(([jour, de, vers]) => ligneEssai(jour, 'prix', de, vers, { objet: 'annonces_pige' }))
