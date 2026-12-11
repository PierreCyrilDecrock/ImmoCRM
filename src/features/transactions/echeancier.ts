import { ajouterJours, ecartJours, estDateValide } from '../../lib/dates'
import type { Ligne } from '../../lib/donnees'
import { estJourNonOuvre, type RepereMandat } from '../mandats/regles-mandat'
import { finRetractationAcquereur, type Transaction } from './regles-transaction'

/**
 * Échéancier et checklist du dossier de vente (étape 2.4) : délais proposés à la signature du
 * compromis, état de chaque échéance, chronologie du dossier, avancement des pièces et
 * validation des saisies. Fonctions pures, testées. La base génère l'échéancier et la
 * checklist avec les mêmes délais (migration 0023) ; ces délais sont à faire valider par un
 * juriste.
 */

export type EcheanceVente = Ligne<'transactions_echeances'>
export type PieceVente = Ligne<'transactions_pieces'>

export type NatureEcheance =
  'retractation' | 'depot_pret' | 'obtention_pret' | 'condition_suspensive' | 'acte'

/**
 * Délais conseillés à la signature du compromis, en jours après sa date (mêmes valeurs que la
 * fonction `generer_echeancier_transaction` de la base ; réglables dans Réglages →
 * Automatisations). Ce sont des valeurs d'usage, à
 * corriger sur chaque dossier selon le compromis signé.
 */
export const DELAIS_ECHEANCIER = {
  /** Dépôt de la demande de prêt. */
  depotPret: 10,
  /** Obtention du prêt (condition suspensive ; au moins un mois selon le Code de la consommation). */
  obtentionPret: 45,
  /** Signature de l'acte prévue. */
  acte: 90,
} as const

/** Une échéance est « proche » à ce nombre de jours ou moins : elle passe dans les alertes. */
export const JOURS_ECHEANCE_PROCHE = 7

export const LONGUEURS_MAX_ECHEANCIER = {
  libelle: 200,
  note: 1000,
  noteVigilance: 1000,
  notePiece: 500,
} as const

/** Libellé par défaut de chaque nature d'échéance. */
export const LIBELLES_NATURE: Record<NatureEcheance, string> = {
  retractation: 'Fin du délai de rétractation de l’acquéreur',
  depot_pret: 'Dépôt de la demande de prêt',
  obtention_pret: 'Obtention du prêt',
  condition_suspensive: 'Condition suspensive',
  acte: 'Signature de l’acte',
}

/** Le jour donné, ou le premier jour ouvrable qui le suit (ni samedi, ni dimanche, ni férié). */
export function jourOuvrable(date: string): string {
  let jour = date
  while (estJourNonOuvre(jour)) jour = ajouterJours(jour, 1)
  return jour
}

/** Une échéance proposée : sa nature, son libellé et sa date. */
export type EcheanceProposee = { nature: NatureEcheance; libelle: string; date: string }

/**
 * L'échéancier proposé à la signature du compromis : fin du délai de rétractation de
 * l'acquéreur, dépôt de la demande de prêt et obtention du prêt (sauf achat sans prêt), acte.
 * Une date limite du prêt ou une date d'acte déjà notées sont reprises telles quelles ; les
 * autres tombent au premier jour ouvrable. Vide tant que le compromis n'est pas signé.
 */
export function echeancierPropose(
  transaction: Pick<
    Transaction,
    'compromis_le' | 'notification_le' | 'sans_pret' | 'pret_limite_le' | 'acte_prevu_le'
  >,
  /** Délais réglés dans Réglages → Automatisations (règle « Échéancier du compromis »). */
  delais: { depotPret: number; obtentionPret: number; acte: number } = DELAIS_ECHEANCIER,
): EcheanceProposee[] {
  const compromis = transaction.compromis_le
  const retractation = finRetractationAcquereur(transaction)
  if (compromis === null || retractation === null) return []
  const apres = (jours: number) => jourOuvrable(ajouterJours(compromis, jours))
  return [
    { nature: 'retractation', libelle: LIBELLES_NATURE.retractation, date: retractation },
    ...(transaction.sans_pret
      ? []
      : [
          {
            nature: 'depot_pret' as const,
            libelle: LIBELLES_NATURE.depot_pret,
            date: apres(delais.depotPret),
          },
          {
            nature: 'obtention_pret' as const,
            libelle: LIBELLES_NATURE.obtention_pret,
            date: transaction.pret_limite_le ?? apres(delais.obtentionPret),
          },
        ]),
    {
      nature: 'acte',
      libelle: LIBELLES_NATURE.acte,
      date: transaction.acte_prevu_le ?? apres(delais.acte),
    },
  ]
}

/** Où en est une échéance : tenue, en retard, proche (7 jours ou moins) ou à venir. */
export type StatutEcheance = 'faite' | 'en_retard' | 'proche' | 'a_venir'

export function statutEcheance(
  echeance: Pick<EcheanceVente, 'echeance_le' | 'faite_le'>,
  aujourdhui: string,
): StatutEcheance {
  if (echeance.faite_le !== null) return 'faite'
  const ecart = ecartJours(aujourdhui, echeance.echeance_le)
  if (ecart < 0) return 'en_retard'
  if (ecart <= JOURS_ECHEANCE_PROCHE) return 'proche'
  return 'a_venir'
}

/** Les échéances actives d'une vente, par date (puis par ordre de création). */
export function trierEcheances<E extends Pick<EcheanceVente, 'echeance_le' | 'created_at'>>(
  echeances: readonly E[],
): E[] {
  return [...echeances].sort(
    (a, b) =>
      a.echeance_le.localeCompare(b.echeance_le) || a.created_at.localeCompare(b.created_at),
  )
}

// ---------------------------------------------------------------------------
// Échéancier du dossier (chronologie et échéances réunies, étape G.3)
// ---------------------------------------------------------------------------

/** Une échéance à venir est signalée en ambre à ce nombre de jours ou moins (gris au-delà). */
export const JOURS_ECHEANCE_A_SURVEILLER = 15

/**
 * Le délai d'une échéance à tenir, en pastille : « Aujourd’hui », « Demain », « Dans 7 j »
 * (ambre à 15 jours ou moins, gris au-delà), « En retard de 3 j » (rouge). Le texte lu est la
 * phrase entière (« Dans 7 jours »).
 */
export function delaiEcheance(date: string, aujourdhui: string): RepereMandat {
  const ecart = ecartJours(aujourdhui, date)
  if (ecart < 0) {
    const jours = -ecart
    return {
      texte: `En retard de ${jours} j`,
      annonce: `En retard de ${jours} jour${jours === 1 ? '' : 's'}`,
      ton: 'danger',
    }
  }
  if (ecart === 0) return { texte: 'Aujourd’hui', annonce: 'Aujourd’hui', ton: 'alerte' }
  if (ecart === 1) return { texte: 'Demain', annonce: 'Demain', ton: 'alerte' }
  return {
    texte: `Dans ${ecart} j`,
    annonce: `Dans ${ecart} jours`,
    ton: ecart <= JOURS_ECHEANCE_A_SURVEILLER ? 'alerte' : 'neutre',
  }
}

/** Une ligne de l'échéancier : un moment fait, une échéance à venir ou en retard. */
export type MomentDossier = {
  cle: string
  date: string
  libelle: string
  /** La note de l'échéance, s'il y en a une. */
  note: string
  etat: 'fait' | 'a_venir' | 'en_retard'
  /** Le délai relatif d'une échéance à tenir (à venir ou en retard) ; `null` si c'est fait. */
  delai: RepereMandat | null
  /** L'échéance correspondante, si le moment en est une (pour la modifier). */
  echeanceId: string | null
}

/** L'échéancier en deux parts, de part et d'autre du trait « Aujourd’hui ». */
export type EcheancierDossier = {
  /** Ce qui est fait, puis ce qui est en retard, du plus ancien au plus récent. */
  passe: MomentDossier[]
  /** Ce qui vient, aujourd'hui compris, du plus proche au plus lointain. */
  aVenir: MomentDossier[]
}

type PourEcheancier = Pick<
  Transaction,
  | 'offre_acceptee_le'
  | 'compromis_prevu_le'
  | 'compromis_le'
  | 'notification_le'
  | 'sans_pret'
  | 'pret_limite_le'
  | 'accord_pret_le'
  | 'acte_prevu_le'
  | 'acte_le'
  | 'honoraires_encaisses_le'
  | 'vigilance_fonds_le'
  | 'annulee_le'
  | 'etat'
>

type EcheancePourDossier = Pick<
  EcheanceVente,
  'id' | 'nature' | 'libelle' | 'echeance_le' | 'faite_le' | 'note' | 'archived_at' | 'created_at'
>

/**
 * L'échéancier de la fiche de la vente, seul endroit où s'écrivent ses dates (règle 4) : les
 * étapes faites (offre acceptée, compromis signé et notifié, accord de prêt, acte, vigilance,
 * encaissement, annulation) et chaque échéance de l'échéancier, tenue (à sa date de
 * réalisation), à venir ou en retard, avec son délai relatif.
 *
 * - Une échéance tenue remplace la date clé qui dit la même chose (accord de prêt, acte).
 * - La fin du délai de rétractation passée est faite (le délai est purgé), même si la base ne
 *   la coche qu'au passage au financement.
 * - Les dates notées sur la vente sans échéance qui les porte (compromis prévu, délai de
 *   rétractation, date limite du prêt, acte prévu) y prennent place, pour n'être écrites
 *   qu'ici.
 * - Une vente terminée n'attend plus rien : ses échéances non tenues ne s'affichent pas.
 */
export function echeancierDossier(
  transaction: PourEcheancier,
  echeances: readonly EcheancePourDossier[],
  aujourdhui: string,
): EcheancierDossier {
  const actives = echeances.filter((echeance) => echeance.archived_at === null)
  const natures = new Set(actives.map((echeance) => echeance.nature))
  const enCours = transaction.etat === 'en_cours'
  const moments: { moment: MomentDossier; rang: number }[] = []
  const fait = (cle: string, date: string | null, libelle: string) => {
    if (date === null) return
    moments.push({
      moment: { cle, date, libelle, note: '', etat: 'fait', delai: null, echeanceId: null },
      rang: RANGS_DOSSIER[cle] ?? 4,
    })
  }
  const attendu = (cle: string, date: string | null, libelle: string) => {
    if (date === null || !enCours) return
    moments.push({
      moment: {
        cle,
        date,
        libelle,
        note: '',
        etat: date < aujourdhui ? 'en_retard' : 'a_venir',
        delai: delaiEcheance(date, aujourdhui),
        echeanceId: null,
      },
      rang: RANGS_DOSSIER[cle] ?? 4,
    })
  }

  fait('offre', transaction.offre_acceptee_le, 'Offre acceptée')
  if (transaction.compromis_le === null) {
    attendu('compromis', transaction.compromis_prevu_le, 'Signature du compromis')
  } else {
    fait('compromis', transaction.compromis_le, 'Compromis signé')
    if (
      transaction.notification_le !== null &&
      transaction.notification_le !== transaction.compromis_le
    ) {
      fait('notification', transaction.notification_le, 'Compromis notifié à l’acquéreur')
    }
  }
  if (!natures.has('retractation')) {
    const fin = finRetractationAcquereur(transaction)
    if (fin !== null && fin < aujourdhui) fait('retractation', fin, LIBELLES_NATURE.retractation)
    else attendu('retractation', fin, LIBELLES_NATURE.retractation)
  }
  if (!natures.has('obtention_pret')) {
    if (transaction.accord_pret_le !== null) {
      fait('pret', transaction.accord_pret_le, 'Accord de prêt')
    } else if (!transaction.sans_pret) {
      attendu('obtention_pret', transaction.pret_limite_le, LIBELLES_NATURE.obtention_pret)
    }
  }
  if (!natures.has('acte')) {
    if (transaction.acte_le !== null) fait('acte', transaction.acte_le, 'Acte signé')
    else attendu('acte', transaction.acte_prevu_le, LIBELLES_NATURE.acte)
  }
  fait('vigilance', transaction.vigilance_fonds_le, 'Vigilance sur l’origine des fonds')
  fait('honoraires', transaction.honoraires_encaisses_le, 'Honoraires encaissés')
  fait('annulation', transaction.annulee_le, 'Vente annulée')

  for (const echeance of actives) {
    const statut = statutEcheance(echeance, aujourdhui)
    // Le délai de rétractation passé est purgé : rien n'est en retard.
    const purge = echeance.nature === 'retractation' && statut === 'en_retard'
    const faite = statut === 'faite' || purge
    if (!enCours && !faite) continue
    moments.push({
      moment: {
        cle: `echeance-${echeance.id}`,
        date: echeance.faite_le ?? echeance.echeance_le,
        libelle: echeance.libelle,
        note: echeance.note,
        etat: faite ? 'fait' : statut === 'en_retard' ? 'en_retard' : 'a_venir',
        delai: faite ? null : delaiEcheance(echeance.echeance_le, aujourdhui),
        echeanceId: echeance.id,
      },
      rang: RANGS_DOSSIER[echeance.nature] ?? 4,
    })
  }

  // Par date ; à date égale, ce qui est fait d'abord, puis le retard, puis ce qui vient ; à
  // égalité encore, l'ordre du dossier (l'acte avant les honoraires signés le même jour),
  // puis l'ordre de création.
  const ordre = { fait: 0, en_retard: 1, a_venir: 2 }
  const tries = moments
    .map((entree, position) => ({ ...entree, position }))
    .sort(
      (a, b) =>
        a.moment.date.localeCompare(b.moment.date) ||
        ordre[a.moment.etat] - ordre[b.moment.etat] ||
        a.rang - b.rang ||
        a.position - b.position,
    )
    .map(({ moment }) => moment)
  return {
    passe: tries.filter((moment) => moment.etat !== 'a_venir'),
    aVenir: tries.filter((moment) => moment.etat === 'a_venir'),
  }
}

/** Rang d'un moment dans le déroulé d'une vente, pour départager deux moments du même jour. */
const RANGS_DOSSIER: Record<string, number> = {
  offre: 0,
  compromis: 1,
  notification: 1.5,
  retractation: 2,
  depot_pret: 3,
  condition_suspensive: 4,
  obtention_pret: 5,
  pret: 5,
  vigilance: 6,
  acte: 7,
  honoraires: 8,
  annulation: 9,
}

// ---------------------------------------------------------------------------
// Saisies
// ---------------------------------------------------------------------------

export type BrouillonEcheance = {
  libelle: string
  echeanceLe: string
  faite: boolean
  faiteLe: string
  note: string
}
export type ErreursEcheance = Partial<Record<keyof BrouillonEcheance, string>>
export type ValeursEcheance = {
  libelle: string
  echeance_le: string
  faite_le: string | null
  note: string
}

export function brouillonEcheance(
  echeance: Pick<EcheanceVente, 'libelle' | 'echeance_le' | 'faite_le' | 'note'> | null,
  aujourdhui: string,
): BrouillonEcheance {
  return {
    libelle: echeance?.libelle ?? '',
    echeanceLe: echeance?.echeance_le ?? '',
    faite: echeance !== null && echeance.faite_le !== null,
    faiteLe: echeance?.faite_le ?? aujourdhui,
    note: echeance?.note ?? '',
  }
}

/**
 * Vérifie la saisie d'une échéance (modification, ou nouvelle condition suspensive) : un
 * libellé, une date, et pour une échéance tenue le jour où elle l'a été (pas dans le futur).
 */
export function preparerEcheance(
  saisie: BrouillonEcheance,
  aujourdhui: string,
): { ok: true; valeurs: ValeursEcheance } | { ok: false; erreurs: ErreursEcheance } {
  const erreurs: ErreursEcheance = {}
  const libelle = saisie.libelle.trim()
  if (libelle === '') erreurs.libelle = 'Indiquez ce qui est attendu.'
  else if (libelle.length > LONGUEURS_MAX_ECHEANCIER.libelle) {
    erreurs.libelle = `${LONGUEURS_MAX_ECHEANCIER.libelle} caractères au plus.`
  }
  if (!estDateValide(saisie.echeanceLe)) erreurs.echeanceLe = 'Indiquez la date de l’échéance.'
  let faiteLe: string | null = null
  if (saisie.faite) {
    if (!estDateValide(saisie.faiteLe)) erreurs.faiteLe = 'Indiquez le jour où c’est fait.'
    else if (saisie.faiteLe > aujourdhui)
      erreurs.faiteLe = 'Cette date ne peut pas être dans le futur.'
    else faiteLe = saisie.faiteLe
  }
  const note = saisie.note.trim()
  if (note.length > LONGUEURS_MAX_ECHEANCIER.note) {
    erreurs.note = `${LONGUEURS_MAX_ECHEANCIER.note} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return { ok: true, valeurs: { libelle, echeance_le: saisie.echeanceLe, faite_le: faiteLe, note } }
}

/** Avancement de la checklist : pièces reçues sur pièces attendues (retirées exclues). */
export function avancementPieces(pieces: readonly Pick<PieceVente, 'recue_le' | 'archived_at'>[]): {
  recues: number
  total: number
} {
  const actives = pieces.filter((piece) => piece.archived_at === null)
  return {
    recues: actives.filter((piece) => piece.recue_le !== null).length,
    total: actives.length,
  }
}

/** Les pièces d'identité des parties (vigilance contre le blanchiment) qui manquent encore. */
export function identitesManquantes(
  pieces: readonly Pick<PieceVente, 'vigilance' | 'recue_le' | 'archived_at' | 'libelle'>[],
): string[] {
  return pieces
    .filter((piece) => piece.archived_at === null && piece.vigilance && piece.recue_le === null)
    .map((piece) => piece.libelle)
}

/** Le rang d'une pièce ajoutée : après la dernière. */
export function rangSuivant(pieces: readonly Pick<PieceVente, 'rang'>[]): number {
  return pieces.reduce((max, piece) => Math.max(max, piece.rang + 1), 0)
}

export type BrouillonPiece = { libelle: string; recue: boolean; recueLe: string; note: string }
export type ErreursPiece = Partial<Record<keyof BrouillonPiece, string>>
export type ValeursPiece = { libelle: string; recue_le: string | null; note: string }

export function brouillonPiece(
  piece: Pick<PieceVente, 'libelle' | 'recue_le' | 'note'> | null,
  aujourdhui: string,
): BrouillonPiece {
  return {
    libelle: piece?.libelle ?? '',
    recue: piece !== null && piece.recue_le !== null,
    recueLe: piece?.recue_le ?? aujourdhui,
    note: piece?.note ?? '',
  }
}

/** Vérifie la saisie d'une pièce : un nom, la date de réception si elle est reçue, une note courte. */
export function preparerPiece(
  saisie: BrouillonPiece,
  aujourdhui: string,
): { ok: true; valeurs: ValeursPiece } | { ok: false; erreurs: ErreursPiece } {
  const erreurs: ErreursPiece = {}
  const libelle = saisie.libelle.trim()
  if (libelle === '') erreurs.libelle = 'Indiquez le nom de la pièce.'
  else if (libelle.length > LONGUEURS_MAX_ECHEANCIER.libelle) {
    erreurs.libelle = `${LONGUEURS_MAX_ECHEANCIER.libelle} caractères au plus.`
  }
  let recueLe: string | null = null
  if (saisie.recue) {
    if (!estDateValide(saisie.recueLe)) erreurs.recueLe = 'Indiquez le jour de réception.'
    else if (saisie.recueLe > aujourdhui)
      erreurs.recueLe = 'Cette date ne peut pas être dans le futur.'
    else recueLe = saisie.recueLe
  }
  const note = saisie.note.trim()
  if (note.length > LONGUEURS_MAX_ECHEANCIER.notePiece) {
    erreurs.note = `${LONGUEURS_MAX_ECHEANCIER.notePiece} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return { ok: true, valeurs: { libelle, recue_le: recueLe, note } }
}

export type BrouillonVigilance = { faite: boolean; le: string; note: string }
export type ErreursVigilance = Partial<Record<keyof BrouillonVigilance, string>>
export type ValeursVigilance = { vigilance_fonds_le: string | null; vigilance_fonds_note: string }

/** Vérifie la case « vigilance sur l'origine des fonds effectuée » : une date passée, une note. */
export function preparerVigilance(
  saisie: BrouillonVigilance,
  aujourdhui: string,
): { ok: true; valeurs: ValeursVigilance } | { ok: false; erreurs: ErreursVigilance } {
  const erreurs: ErreursVigilance = {}
  let le: string | null = null
  if (saisie.faite) {
    if (!estDateValide(saisie.le)) erreurs.le = 'Indiquez le jour de la vérification.'
    else if (saisie.le > aujourdhui) erreurs.le = 'Cette date ne peut pas être dans le futur.'
    else le = saisie.le
  }
  const note = saisie.note.trim()
  if (note.length > LONGUEURS_MAX_ECHEANCIER.noteVigilance) {
    erreurs.note = `${LONGUEURS_MAX_ECHEANCIER.noteVigilance} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return { ok: true, valeurs: { vigilance_fonds_le: le, vigilance_fonds_note: note } }
}

/** L'alerte d'une échéance de vente en une ligne : « Obtention du prêt · dans 3 jours ». */
export function phraseEcheanceProche(jours: number): string {
  if (jours < -1) return `Dépassée depuis ${-jours} jours`
  if (jours === -1) return 'Dépassée depuis hier'
  if (jours === 0) return 'Aujourd’hui'
  if (jours === 1) return 'Demain'
  return `Dans ${jours} jours`
}
