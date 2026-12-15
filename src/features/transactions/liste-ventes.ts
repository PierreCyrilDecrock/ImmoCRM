import { ecartJours, formaterJourCourt, jourEnMots } from '../../lib/dates'
import {
  avancementPieces,
  echeancierDossier,
  JOURS_ECHEANCE_PROCHE,
  LIBELLES_NATURE,
  type EcheanceVente,
  type MomentDossier,
  type PieceVente,
} from './echeancier'
import {
  ETAPES_TRANSACTION,
  ligneEcheance,
  prochaineEcheance,
  type EtapeTransaction,
  type Transaction,
} from './regles-transaction'

/**
 * La page Ventes (étape H.13, maquette p04) : ce que dit chaque ligne du tableau (prochaine
 * échéance d'après l'échéancier, pièces « 4 sur 6 »), les quatre tuiles et le filtre qu'elles
 * posent. Fonctions pures, testées ; les règles des échéances sont celles de la fiche
 * (`echeancierDossier`), pour que la liste et la fiche disent la même chose.
 */

/** Les tuiles de la page, qui filtrent le tableau. */
export type TuileVentes = 'honoraires' | 'depassee' | 'semaine' | 'pieces'

export const TUILES_VENTES: readonly TuileVentes[] = ['honoraires', 'depassee', 'semaine', 'pieces']

export function estTuileVentes(valeur: string | null): valeur is TuileVentes {
  return valeur !== null && (TUILES_VENTES as readonly string[]).includes(valeur)
}

/** Les onglets de la page, gardés dans l'adresse (`?onglet=vendues`). */
export type OngletVentes = 'en_cours' | 'vendues' | 'annulees'

export const ONGLETS_VENTES: readonly OngletVentes[] = ['en_cours', 'vendues', 'annulees']

/** L'onglet demandé par l'adresse ; `null` s'il n'en dit rien (ou rien de connu). */
export function ongletVentes(valeur: string | null): OngletVentes | null {
  return valeur !== null && (ONGLETS_VENTES as readonly string[]).includes(valeur)
    ? (valeur as OngletVentes)
    : null
}

/** Le nom court d'une échéance, pour une cellule du tableau (« Accord de prêt », « Acte »). */
const LIBELLES_COURTS: Readonly<Record<string, string>> = {
  [LIBELLES_NATURE.retractation]: 'Rétractation',
  [LIBELLES_NATURE.depot_pret]: 'Dépôt du prêt',
  [LIBELLES_NATURE.obtention_pret]: 'Accord de prêt',
  [LIBELLES_NATURE.acte]: 'Acte',
  'Signature du compromis': 'Compromis',
}

export function libelleCourtEcheance(libelle: string): string {
  return LIBELLES_COURTS[libelle] ?? libelle
}

/** La prochaine échéance d'une vente en cours, en une cellule du tableau. */
export type CelluleEcheance = {
  /** « Dépôt du prêt : dépassée de 4 j », « Accord de prêt · 18 déc. », « Acte · demain ». */
  texte: string
  /** Dépassée : en rouge, et la tuile « Échéance dépassée » la compte. */
  depassee: boolean
}

/** Ce que dit une vente en cours sur une ligne du tableau. */
export type ResumeVente = {
  echeance: CelluleEcheance | null
  /** Pièces reçues sur pièces attendues ; `null` tant que la checklist est vide. */
  pieces: { recues: number; total: number } | null
  /** Échéances dépassées, et celles à tenir dans les 7 jours (aujourd'hui compris). */
  depassees: number
  dansLaSemaine: number
  /** Pièces attendues qui ne sont pas reçues. */
  piecesManquantes: number
}

/** Les échéances à tenir de l'échéancier (en retard, puis à venir, dans l'ordre des dates). */
function aTenir(
  transaction: Transaction,
  echeances: readonly EcheanceVente[],
  aujourdhui: string,
): MomentDossier[] {
  const { passe, aVenir } = echeancierDossier(transaction, echeances, aujourdhui)
  return [...passe.filter((moment) => moment.etat === 'en_retard'), ...aVenir]
}

/** La phrase de la cellule « Prochaine échéance » pour une échéance à tenir. */
export function texteEcheance(libelle: string, date: string, aujourdhui: string): CelluleEcheance {
  const court = libelleCourtEcheance(libelle)
  const ecart = ecartJours(aujourdhui, date)
  if (ecart < 0) return { texte: `${court} : dépassée de ${-ecart} j`, depassee: true }
  const quand = ecart <= 1 ? jourEnMots(date, aujourdhui) : formaterJourCourt(date, aujourdhui)
  return { texte: `${court} · ${quand}`, depassee: false }
}

/**
 * Ce qu'une vente en cours montre dans le tableau : la plus ancienne échéance dépassée, sinon
 * la plus proche à venir (celles de l'échéancier et les dates notées sur la vente, comme la
 * fiche) ; à défaut, ce qu'attend l'étape (« Compromis · date à noter », « Honoraires à
 * encaisser »). Puis l'avancement des pièces et les nombres des tuiles.
 */
export function resumerVente(
  transaction: Transaction,
  echeances: readonly EcheanceVente[],
  pieces: readonly PieceVente[],
  aujourdhui: string,
): ResumeVente {
  const moments = aTenir(transaction, echeances, aujourdhui)
  const premier = moments[0]
  let echeance: CelluleEcheance | null
  if (premier !== undefined) {
    echeance = texteEcheance(premier.libelle, premier.date, aujourdhui)
  } else {
    const attendue = ligneEcheance(
      prochaineEcheance(transaction, aujourdhui),
      aujourdhui,
      jourEnMots,
    )
    echeance = attendue.texte === '' ? null : { texte: attendue.texte, depassee: attendue.alerte }
  }
  const avancement = avancementPieces(pieces)
  const ecarts = moments.map((moment) => ecartJours(aujourdhui, moment.date))
  return {
    echeance,
    pieces: avancement.total === 0 ? null : avancement,
    depassees: ecarts.filter((ecart) => ecart < 0).length,
    dansLaSemaine: ecarts.filter((ecart) => ecart >= 0 && ecart <= JOURS_ECHEANCE_PROCHE).length,
    piecesManquantes: avancement.total - avancement.recues,
  }
}

/** « 4 sur 6 » (« 0 sur 0 » ne s'écrit pas : la checklist est vide). */
export function textePieces(pieces: ResumeVente['pieces']): string {
  return pieces === null ? '—' : `${pieces.recues} sur ${pieces.total}`
}

/** Une ligne du tableau des ventes en cours : la vente et son résumé. */
export type LigneVente = {
  transaction: Pick<Transaction, 'acte_le' | 'honoraires_prevus' | 'etape'>
  resume: ResumeVente
}

/** Les nombres des quatre tuiles, sur les ventes en cours. */
export type ChiffresTuilesVentes = {
  /** Honoraires prévus des ventes dont l'acte n'est pas signé. */
  honorairesAttente: number
  depassees: number
  dansLaSemaine: number
  piecesManquantes: number
  /** Ventes qui ont au moins une pièce manquante. */
  ventesAvecPieces: number
}

export function chiffresTuilesVentes(lignes: readonly LigneVente[]): ChiffresTuilesVentes {
  let honorairesAttente = 0
  let depassees = 0
  let dansLaSemaine = 0
  let piecesManquantes = 0
  let ventesAvecPieces = 0
  for (const { transaction, resume } of lignes) {
    if (transaction.acte_le === null) honorairesAttente += transaction.honoraires_prevus ?? 0
    depassees += resume.depassees
    dansLaSemaine += resume.dansLaSemaine
    piecesManquantes += resume.piecesManquantes
    if (resume.piecesManquantes > 0) ventesAvecPieces += 1
  }
  return { honorairesAttente, depassees, dansLaSemaine, piecesManquantes, ventesAvecPieces }
}

/** Une ligne reste-t-elle avec la tuile choisie ? */
export function retenueParTuile(ligne: LigneVente, tuile: TuileVentes | null): boolean {
  switch (tuile) {
    case null:
      return true
    case 'honoraires':
      return ligne.transaction.acte_le === null
    case 'depassee':
      return ligne.resume.depassees > 0
    case 'semaine':
      return ligne.resume.dansLaSemaine > 0
    case 'pieces':
      return ligne.resume.piecesManquantes > 0
  }
}

/**
 * Les ventes du tableau, dans l'ordre du dossier : de la plus avancée vers l'acte (étape),
 * puis la plus en retard ; une vente dépassée remonte en tête de son étape.
 */
export function trierLignesVentes<L extends LigneVente>(lignes: readonly L[]): L[] {
  const rang = (etape: string) =>
    ETAPES_TRANSACTION.findIndex((option) => option.valeur === (etape as EtapeTransaction))
  return [...lignes].sort(
    (a, b) =>
      Number(b.resume.depassees > 0) - Number(a.resume.depassees > 0) ||
      rang(a.transaction.etape) - rang(b.transaction.etape),
  )
}

/** Ce que dit la tuile choisie au-dessus d'un tableau vide. */
export const VIDE_TUILE: Record<TuileVentes, string> = {
  honoraires: 'Aucune vente n’attend son acte.',
  depassee: 'Aucune échéance dépassée.',
  semaine: 'Aucune échéance dans les 7 jours.',
  pieces: 'Toutes les pièces sont reçues.',
}

/** Ce qu'il faut d'une fiche pour la nommer d'un mot. */
type IdentiteCourte = { type: string; nom: string; prenom: string; raison_sociale: string }

/** Le nom de famille (la raison sociale d'une société), sinon le prénom. */
export function nomCourt(contact: IdentiteCourte): string {
  if (contact.type === 'societe') return contact.raison_sociale.trim()
  return contact.nom.trim() || contact.prenom.trim()
}

/**
 * La vente nommée par ses parties, d'un mot chacune : « Bernard → Lemoine » (le tableau, le
 * fil de la fiche). Une partie inconnue est dite « ? ».
 */
export function partiesCourtes(
  vendeur: IdentiteCourte | null,
  acquereur: IdentiteCourte | null,
): string {
  const nom = (contact: IdentiteCourte | null) =>
    contact === null ? '?' : nomCourt(contact) || '?'
  return `${nom(vendeur)} → ${nom(acquereur)}`
}
