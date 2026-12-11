import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, compter, listerPage, type Resultat } from '../../lib/donnees'
import { lireReglagesEtSauvegardes } from '../reglages/reglages'
import type { Tache } from '../taches/taches'
import { lireMandatAffiche, type MandatAffiche } from './mandats'
import type { Mandat } from './regles-mandat'
import {
  debutPeriode,
  visitesDepuis,
  type CanalCompteRendu,
  type CompteRendu,
  type VisiteFaite,
} from './suivi-vendeur'

/**
 * Comptes rendus au vendeur : lecture de ce qu'il faut pour les préparer, liste de ceux
 * envoyés, consignation de l'envoi. Les règles et le texte sont dans `suivi-vendeur.ts`.
 * La base tient la tâche de compte rendu à jour (migration 0021) ; rien ne part d'ici.
 */

/** Au plus autant de visites lues pour un compte rendu (bien au-delà de 15 jours de vente). */
const MAX_VISITES = 100

/** Les comptes rendus envoyés pour un mandat, du plus récent au plus ancien. */
export async function listerComptesRendus(
  client: SupabaseClient,
  mandatId: string,
): Promise<Resultat<CompteRendu[]>> {
  const page = await listerPage(client, 'mandats_comptes_rendus', {
    filtres: [{ colonne: 'mandat_id', genre: 'egal', valeur: mandatId }],
    tri: [{ colonne: 'envoye_le', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: 200,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Le nombre de visites faites sur le bien depuis le début du mandat (jusqu'à sa fin). */
export function compterVisitesDuMandat(
  client: SupabaseClient,
  mandat: Pick<Mandat, 'bien_id' | 'date_debut' | 'date_signature' | 'etat_le'>,
): Promise<Resultat<number>> {
  return compter(client, 'activites', {
    filtres: [
      { colonne: 'type', genre: 'egal', valeur: 'visite' },
      { colonne: 'bien_id', genre: 'egal', valeur: mandat.bien_id },
      {
        colonne: 'date_activite',
        genre: 'min',
        valeur: mandat.date_debut ?? mandat.date_signature,
      },
      ...(mandat.etat_le === null
        ? []
        : [{ colonne: 'date_activite' as const, genre: 'max' as const, valeur: mandat.etat_le }]),
    ],
  })
}

/** La tâche « Compte rendu au vendeur » à faire de ce mandat, s'il en a une. */
export async function tacheCompteRendu(
  client: SupabaseClient,
  mandatId: string,
): Promise<Resultat<Tache | null>> {
  const page = await listerPage(client, 'taches', {
    filtres: [
      { colonne: 'compte_rendu_mandat_id', genre: 'egal', valeur: mandatId },
      { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
    ],
    tri: [{ colonne: 'echeance' }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes[0] ?? null } : page
}

/** Tout ce qu'il faut pour préparer le compte rendu d'un mandat. */
export type DonneesCompteRendu = {
  affiche: MandatAffiche
  /** Premier jour et instant de la période couverte. */
  periode: { jour: string; instant: string }
  /** Le dernier compte rendu envoyé, s'il y en a un. */
  dernier: CompteRendu | null
  visites: VisiteFaite[]
  visitesPrevues: number
  demandes: number
  /** Le nom affiché (Réglages), pour signer ; vide s'il n'est pas connu. */
  signature: string
  tache: Tache | null
}

/**
 * Lit ce que le compte rendu reprend : les visites faites sur le bien depuis le dernier
 * compte rendu (ou le début du mandat), avec leurs retours ; les visites prévues ; les
 * demandes reçues sur ce bien pendant la période.
 */
export async function lireDonneesCompteRendu(
  client: SupabaseClient,
  mandatId: string,
  aujourdhui: string,
): Promise<Resultat<DonneesCompteRendu>> {
  const [lu, comptesRendus, tache, reglages] = await Promise.all([
    lireMandatAffiche(client, mandatId),
    listerComptesRendus(client, mandatId),
    tacheCompteRendu(client, mandatId),
    lireReglagesEtSauvegardes(client),
  ])
  if (!lu.ok) return lu
  if (!comptesRendus.ok) return comptesRendus
  if (!tache.ok) return tache
  const dernier = comptesRendus.donnees[0] ?? null
  const bilan = await lireBilanPeriode(client, lu.donnees.mandat, dernier, aujourdhui)
  if (!bilan.ok) return bilan

  return {
    ok: true,
    donnees: {
      affiche: lu.donnees,
      dernier,
      ...bilan.donnees,
      signature: reglages.ok ? reglages.donnees.reglages.nom_affiche : '',
      tache: tache.donnees,
    },
  }
}

/** Ce que reprendra le prochain compte rendu : la période, ses visites et ses demandes. */
export type BilanPeriode = Pick<
  DonneesCompteRendu,
  'periode' | 'visites' | 'visitesPrevues' | 'demandes'
>

/**
 * Lit le bilan de la période du prochain compte rendu : les visites faites sur le bien depuis
 * `dernier` (ou le début du mandat), avec leurs retours ; les visites prévues ; les demandes
 * reçues sur ce bien. Sert à la page du compte rendu et à la carte « Compte rendu dû » de la
 * fiche du mandat.
 */
export async function lireBilanPeriode(
  client: SupabaseClient,
  mandat: Pick<Mandat, 'bien_id' | 'date_debut' | 'date_signature'>,
  dernier: Pick<CompteRendu, 'envoye_le'> | null,
  aujourdhui: string,
): Promise<Resultat<BilanPeriode>> {
  const periode = debutPeriode(mandat, dernier)
  const [visites, prevues, demandes] = await Promise.all([
    listerPage(client, 'activites', {
      filtres: [
        { colonne: 'type', genre: 'egal', valeur: 'visite' },
        { colonne: 'bien_id', genre: 'egal', valeur: mandat.bien_id },
        { colonne: 'date_activite', genre: 'min', valeur: periode.jour },
      ],
      tri: [{ colonne: 'date_activite' }, { colonne: 'heure' }, { colonne: 'id' }],
      debut: 0,
      taille: MAX_VISITES,
    }),
    compter(client, 'taches', {
      filtres: [
        { colonne: 'categorie', genre: 'egal', valeur: 'visite' },
        { colonne: 'bien_id', genre: 'egal', valeur: mandat.bien_id },
        { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
        { colonne: 'echeance', genre: 'min', valeur: aujourdhui },
      ],
    }),
    // Les demandes portant sur ce bien, reçues (ou saisies) pendant la période.
    compter(client, 'projets_acquereurs', {
      archives: 'avec',
      filtres: [
        { colonne: 'bien_origine_id', genre: 'egal', valeur: mandat.bien_id },
        { colonne: 'created_at', genre: 'min', valeur: periode.instant },
      ],
    }),
  ])
  if (!visites.ok) return visites
  if (!prevues.ok) return prevues
  if (!demandes.ok) return demandes
  return {
    ok: true,
    donnees: {
      periode,
      visites: visitesDepuis(visites.donnees.lignes, periode.instant),
      visitesPrevues: prevues.donnees,
      demandes: demandes.donnees,
    },
  }
}

/**
 * Consigne l'envoi d'un compte rendu, fait par le mandataire depuis son application : le
 * journal, la liste des comptes rendus du mandat, la tâche faite et la suivante à 15 jours.
 */
export async function consignerCompteRendu(
  client: SupabaseClient,
  valeurs: {
    mandatId: string
    canal: CanalCompteRendu
    texte: string
    depuis: string
    nbVisites: number
  },
): Promise<Resultat<CompteRendu>> {
  const resultat = await appeler(client, 'envoyer_compte_rendu_vendeur', {
    p_mandat: valeurs.mandatId,
    p_canal: valeurs.canal,
    p_texte: valeurs.texte,
    p_depuis: valeurs.depuis,
    p_nb_visites: valeurs.nbVisites,
  })
  if (!resultat.ok) return resultat
  const compteRendu = resultat.donnees[0]
  return compteRendu === undefined
    ? { ok: false, erreur: { genre: 'inconnue', message: 'L’envoi n’a pas été consigné.' } }
    : { ok: true, donnees: compteRendu }
}
