import type { GenreEtiquette } from '../../components/Etiquette'
import {
  ajouterJours,
  ecartJours,
  estDateValide,
  formaterDate,
  formaterDateCourte,
  formaterJourMois,
} from '../../lib/dates'
import type { Ligne } from '../../lib/donnees'
import { formaterPrix } from '../../lib/nombres'
import { estJourNonOuvre } from '../mandats/regles-mandat'
import { lireMontant } from '../projets/pipeline-vendeur'

/**
 * Offres et transactions : étapes, libellés et règles de calcul (délai de rétractation de
 * l'acquéreur, prochaine échéance, critères de passage, saisies). Fonctions pures, testées ;
 * la base vérifie les mêmes contraintes (migration 0022). Voir docs/donnees.md, « Offres et
 * transactions ». Une transaction est un dossier de vente, de l'offre acceptée à
 * l'encaissement des honoraires.
 */

export type Offre = Ligne<'offres'>
export type Transaction = Ligne<'transactions'>

export type EtatOffre = 'en_cours' | 'acceptee' | 'refusee' | 'contre_proposition'
export type EtapeTransaction =
  'offre_acceptee' | 'compromis' | 'financement' | 'acte' | 'honoraires'
export type EtatTransaction = 'en_cours' | 'vendue' | 'annulee'
export type MotifAnnulation =
  | 'refus_pret'
  | 'retractation'
  | 'condition_suspensive'
  | 'desistement_acquereur'
  | 'desistement_vendeur'
  | 'autre'

type Option<V extends string> = { valeur: V; libelle: string }

const libelleDe = <V extends string>(options: readonly Option<V>[], valeur: string | null) =>
  options.find((option) => option.valeur === valeur)?.libelle ?? valeur ?? ''

/** Les étapes, dans l'ordre, avec le critère qui permet d'en sortir (cadrage). */
export const ETAPES_TRANSACTION: readonly (Option<EtapeTransaction> & { critere: string })[] = [
  { valeur: 'offre_acceptee', libelle: 'Offre acceptée', critere: 'Prix, conditions' },
  { valeur: 'compromis', libelle: 'Compromis', critere: 'Rétractation 10 j' },
  { valeur: 'financement', libelle: 'Financement', critere: 'Accord de prêt' },
  { valeur: 'acte', libelle: 'Acte', critere: 'Chez le notaire' },
  { valeur: 'honoraires', libelle: 'Honoraires', critere: 'Encaissés' },
]

export const ETATS_TRANSACTION: readonly (Option<EtatTransaction> & { genre: GenreEtiquette })[] = [
  { valeur: 'en_cours', libelle: 'En cours', genre: 'info' },
  { valeur: 'vendue', libelle: 'Vendue', genre: 'succes' },
  { valeur: 'annulee', libelle: 'Annulée', genre: 'neutre' },
]

export const ETATS_OFFRE: readonly (Option<EtatOffre> & { genre: GenreEtiquette })[] = [
  { valeur: 'en_cours', libelle: 'En attente', genre: 'info' },
  { valeur: 'contre_proposition', libelle: 'Contre-proposition', genre: 'alerte' },
  { valeur: 'acceptee', libelle: 'Acceptée', genre: 'succes' },
  { valeur: 'refusee', libelle: 'Refusée', genre: 'neutre' },
]

/** Les motifs d'annulation, gardés pour les statistiques. */
export const MOTIFS_ANNULATION: readonly Option<MotifAnnulation>[] = [
  { valeur: 'refus_pret', libelle: 'Refus de prêt' },
  { valeur: 'retractation', libelle: 'Rétractation de l’acquéreur' },
  { valeur: 'condition_suspensive', libelle: 'Autre condition suspensive non réalisée' },
  { valeur: 'desistement_acquereur', libelle: 'Désistement de l’acquéreur' },
  { valeur: 'desistement_vendeur', libelle: 'Désistement du vendeur' },
  { valeur: 'autre', libelle: 'Autre' },
]

/** Délai de rétractation de l'acquéreur après le compromis (Code de la construction). */
export const JOURS_RETRACTATION_ACQUEREUR = 10

export const LONGUEURS_MAX_TRANSACTION = {
  conditions: 2000,
  details: 1000,
  motif: 500,
  notes: 2000,
} as const

export const libelleEtapeTransaction = (etape: string) => libelleDe(ETAPES_TRANSACTION, etape)
export const libelleEtatTransaction = (etat: string) => libelleDe(ETATS_TRANSACTION, etat)
export const libelleMotifAnnulation = (motif: string | null) => libelleDe(MOTIFS_ANNULATION, motif)
export const libelleEtatOffre = (etat: string) => libelleDe(ETATS_OFFRE, etat)
export const genreEtatOffre = (etat: string): GenreEtiquette =>
  ETATS_OFFRE.find((option) => option.valeur === etat)?.genre ?? 'neutre'

/** L'état montré sur une offre : une offre acceptée dont la vente a été annulée le dit. */
export function etatOffreAffiche(
  offre: Pick<Offre, 'etat'>,
  transaction: Pick<Transaction, 'etat'> | null,
): { libelle: string; genre: GenreEtiquette } {
  if (offre.etat === 'acceptee' && transaction?.etat === 'annulee') {
    return { libelle: 'Acceptée, vente annulée', genre: 'neutre' }
  }
  return { libelle: libelleEtatOffre(offre.etat), genre: genreEtatOffre(offre.etat) }
}

export const genreEtatTransaction = (etat: string): GenreEtiquette =>
  ETATS_TRANSACTION.find((option) => option.valeur === etat)?.genre ?? 'neutre'

export function estEtapeTransaction(valeur: string): valeur is EtapeTransaction {
  return ETAPES_TRANSACTION.some((etape) => etape.valeur === valeur)
}

/** Le rang d'une étape (0 pour « Offre acceptée ») ; -1 si elle est inconnue. */
export function rangEtape(etape: string): number {
  return ETAPES_TRANSACTION.findIndex((option) => option.valeur === etape)
}

// ---------------------------------------------------------------------------
// Offres
// ---------------------------------------------------------------------------

/** Le prix auquel l'offre se conclut si elle est acceptée : la contre-proposition, s'il y en a une en cours. */
export function prixOffre(offre: Pick<Offre, 'etat' | 'montant' | 'contre_montant'>): number {
  return offre.etat === 'contre_proposition' && offre.contre_montant !== null
    ? offre.contre_montant
    : offre.montant
}

/** Une offre attend encore la réponse du vendeur ou de l'acquéreur. */
export function offreOuverte(offre: Pick<Offre, 'etat' | 'archived_at'>): boolean {
  return (
    offre.archived_at === null && (offre.etat === 'en_cours' || offre.etat === 'contre_proposition')
  )
}

/**
 * L'offre en une ligne : « 235 000 € le 3 déc. 2026 · contre-proposition 241 000 € »,
 * « 225 000 € le 1 déc. 2026 · refusée le 2 déc. 2026 », « … · valable jusqu’au 10 déc. 2026 ».
 */
export function resumeOffre(
  offre: Pick<
    Offre,
    'etat' | 'montant' | 'offre_le' | 'validite_le' | 'contre_montant' | 'contre_le' | 'reponse_le'
  >,
): string {
  const morceaux = [`${formaterPrix(offre.montant)} le ${formaterDate(offre.offre_le)}`]
  if (offre.contre_montant !== null) {
    morceaux.push(`contre-proposition ${formaterPrix(offre.contre_montant)}`)
  }
  if (offre.etat === 'refusee' && offre.reponse_le !== null) {
    morceaux.push(`refusée le ${formaterDate(offre.reponse_le)}`)
  } else if (offre.etat === 'acceptee' && offre.reponse_le !== null) {
    morceaux.push(`acceptée le ${formaterDate(offre.reponse_le)}`)
  } else if (offre.validite_le !== null) {
    morceaux.push(`valable jusqu’au ${formaterDate(offre.validite_le)}`)
  }
  return morceaux.join(' · ')
}

/** L'offre a dépassé sa date de validité sans réponse. */
export function offreExpiree(
  offre: Pick<Offre, 'etat' | 'validite_le' | 'archived_at'>,
  aujourdhui: string,
): boolean {
  return offreOuverte(offre) && offre.validite_le !== null && offre.validite_le < aujourdhui
}

/** L'offre s'accepte après le dernier jour de sa validité : à confirmer. */
export function acceptationHorsValidite(
  offre: Pick<Offre, 'validite_le'>,
  accepteLe: string,
): boolean {
  return offre.validite_le !== null && accepteLe > offre.validite_le
}

export type BrouillonOffre = {
  bienId: string
  montant: string
  offreLe: string
  validiteLe: string
  conditions: string
}

export type ErreursOffre = Partial<Record<keyof BrouillonOffre, string>>

export type ValeursOffre = {
  bien_id: string
  montant: number
  offre_le: string
  validite_le: string | null
  conditions: string
}

/** Vérifie la saisie d'une nouvelle offre : un bien, un montant, une date passée, une validité après l'offre. */
export function preparerOffre(
  saisie: BrouillonOffre,
  aujourdhui: string,
): { ok: true; valeurs: ValeursOffre } | { ok: false; erreurs: ErreursOffre } {
  const erreurs: ErreursOffre = {}
  if (saisie.bienId === '') erreurs.bienId = 'Choisissez le bien de l’offre.'
  const montant = lireMontant(saisie.montant)
  if (montant === null) erreurs.montant = 'Indiquez le montant de l’offre.'
  else if (montant === 'invalide' || montant <= 0) erreurs.montant = 'Montant illisible.'
  if (!estDateValide(saisie.offreLe)) erreurs.offreLe = 'Indiquez la date de l’offre.'
  else if (saisie.offreLe > aujourdhui)
    erreurs.offreLe = 'L’offre ne peut pas être datée dans le futur.'
  const validite = saisie.validiteLe.trim()
  if (validite !== '') {
    if (!estDateValide(validite)) erreurs.validiteLe = 'Date illisible.'
    else if (estDateValide(saisie.offreLe) && validite < saisie.offreLe) {
      erreurs.validiteLe = 'La validité finit au plus tôt le jour de l’offre.'
    }
  }
  const conditions = saisie.conditions.trim()
  if (conditions.length > LONGUEURS_MAX_TRANSACTION.conditions) {
    erreurs.conditions = `${LONGUEURS_MAX_TRANSACTION.conditions} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0 || typeof montant !== 'number') return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: {
      bien_id: saisie.bienId,
      montant,
      offre_le: saisie.offreLe,
      validite_le: validite === '' ? null : validite,
      conditions,
    },
  }
}

/** La réponse du vendeur à une offre en attente : un refus, ou une contre-proposition. */
export type BrouillonReponse = {
  reponse: 'refus' | 'contre'
  le: string
  contreMontant: string
  details: string
}

export type ErreursReponse = Partial<Record<keyof BrouillonReponse, string>>

export type ValeursReponse =
  | { etat: 'refusee'; reponse_le: string; details: string }
  | { etat: 'contre_proposition'; contre_montant: number; contre_le: string; details: string }

/** Vérifie la réponse à une offre (refus ou contre-proposition) et prépare l'enregistrement. */
export function preparerReponse(
  offre: Pick<Offre, 'etat' | 'offre_le' | 'montant'>,
  saisie: BrouillonReponse,
  aujourdhui: string,
): { ok: true; valeurs: ValeursReponse } | { ok: false; erreurs: ErreursReponse } {
  const erreurs: ErreursReponse = {}
  if (!estDateValide(saisie.le)) erreurs.le = 'Indiquez la date de la réponse.'
  else if (saisie.le > aujourdhui) erreurs.le = 'La réponse ne peut pas être datée dans le futur.'
  else if (saisie.le < offre.offre_le) erreurs.le = 'La réponse suit l’offre.'
  const details = saisie.details.trim()
  if (details.length > LONGUEURS_MAX_TRANSACTION.details) {
    erreurs.details = `${LONGUEURS_MAX_TRANSACTION.details} caractères au plus.`
  }
  let contre: number | null = null
  if (saisie.reponse === 'contre') {
    if (offre.etat !== 'en_cours') {
      erreurs.reponse = 'Une contre-proposition répond à une offre en attente.'
    }
    const lu = lireMontant(saisie.contreMontant)
    if (lu === null) erreurs.contreMontant = 'Indiquez le montant demandé par le vendeur.'
    else if (lu === 'invalide' || lu <= 0) erreurs.contreMontant = 'Montant illisible.'
    else if (lu < offre.montant) {
      erreurs.contreMontant = `Le vendeur ne demande pas moins que l’offre, de ${formaterPrix(offre.montant)}.`
    } else contre = lu
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return {
    ok: true,
    valeurs:
      saisie.reponse === 'refus' || contre === null
        ? { etat: 'refusee', reponse_le: saisie.le, details }
        : { etat: 'contre_proposition', contre_montant: contre, contre_le: saisie.le, details },
  }
}

/** Les honoraires proposés à l'acceptation : le pourcentage du mandat appliqué au prix, sinon son montant. */
export function honorairesProposes(
  mandat: { honoraires_montant: number | null; honoraires_pourcentage: number | null } | null,
  prix: number,
): number | null {
  if (mandat === null) return null
  if (mandat.honoraires_pourcentage !== null) {
    return Math.round((prix * mandat.honoraires_pourcentage) / 100)
  }
  return mandat.honoraires_montant
}

export type BrouillonAcceptation = {
  accepteLe: string
  honoraires: string
  part: string
  compromisPrevuLe: string
  notaireVendeurId: string | null
  notaireAcquereurId: string | null
}

export type ErreursAcceptation = Partial<Record<keyof BrouillonAcceptation, string>>

export type ValeursAcceptation = {
  accepte_le: string
  honoraires_prevus: number | null
  honoraires_part: number | null
  compromis_prevu_le: string | null
  notaire_vendeur_id: string | null
  notaire_acquereur_id: string | null
}

/** Vérifie l'acceptation d'une offre : la date, les honoraires et la part, les notaires. */
export function preparerAcceptation(
  offre: Pick<Offre, 'offre_le'>,
  saisie: BrouillonAcceptation,
  aujourdhui: string,
): { ok: true; valeurs: ValeursAcceptation } | { ok: false; erreurs: ErreursAcceptation } {
  const erreurs: ErreursAcceptation = {}
  if (!estDateValide(saisie.accepteLe)) erreurs.accepteLe = 'Indiquez le jour de l’acceptation.'
  else if (saisie.accepteLe > aujourdhui)
    erreurs.accepteLe = 'L’acceptation ne peut pas être datée dans le futur.'
  else if (saisie.accepteLe < offre.offre_le) erreurs.accepteLe = 'L’acceptation suit l’offre.'
  const lireOptionnel = (texte: string, cle: 'honoraires' | 'part'): number | null => {
    const lu = lireMontant(texte)
    if (lu === 'invalide') {
      erreurs[cle] = 'Montant illisible.'
      return null
    }
    return lu
  }
  const honoraires = lireOptionnel(saisie.honoraires, 'honoraires')
  const part = lireOptionnel(saisie.part, 'part')
  if (honoraires !== null && part !== null && part > honoraires) {
    erreurs.part = 'Votre part ne dépasse pas les honoraires.'
  }
  const prevu = saisie.compromisPrevuLe.trim()
  if (prevu !== '') {
    if (!estDateValide(prevu)) erreurs.compromisPrevuLe = 'Date illisible.'
    else if (estDateValide(saisie.accepteLe) && prevu < saisie.accepteLe) {
      erreurs.compromisPrevuLe = 'Le compromis suit l’acceptation.'
    }
  }
  if (saisie.notaireVendeurId !== null && saisie.notaireVendeurId === saisie.notaireAcquereurId) {
    erreurs.notaireAcquereurId =
      'Les deux parties ont chacune leur notaire : choisissez-en un autre, ou laissez vide.'
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: {
      accepte_le: saisie.accepteLe,
      honoraires_prevus: honoraires,
      honoraires_part: part,
      compromis_prevu_le: prevu === '' ? null : prevu,
      notaire_vendeur_id: saisie.notaireVendeurId,
      notaire_acquereur_id: saisie.notaireAcquereurId,
    },
  }
}

// ---------------------------------------------------------------------------
// Délai de rétractation et échéances
// ---------------------------------------------------------------------------

/**
 * Dernier jour du délai de rétractation de l'acquéreur : 10 jours à compter du lendemain de
 * la notification du compromis (le jour du compromis si elle n'est pas notée, remise en main
 * propre) ; un délai qui expirerait un samedi, un dimanche ou un jour férié est prorogé au
 * premier jour ouvrable suivant. `null` tant que le compromis n'est pas signé.
 */
export function finRetractationAcquereur(
  transaction: Pick<Transaction, 'compromis_le' | 'notification_le'>,
): string | null {
  const depart = transaction.notification_le ?? transaction.compromis_le
  if (depart === null) return null
  let fin = ajouterJours(depart, JOURS_RETRACTATION_ACQUEREUR)
  while (estJourNonOuvre(fin)) fin = ajouterJours(fin, 1)
  return fin
}

/** Le délai de rétractation est purgé : le compromis est signé et son dernier jour est passé. */
export function retractationPurgee(
  transaction: Pick<Transaction, 'compromis_le' | 'notification_le'>,
  aujourdhui: string,
): boolean {
  const fin = finRetractationAcquereur(transaction)
  return fin !== null && aujourdhui > fin
}

/** La prochaine échéance d'un dossier : ce qui est attendu, et pour quand (si c'est connu). */
export type Echeance = { libelle: string; date: string | null }

/**
 * La prochaine échéance d'une transaction en cours, selon son étape : le compromis prévu, la
 * fin du délai de rétractation, la date limite d'obtention du prêt, l'acte prévu, puis
 * l'encaissement des honoraires. `null` pour une transaction terminée.
 */
export function prochaineEcheance(
  transaction: Pick<
    Transaction,
    | 'etat'
    | 'etape'
    | 'compromis_prevu_le'
    | 'compromis_le'
    | 'notification_le'
    | 'sans_pret'
    | 'accord_pret_le'
    | 'pret_limite_le'
    | 'acte_prevu_le'
  >,
  aujourdhui: string,
): Echeance | null {
  if (transaction.etat !== 'en_cours') return null
  switch (transaction.etape) {
    case 'offre_acceptee':
      return { libelle: 'Compromis', date: transaction.compromis_prevu_le }
    case 'compromis': {
      const fin = finRetractationAcquereur(transaction)
      if (fin !== null && aujourdhui <= fin) return { libelle: 'Fin de rétractation', date: fin }
      return transaction.sans_pret || transaction.accord_pret_le !== null
        ? { libelle: 'Acte', date: transaction.acte_prevu_le }
        : { libelle: 'Accord de prêt', date: transaction.pret_limite_le }
    }
    case 'financement':
      return transaction.sans_pret || transaction.accord_pret_le !== null
        ? { libelle: 'Acte', date: transaction.acte_prevu_le }
        : { libelle: 'Accord de prêt', date: transaction.pret_limite_le }
    case 'acte':
      return { libelle: 'Acte', date: transaction.acte_prevu_le }
    default:
      return { libelle: 'Honoraires à encaisser', date: null }
  }
}

/**
 * L'échéance en une ligne de carte : « Fin de rétractation · jeudi », « Acte · ven. 12 mars »,
 * « Accord de prêt · dépassé de 3 j » (en rouge) ; « Accord de prêt · date à noter » sans date.
 */
export function ligneEcheance(
  echeance: Echeance | null,
  aujourdhui: string,
  jourEnMots: (date: string, aujourdhui: string) => string,
): { texte: string; alerte: boolean } {
  if (echeance === null) return { texte: '', alerte: false }
  if (echeance.date === null) {
    return echeance.libelle === 'Honoraires à encaisser'
      ? { texte: echeance.libelle, alerte: false }
      : { texte: `${echeance.libelle} · date à noter`, alerte: false }
  }
  const ecart = ecartJours(aujourdhui, echeance.date)
  if (ecart < 0) {
    return { texte: `${echeance.libelle} · dépassé de ${-ecart} j`, alerte: true }
  }
  return { texte: `${echeance.libelle} · ${jourEnMots(echeance.date, aujourdhui)}`, alerte: false }
}

/** Les honoraires d'une carte : « Honoraires 12 050 € · ma part 7 000 € », ou ce qui est connu. */
export function resumeHonorairesTransaction(
  transaction: Pick<Transaction, 'honoraires_prevus' | 'honoraires_part'>,
): string {
  const { honoraires_prevus: prevus, honoraires_part: part } = transaction
  if (prevus === null && part === null) return 'Honoraires à préciser'
  const morceaux = [
    prevus === null ? null : `Honoraires ${formaterPrix(prevus)}`,
    part === null ? null : `ma part ${formaterPrix(part)}`,
  ].filter((morceau) => morceau !== null)
  const texte = morceaux.join(' · ')
  return texte.charAt(0).toLocaleUpperCase('fr') + texte.slice(1)
}

/**
 * L'encaissement des honoraires en une ligne : « 7 000 € encaissés le 12/12/2026 (prévu
 * 7 500 €, écart −500 €) », ou « Prévu le 15/02/2027 » tant que rien n'est encaissé.
 */
export function resumeEncaissement(
  transaction: Pick<
    Transaction,
    | 'etat'
    | 'honoraires_prevus'
    | 'honoraires_part'
    | 'honoraires_encaisses'
    | 'honoraires_encaisses_le'
    | 'honoraires_encaissement_prevu_le'
    | 'acte_prevu_le'
    | 'acte_le'
  >,
): string {
  const attendu = montantAttendu(transaction)
  if (transaction.honoraires_encaisses_le !== null) {
    const recu = transaction.honoraires_encaisses ?? attendu
    const le = formaterDate(transaction.honoraires_encaisses_le)
    if (recu === null) return `Encaissés le ${le}`
    const ecart = attendu === null ? 0 : recu - attendu
    const detail =
      ecart === 0 || attendu === null
        ? ''
        : ` (prévu ${formaterPrix(attendu)}, écart ${ecart > 0 ? '+' : '−'}${formaterPrix(Math.abs(ecart))})`
    return `${formaterPrix(recu)} encaissés le ${le}${detail}`
  }
  if (transaction.etat === 'annulee') return 'Rien à encaisser (vente annulée)'
  const prevu =
    transaction.honoraires_encaissement_prevu_le ?? transaction.acte_le ?? transaction.acte_prevu_le
  return prevu === null ? 'Date à préciser' : `Prévu le ${formaterDate(prevu)}`
}

/**
 * Les parties d'une vente en une ligne : « Vendeur → Acquéreur » (« et Co-acquéreur »). Une
 * partie inconnue (fiche supprimée, projet sans contact) est dite « ? ».
 */
export function resumeParties(
  vendeur: string | null,
  acquereur: string | null,
  coAcquereur: string | null,
): string {
  const achat =
    acquereur === null ? '?' : coAcquereur === null ? acquereur : `${acquereur} et ${coAcquereur}`
  return `${vendeur ?? '?'} → ${achat}`
}

/**
 * Les parties sous le titre de la fiche de la vente (règle 13) : « Camille Exemple, vendeur →
 * Noa Fictif, acquéreur » ; « Noa Fictif et Lou Essai, acquéreurs » à deux. Une partie
 * introuvable (fiche supprimée) est dite « inconnu ».
 */
export function lignePartiesVente(
  vendeur: string | null,
  acquereur: string | null,
  coAcquereur: string | null,
): string {
  const vente = vendeur === null ? 'Vendeur inconnu' : `${vendeur}, vendeur`
  const achat =
    acquereur === null
      ? 'acquéreur inconnu'
      : coAcquereur === null
        ? `${acquereur}, acquéreur`
        : `${acquereur} et ${coAcquereur}, acquéreurs`
  return `${vente} → ${achat}`
}

/** Le lien vers un projet, nommé par sa personne : « Projet de vente de Camille Exemple ». */
export function titreLienProjet(genre: 'vente' | 'achat', nom: string | null): string {
  const projet = genre === 'vente' ? 'Projet de vente' : 'Projet d’achat'
  return nom === null ? projet : `${projet} de ${nom}`
}

/** Les transactions d'une colonne, les plus anciennes dans l'étape d'abord. */
export function grouperParEtapeTransaction<
  P extends { transaction: Pick<Transaction, 'etape' | 'etape_le' | 'created_at'> },
>(transactions: readonly P[]): { etape: EtapeTransaction; transactions: P[] }[] {
  return ETAPES_TRANSACTION.map(({ valeur }) => ({
    etape: valeur,
    transactions: transactions
      .filter(({ transaction }) => transaction.etape === valeur)
      .sort(
        (a, b) =>
          a.transaction.etape_le.localeCompare(b.transaction.etape_le) ||
          a.transaction.created_at.localeCompare(b.transaction.created_at),
      ),
  }))
}

// ---------------------------------------------------------------------------
// Passage d'une étape à l'autre
// ---------------------------------------------------------------------------

type PourPassage = Pick<
  Transaction,
  | 'etat'
  | 'etape'
  | 'offre_acceptee_le'
  | 'compromis_le'
  | 'notification_le'
  | 'sans_pret'
  | 'accord_pret_le'
  | 'acte_le'
>

/** Ce que demande l'arrivée à une étape, en plus de ce que demandaient les précédentes. */
export type InformationPassage = 'compromis' | 'financement' | 'acte'

/**
 * Les informations à saisir pour arriver à `cible` (dans l'ordre) ; le délai de rétractation,
 * lui, ne se saisit pas : il doit être passé (voir `blocagePassage`). Revenir en arrière ne
 * demande rien.
 */
export function informationsManquantes(
  transaction: PourPassage,
  cible: EtapeTransaction,
): InformationPassage[] {
  const rang = rangEtape(cible)
  const manquantes: InformationPassage[] = []
  if (rang >= rangEtape('compromis') && transaction.compromis_le === null) {
    manquantes.push('compromis')
  }
  if (rang >= rangEtape('acte') && !transaction.sans_pret && transaction.accord_pret_le === null) {
    manquantes.push('financement')
  }
  if (rang >= rangEtape('honoraires') && transaction.acte_le === null) manquantes.push('acte')
  return manquantes
}

/**
 * Pourquoi la transaction ne peut pas aller à `cible`, en une phrase ; `null` si elle le peut
 * (les informations manquantes se saisissent alors dans la fenêtre de passage).
 */
export function blocagePassage(
  transaction: PourPassage,
  cible: EtapeTransaction,
  aujourdhui: string,
): string | null {
  if (transaction.etat !== 'en_cours') return 'Cette transaction est terminée.'
  if (transaction.acte_le !== null && cible !== 'honoraires') {
    return 'L’acte est signé : la transaction reste à l’étape « Honoraires ».'
  }
  if (rangEtape(cible) >= rangEtape('financement') && transaction.compromis_le === null) {
    return 'Passez d’abord au compromis : le financement suit la fin du délai de rétractation de l’acquéreur.'
  }
  if (passagePossibleLe(transaction, cible, aujourdhui) !== null) {
    const fin = finRetractationAcquereur(transaction) ?? ''
    return `Le délai de rétractation de l’acquéreur court jusqu’au ${formaterDate(fin)} inclus : le financement vient ensuite.`
  }
  return null
}

/**
 * Le premier jour où la transaction pourra passer à `cible`, quand une date doit encore être
 * atteinte : le lendemain de la fin du délai de rétractation de l'acquéreur, pour aller au
 * financement ou au-delà depuis l'offre ou le compromis (même règle que la base, migration
 * 0022 ; le dernier jour du délai est prorogé au premier jour ouvrable, jours fériés compris,
 * comme l'échéancier). `null` si aucune date n'est à attendre : le passage est possible, ou il
 * ne demande qu'une information (la fenêtre de passage la demande).
 */
export function passagePossibleLe(
  transaction: Pick<Transaction, 'etape' | 'compromis_le' | 'notification_le'>,
  cible: EtapeTransaction,
  aujourdhui: string,
): string | null {
  if (rangEtape(cible) < rangEtape('financement')) return null
  if (rangEtape(transaction.etape) >= rangEtape('financement')) return null
  const fin = finRetractationAcquereur(transaction)
  if (fin === null || aujourdhui > fin) return null
  return ajouterJours(fin, 1)
}

/** Le bouton « Passer à … » quand une date doit encore être atteinte (règle 14). */
export type AttentePassage = {
  /** Premier jour où le passage sera possible. */
  possibleLe: string
  /** Ce que dit le bouton gris : « Financement possible le 19 déc. ». */
  libelle: string
  /** La raison, dessous : « L’acquéreur peut se rétracter jusqu’au 18 décembre inclus. » */
  explication: string
}

/**
 * Ce que le bouton « Passer à `cible` » dit tant que la base refuserait le passage faute de
 * date atteinte ; `null` quand le geste est possible (ou ne manque que d'une information).
 */
export function attentePassage(
  transaction: Pick<Transaction, 'etape' | 'compromis_le' | 'notification_le'>,
  cible: EtapeTransaction,
  aujourdhui: string,
): AttentePassage | null {
  const possibleLe = passagePossibleLe(transaction, cible, aujourdhui)
  const fin = finRetractationAcquereur(transaction)
  if (possibleLe === null || fin === null) return null
  return {
    possibleLe,
    libelle: `${libelleEtapeTransaction(cible)} possible le ${formaterDateCourte(possibleLe, aujourdhui)}`,
    // Le jour et le mois restent sur la même ligne (« 18 décembre »).
    explication: `L’acquéreur peut se rétracter jusqu’au ${formaterJourMois(fin, aujourdhui).replace(' ', '\u00a0')} inclus.`,
  }
}

/**
 * Le repère de l'étape en cours dans la frise : la date de l'étape franchie plutôt que
 * l'ancienneté depuis la saisie (« Compromis · signé le 8 déc. »). `court` s'écrit à côté
 * du nom de l'étape, `texte` est lu par les lecteurs d'écran (« Signé le 8 décembre 2026 »).
 * Sans date propre à l'étape, la date d'entrée dans l'étape (« depuis le 19 déc. »).
 */
export function repereEtapeFrise(
  transaction: Pick<
    Transaction,
    'etape' | 'etape_le' | 'offre_acceptee_le' | 'compromis_le' | 'accord_pret_le' | 'acte_le'
  >,
  aujourdhui: string,
): { court: string; texte: string } {
  const repere = (quoi: string, date: string) => ({
    court: `${quoi} le ${formaterDateCourte(date, aujourdhui)}`,
    texte: `${quoi.charAt(0).toLocaleUpperCase('fr')}${quoi.slice(1)} le ${formaterDate(date)}`,
  })
  switch (transaction.etape) {
    case 'offre_acceptee':
      return repere('acceptée', transaction.offre_acceptee_le)
    case 'compromis':
      if (transaction.compromis_le !== null) return repere('signé', transaction.compromis_le)
      break
    case 'financement':
      if (transaction.accord_pret_le !== null) return repere('accord', transaction.accord_pret_le)
      break
    case 'acte':
      if (transaction.acte_le !== null) return repere('signé', transaction.acte_le)
      break
    case 'honoraires':
      if (transaction.acte_le !== null) return repere('acte signé', transaction.acte_le)
      break
  }
  return repere('depuis', transaction.etape_le)
}

export type BrouillonPassage = {
  compromisLe: string
  notificationLe: string
  pretLimiteLe: string
  sansPret: boolean
  accordPretLe: string
  acteLe: string
}

export type ErreursPassage = Partial<Record<keyof BrouillonPassage, string>>

export type ValeursPassage = {
  etape: EtapeTransaction
  compromis_le?: string
  notification_le?: string | null
  pret_limite_le?: string | null
  sans_pret?: boolean
  accord_pret_le?: string | null
  acte_le?: string
}

export function brouillonPassage(transaction: Transaction, aujourdhui: string): BrouillonPassage {
  return {
    compromisLe: transaction.compromis_le ?? aujourdhui,
    notificationLe: transaction.notification_le ?? '',
    pretLimiteLe: transaction.pret_limite_le ?? '',
    sansPret: transaction.sans_pret,
    accordPretLe: transaction.accord_pret_le ?? aujourdhui,
    acteLe: transaction.acte_le ?? aujourdhui,
  }
}

const PRET_AVANT_COMPROMIS = 'Le prêt est attendu après le compromis.'

/**
 * Vérifie les informations demandées par le passage à `cible` et prépare l'enregistrement.
 * Seules les informations manquantes sont lues dans la saisie.
 */
export function preparerPassage(
  transaction: PourPassage,
  cible: EtapeTransaction,
  saisie: BrouillonPassage,
  aujourdhui: string,
): { ok: true; valeurs: ValeursPassage } | { ok: false; erreurs: ErreursPassage } {
  const erreurs: ErreursPassage = {}
  const valeurs: ValeursPassage = { etape: cible }
  const manquantes = informationsManquantes(transaction, cible)
  const datePassee = (date: string, cle: keyof BrouillonPassage, quoi: string): boolean => {
    if (!estDateValide(date)) {
      erreurs[cle] = `Indiquez la date ${quoi}.`
      return false
    }
    if (date > aujourdhui) {
      erreurs[cle] = 'Cette date ne peut pas être dans le futur.'
      return false
    }
    return true
  }
  const optionnelle = (date: string, cle: keyof BrouillonPassage): string | null => {
    const texte = date.trim()
    if (texte === '') return null
    if (!estDateValide(texte)) {
      erreurs[cle] = 'Date illisible.'
      return null
    }
    return texte
  }

  let compromis = transaction.compromis_le
  if (manquantes.includes('compromis')) {
    if (datePassee(saisie.compromisLe, 'compromisLe', 'de signature du compromis')) {
      if (saisie.compromisLe < transaction.offre_acceptee_le) {
        erreurs.compromisLe = 'Le compromis suit l’acceptation de l’offre.'
      } else {
        compromis = saisie.compromisLe
        valeurs.compromis_le = saisie.compromisLe
      }
    }
    const notification = optionnelle(saisie.notificationLe, 'notificationLe')
    if (notification !== null && compromis !== null && notification < compromis) {
      erreurs.notificationLe = 'La notification suit le compromis.'
    }
    if (notification !== null && notification > aujourdhui) {
      erreurs.notificationLe = 'Cette date ne peut pas être dans le futur.'
    }
    valeurs.notification_le = notification
    // Un achat sans prêt n'a pas de date limite de prêt.
    const pretLimite = transaction.sans_pret
      ? null
      : optionnelle(saisie.pretLimiteLe, 'pretLimiteLe')
    if (pretLimite !== null && compromis !== null && pretLimite < compromis) {
      erreurs.pretLimiteLe = PRET_AVANT_COMPROMIS
    }
    valeurs.pret_limite_le = pretLimite
  }
  if (manquantes.includes('financement')) {
    if (saisie.sansPret) {
      valeurs.sans_pret = true
      valeurs.accord_pret_le = null
    } else if (datePassee(saisie.accordPretLe, 'accordPretLe', 'de l’accord de prêt')) {
      if (compromis !== null && saisie.accordPretLe < compromis) {
        erreurs.accordPretLe = 'L’accord de prêt suit le compromis.'
      } else {
        valeurs.accord_pret_le = saisie.accordPretLe
      }
    }
  }
  if (manquantes.includes('acte')) {
    if (datePassee(saisie.acteLe, 'acteLe', 'de signature de l’acte')) {
      if (compromis !== null && saisie.acteLe < compromis) {
        erreurs.acteLe = 'L’acte suit le compromis.'
      } else {
        valeurs.acte_le = saisie.acteLe
      }
    }
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return { ok: true, valeurs }
}

// ---------------------------------------------------------------------------
// Encaissement et annulation
// ---------------------------------------------------------------------------

/** Vérifie la date d'encaissement des honoraires : après l'acte, pas dans le futur. */
export function erreurEncaissement(
  transaction: Pick<Transaction, 'acte_le'>,
  date: string,
  aujourdhui: string,
): string | null {
  if (transaction.acte_le === null)
    return 'Les honoraires s’encaissent après la signature de l’acte.'
  if (!estDateValide(date)) return 'Indiquez la date de l’encaissement.'
  if (date > aujourdhui) return 'Cette date ne peut pas être dans le futur.'
  if (date < transaction.acte_le) return 'L’encaissement suit la signature de l’acte.'
  return null
}

/**
 * Le total des honoraires prévus, quand le montant saisi à l'encaissement le dépasse (à
 * confirmer) ; `null` sinon.
 */
export function depassementEncaissement(
  transaction: Pick<Transaction, 'honoraires_prevus' | 'honoraires_part'>,
  saisie: string,
): number | null {
  const montant = lireMontant(saisie)
  const total = transaction.honoraires_prevus ?? transaction.honoraires_part
  return typeof montant === 'number' && total !== null && montant > total ? total : null
}

/** Le montant attendu à l'encaissement : la part du mandataire, sinon les honoraires. */
export function montantAttendu(
  transaction: Pick<Transaction, 'honoraires_prevus' | 'honoraires_part'>,
): number | null {
  return transaction.honoraires_part ?? transaction.honoraires_prevus
}

export type BrouillonEncaissement = { le: string; montant: string }
export type ErreursEncaissement = Partial<Record<keyof BrouillonEncaissement, string>>
export type ValeursEncaissement = {
  etat: 'vendue'
  honoraires_encaisses_le: string
  honoraires_encaisses: number
}

/** Le formulaire d'encaissement : la date (aujourd'hui, ou celle déjà notée) et le montant. */
export function brouillonEncaissement(
  transaction: Pick<
    Transaction,
    'honoraires_prevus' | 'honoraires_part' | 'honoraires_encaisses' | 'honoraires_encaisses_le'
  >,
  aujourdhui: string,
): BrouillonEncaissement {
  const montant = transaction.honoraires_encaisses ?? montantAttendu(transaction)
  return {
    le: transaction.honoraires_encaisses_le ?? aujourdhui,
    montant: montant === null ? '' : String(montant),
  }
}

/**
 * Vérifie l'encaissement des honoraires : la date (voir `erreurEncaissement`) et le montant
 * réellement encaissé, obligatoire (il alimente le chiffre d'affaires du tableau de bord).
 * Sert aussi à corriger un encaissement déjà noté.
 */
export function preparerEncaissement(
  transaction: Pick<Transaction, 'acte_le'>,
  saisie: BrouillonEncaissement,
  aujourdhui: string,
): { ok: true; valeurs: ValeursEncaissement } | { ok: false; erreurs: ErreursEncaissement } {
  const erreurs: ErreursEncaissement = {}
  const date = erreurEncaissement(transaction, saisie.le, aujourdhui)
  if (date !== null) erreurs.le = date
  const montant = lireMontant(saisie.montant)
  if (montant === null) erreurs.montant = 'Indiquez le montant encaissé.'
  else if (montant === 'invalide') erreurs.montant = 'Montant illisible.'
  if (Object.keys(erreurs).length > 0 || typeof montant !== 'number') return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: { etat: 'vendue', honoraires_encaisses_le: saisie.le, honoraires_encaisses: montant },
  }
}

export type BrouillonAnnulation = { motif: MotifAnnulation | ''; detail: string; le: string }
export type ErreursAnnulation = Partial<Record<keyof BrouillonAnnulation, string>>
export type ValeursAnnulation = {
  etat: 'annulee'
  motif_annulation: MotifAnnulation
  motif_annulation_detail: string
  annulee_le: string
}

/** Vérifie l'annulation d'une vente : un motif (pour les statistiques), une date, avant l'acte. */
export function preparerAnnulation(
  transaction: Pick<Transaction, 'etat' | 'acte_le' | 'offre_acceptee_le'>,
  saisie: BrouillonAnnulation,
  aujourdhui: string,
): { ok: true; valeurs: ValeursAnnulation } | { ok: false; erreurs: ErreursAnnulation } {
  const erreurs: ErreursAnnulation = {}
  if (transaction.etat !== 'en_cours') erreurs.motif = 'Cette transaction est déjà terminée.'
  else if (transaction.acte_le !== null) {
    erreurs.motif = 'L’acte est signé : la vente ne s’annule plus.'
  } else if (saisie.motif === '') erreurs.motif = 'Choisissez le motif de l’annulation.'
  if (!estDateValide(saisie.le)) erreurs.le = 'Indiquez la date de l’annulation.'
  else if (saisie.le > aujourdhui) erreurs.le = 'Cette date ne peut pas être dans le futur.'
  else if (saisie.le < transaction.offre_acceptee_le) {
    erreurs.le = 'L’annulation suit l’acceptation de l’offre.'
  }
  const detail = saisie.detail.trim()
  if (detail.length > LONGUEURS_MAX_TRANSACTION.motif) {
    erreurs.detail = `${LONGUEURS_MAX_TRANSACTION.motif} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0 || saisie.motif === '') return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: {
      etat: 'annulee',
      motif_annulation: saisie.motif,
      motif_annulation_detail: detail,
      annulee_le: saisie.le,
    },
  }
}

/** La fin d'une transaction terminée, en une ligne : « Vendue le 3 mars 2027 », « Annulée le … · Refus de prêt ». */
export function phraseIssue(
  transaction: Pick<
    Transaction,
    'etat' | 'honoraires_encaisses_le' | 'annulee_le' | 'motif_annulation' | 'acte_le'
  >,
): string {
  if (transaction.etat === 'vendue') {
    return transaction.acte_le === null
      ? 'Vendue'
      : `Acte signé le ${formaterDate(transaction.acte_le)}`
  }
  if (transaction.etat === 'annulee') {
    const motif = libelleMotifAnnulation(transaction.motif_annulation)
    return `Annulée le ${formaterDate(transaction.annulee_le)}${motif === '' ? '' : ` · ${motif}`}`
  }
  return 'En cours'
}

// ---------------------------------------------------------------------------
// Modification d'une transaction
// ---------------------------------------------------------------------------

export type BrouillonTransaction = {
  prix: string
  honoraires: string
  part: string
  notaireVendeur: { id: string; nom: string } | null
  notaireAcquereur: { id: string; nom: string } | null
  compromisPrevuLe: string
  compromisLe: string
  notificationLe: string
  pretLimiteLe: string
  actePrevuLe: string
  encaissementPrevuLe: string
  notes: string
}

export type ErreursTransaction = Partial<Record<keyof BrouillonTransaction, string>>

export type ValeursModification = {
  prix_vente: number
  honoraires_prevus: number | null
  honoraires_part: number | null
  notaire_vendeur_id: string | null
  notaire_acquereur_id: string | null
  compromis_prevu_le: string | null
  /** Seulement quand le compromis est signé : ces deux dates se corrigent alors. */
  compromis_le?: string
  notification_le?: string | null
  pret_limite_le: string | null
  acte_prevu_le: string | null
  honoraires_encaissement_prevu_le: string | null
  notes: string
}

/** Le formulaire « Modifier » rempli avec la transaction (les noms des notaires à part). */
export function brouillonTransaction(
  transaction: Transaction,
  notaires: { vendeur: string | null; acquereur: string | null },
): BrouillonTransaction {
  const nombre = (valeur: number | null) => (valeur === null ? '' : String(valeur))
  return {
    prix: String(transaction.prix_vente),
    honoraires: nombre(transaction.honoraires_prevus),
    part: nombre(transaction.honoraires_part),
    notaireVendeur:
      transaction.notaire_vendeur_id === null
        ? null
        : { id: transaction.notaire_vendeur_id, nom: notaires.vendeur ?? 'Contact introuvable' },
    notaireAcquereur:
      transaction.notaire_acquereur_id === null
        ? null
        : {
            id: transaction.notaire_acquereur_id,
            nom: notaires.acquereur ?? 'Contact introuvable',
          },
    compromisPrevuLe: transaction.compromis_prevu_le ?? '',
    compromisLe: transaction.compromis_le ?? '',
    notificationLe: transaction.notification_le ?? '',
    pretLimiteLe: transaction.pret_limite_le ?? '',
    actePrevuLe: transaction.acte_prevu_le ?? '',
    encaissementPrevuLe: transaction.honoraires_encaissement_prevu_le ?? '',
    notes: transaction.notes,
  }
}

/**
 * Vérifie le formulaire « Modifier » : le prix, les honoraires et la part, les notaires, les
 * dates prévues et, une fois le compromis signé, sa date et celle de sa notification.
 */
export function preparerModification(
  saisie: BrouillonTransaction,
  transaction: Pick<
    Transaction,
    'offre_acceptee_le' | 'compromis_le' | 'accord_pret_le' | 'acte_le'
  >,
  aujourdhui: string,
): { ok: true; valeurs: ValeursModification } | { ok: false; erreurs: ErreursTransaction } {
  const erreurs: ErreursTransaction = {}
  const prix = lireMontant(saisie.prix)
  if (prix === null) erreurs.prix = 'Indiquez le prix de vente.'
  else if (prix === 'invalide' || prix <= 0) erreurs.prix = 'Montant illisible.'
  const optionnel = (texte: string, cle: 'honoraires' | 'part'): number | null => {
    const lu = lireMontant(texte)
    if (lu === 'invalide') {
      erreurs[cle] = 'Montant illisible.'
      return null
    }
    return lu
  }
  const honoraires = optionnel(saisie.honoraires, 'honoraires')
  const part = optionnel(saisie.part, 'part')
  if (honoraires !== null && part !== null && part > honoraires) {
    erreurs.part = 'Votre part ne dépasse pas les honoraires.'
  }
  if (saisie.notaireVendeur !== null && saisie.notaireVendeur.id === saisie.notaireAcquereur?.id) {
    erreurs.notaireAcquereur =
      'Chaque partie a son notaire : choisissez-en un autre, ou retirez-le.'
  }
  const date = (
    texte: string,
    cle:
      | 'compromisPrevuLe'
      | 'notificationLe'
      | 'pretLimiteLe'
      | 'actePrevuLe'
      | 'encaissementPrevuLe',
  ) => {
    const valeur = texte.trim()
    if (valeur === '') return null
    if (!estDateValide(valeur)) {
      erreurs[cle] = 'Date illisible.'
      return null
    }
    return valeur
  }
  const compromisPrevuLe = date(saisie.compromisPrevuLe, 'compromisPrevuLe')
  const pretLimiteLe = date(saisie.pretLimiteLe, 'pretLimiteLe')
  const actePrevuLe = date(saisie.actePrevuLe, 'actePrevuLe')
  const encaissementPrevuLe = date(saisie.encaissementPrevuLe, 'encaissementPrevuLe')
  if (encaissementPrevuLe !== null && actePrevuLe !== null && encaissementPrevuLe < actePrevuLe) {
    erreurs.encaissementPrevuLe = 'Les honoraires s’encaissent après l’acte.'
  }
  const signature: { compromis_le?: string; notification_le?: string | null } = {}
  if (transaction.compromis_le !== null) {
    const compromisLe = saisie.compromisLe.trim()
    const suite = [transaction.accord_pret_le, transaction.acte_le].filter((jour) => jour !== null)
    if (!estDateValide(compromisLe)) {
      erreurs.compromisLe = 'Indiquez la date de signature du compromis.'
    } else if (compromisLe > aujourdhui) {
      erreurs.compromisLe = 'Cette date ne peut pas être dans le futur.'
    } else if (compromisLe < transaction.offre_acceptee_le) {
      erreurs.compromisLe = 'Le compromis suit l’acceptation de l’offre.'
    } else if (suite.some((jour) => compromisLe > jour)) {
      erreurs.compromisLe = 'Le compromis précède l’accord de prêt et l’acte.'
    }
    const notificationLe = date(saisie.notificationLe, 'notificationLe')
    if (notificationLe !== null && notificationLe > aujourdhui) {
      erreurs.notificationLe = 'Cette date ne peut pas être dans le futur.'
    } else if (notificationLe !== null && notificationLe < compromisLe) {
      erreurs.notificationLe = 'La notification suit le compromis.'
    }
    if (pretLimiteLe !== null && pretLimiteLe < compromisLe) {
      erreurs.pretLimiteLe = PRET_AVANT_COMPROMIS
    }
    signature.compromis_le = compromisLe
    signature.notification_le = notificationLe
  }
  const notes = saisie.notes.trim()
  if (notes.length > LONGUEURS_MAX_TRANSACTION.notes) {
    erreurs.notes = `${LONGUEURS_MAX_TRANSACTION.notes} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0 || typeof prix !== 'number') return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: {
      prix_vente: prix,
      honoraires_prevus: honoraires,
      honoraires_part: part,
      notaire_vendeur_id: saisie.notaireVendeur?.id ?? null,
      notaire_acquereur_id: saisie.notaireAcquereur?.id ?? null,
      compromis_prevu_le: compromisPrevuLe,
      ...signature,
      pret_limite_le: pretLimiteLe,
      acte_prevu_le: actePrevuLe,
      honoraires_encaissement_prevu_le: encaissementPrevuLe,
      notes,
    },
  }
}
