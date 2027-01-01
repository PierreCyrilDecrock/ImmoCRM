import type { GenreEtiquette } from '../../components/Etiquette'
import { ajouterJours, ajouterMois, ecartJours, estDateValide, formaterDate } from '../../lib/dates'
import type { Ligne } from '../../lib/donnees'
import { listeCriteres, texteRenseigner, type CritereSortie } from '../../lib/etapes'
import { accorder, lireNombre } from '../../lib/nombres'
import {
  estVide,
  MOTIFS_VENTE,
  propositionAEnregistrer,
  propositionDepuis,
  type MotifVente,
  type Proposition,
} from '../../lib/propositions'

/**
 * Pipeline vendeur : les étapes d'un projet vendeur, leurs critères de sortie, et les
 * sorties possibles à toute étape (à recontacter, perdu). Règles pures, testées ; la base
 * vérifie les mêmes critères (migration 0012). Voir docs/donnees.md, « Projets vendeurs ».
 */

export type ProjetVendeur = Ligne<'projets_vendeurs'>

export type EtapeVendeur =
  'premier_contact' | 'decouverte' | 'estimation' | 'suivi' | 'mandat_signe'
export type EtatProjet = 'actif' | 'a_recontacter' | 'perdu' | 'gagne'
export type MotifPerte =
  'mandat_ailleurs' | 'vente_particuliers' | 'abandon' | 'achat_confrere' | 'autre'
export type TypeMandat = 'simple' | 'exclusif' | 'semi_exclusif'

type Option<V extends string> = { valeur: V; libelle: string }

/** Les étapes, dans l'ordre, avec le critère qui permet d'en sortir. */
export const ETAPES_VENDEUR: readonly (Option<EtapeVendeur> & { critere: string })[] = [
  { valeur: 'premier_contact', libelle: 'Premier contact', critere: 'Source identifiée' },
  { valeur: 'decouverte', libelle: 'Découverte', critere: 'Projet, délai, motif' },
  { valeur: 'estimation', libelle: 'Estimation', critere: 'Avis de valeur remis' },
  { valeur: 'suivi', libelle: 'Suivi', critere: 'Relances, objections' },
  { valeur: 'mandat_signe', libelle: 'Mandat signé', critere: 'Simple ou exclusif' },
]

export const ETATS_PROJET: readonly (Option<EtatProjet> & { genre: GenreEtiquette })[] = [
  { valeur: 'actif', libelle: 'En cours', genre: 'info' },
  { valeur: 'a_recontacter', libelle: 'À recontacter', genre: 'alerte' },
  { valeur: 'perdu', libelle: 'Perdu', genre: 'neutre' },
  { valeur: 'gagne', libelle: 'Mandat signé', genre: 'succes' },
]

export const MOTIFS_PERTE: readonly Option<MotifPerte>[] = [
  { valeur: 'mandat_ailleurs', libelle: 'Mandat signé ailleurs' },
  { valeur: 'vente_particuliers', libelle: 'Vente entre particuliers' },
  { valeur: 'abandon', libelle: 'Projet abandonné' },
  { valeur: 'achat_confrere', libelle: 'Achat par un confrère' },
  { valeur: 'autre', libelle: 'Autre' },
]

export const TYPES_MANDAT: readonly Option<TypeMandat>[] = [
  { valeur: 'simple', libelle: 'Simple' },
  { valeur: 'exclusif', libelle: 'Exclusif' },
  { valeur: 'semi_exclusif', libelle: 'Semi-exclusif' },
]

/** Vrai pour un type de mandat connu. */
export function estTypeMandatProjet(valeur: string | null): valeur is TypeMandat {
  return TYPES_MANDAT.some((option) => option.valeur === valeur)
}

/** Raccourcis de « À recontacter », en mois. */
export const RACCOURCIS_RECONTACTER = [
  { libelle: 'Dans 1 mois', mois: 1 },
  { libelle: 'Dans 3 mois', mois: 3 },
  { libelle: 'Dans 6 mois', mois: 6 },
  { libelle: 'Dans 1 an', mois: 12 },
] as const

/** La relance avant la fin d'un mandat concurrent tombe ce nombre de jours avant. */
export const JOURS_AVANT_FIN_MANDAT = 15

/** Un mandat signé reste visible dans la colonne « Mandat signé » pendant ces jours. */
export const JOURS_GAGNES_VISIBLES = 30

/** Au-delà, un projet stagne dans son étape : son ancienneté est signalée. */
export const JOURS_ETAPE_QUI_TRAINE = 30

export const LONGUEURS_MAX_PROJET = {
  motif_vente: 500,
  agences_consultees: 500,
  motif_perte_detail: 500,
  notes: 5000,
} as const

function libelleDe<V extends string>(options: readonly Option<V>[], valeur: string | null) {
  return options.find((option) => option.valeur === valeur)?.libelle ?? valeur ?? ''
}

export const libelleEtape = (etape: string) => libelleDe(ETAPES_VENDEUR, etape)
export const libelleEtatProjet = (etat: string) => libelleDe(ETATS_PROJET, etat)
export const libelleMotifPerte = (motif: string | null) => libelleDe(MOTIFS_PERTE, motif)
export const libelleTypeMandat = (type: string | null) => libelleDe(TYPES_MANDAT, type)
export const genreEtatProjet = (etat: string): GenreEtiquette =>
  ETATS_PROJET.find((option) => option.valeur === etat)?.genre ?? 'neutre'

export function estEtapeVendeur(valeur: string): valeur is EtapeVendeur {
  return ETAPES_VENDEUR.some((option) => option.valeur === valeur)
}

/** Rang d'une étape : 0 pour « Premier contact »… 4 pour « Mandat signé ». */
export function rangEtape(etape: string): number {
  return ETAPES_VENDEUR.findIndex((option) => option.valeur === etape)
}

/** L'étape qui suit, ou `null` après « Mandat signé ». */
export function etapeSuivante(etape: string): EtapeVendeur | null {
  return ETAPES_VENDEUR[rangEtape(etape) + 1]?.valeur ?? null
}

/** Résumé de l'état, pour une ligne : « À recontacter le 17 mai 2027 », « Perdu : … ». */
export function resumeEtat(projet: ProjetVendeur): string {
  if (projet.etat === 'a_recontacter') {
    return `À recontacter le ${formaterDate(projet.recontacter_le)}`
  }
  if (projet.etat === 'perdu') return `Perdu : ${libelleMotifPerte(projet.motif_perte)}`
  if (projet.etat === 'gagne') {
    const type =
      projet.mandat_type === null ? '' : ` ${libelleTypeMandat(projet.mandat_type).toLowerCase()}`
    return `Mandat${type} signé le ${formaterDate(projet.mandat_le)}`
  }
  return libelleEtape(projet.etape)
}

/**
 * La ligne sous un projet, à côté de sa pastille d'état (rubriques des fiches Contact et Bien) :
 * ce que la pastille ne dit pas déjà. « Le 12 mars 2027 · étape atteinte : Estimation » à côté
 * de « À recontacter », « Vente entre particuliers · étape atteinte : Suivi » à côté de
 * « Perdu », « Exclusif, signé le 17 novembre 2026 » à côté de « Mandat signé ».
 */
export function detailEtatProjet(projet: ProjetVendeur): string {
  const atteinte = `étape atteinte : ${libelleEtape(projet.etape)}`
  if (projet.etat === 'a_recontacter') {
    return `Le ${formaterDate(projet.recontacter_le)} · ${atteinte}`
  }
  if (projet.etat === 'perdu') return `${libelleMotifPerte(projet.motif_perte)} · ${atteinte}`
  if (projet.etat === 'gagne') {
    const signe = `signé le ${formaterDate(projet.mandat_le)}`
    return projet.mandat_type === null
      ? `S${signe.slice(1)}`
      : `${libelleTypeMandat(projet.mandat_type)}, ${signe}`
  }
  return libelleEtape(projet.etape)
}

/** Ancienneté dans l'étape : « Depuis aujourd'hui », « Depuis 12 jours », « Depuis 3 mois ». */
export function ancienneteEtape(etapeLe: string, aujourdhui: string): string {
  const jours = Math.max(0, ecartJours(etapeLe, aujourdhui))
  if (jours === 0) return 'Depuis aujourd’hui'
  if (jours === 1) return 'Depuis hier'
  if (jours < 60) return `Depuis ${jours} jours`
  if (jours < 365) return `Depuis ${Math.floor(jours / 30)} mois`
  const ans = Math.floor(jours / 365)
  return `Depuis ${ans} an${ans > 1 ? 's' : ''}`
}

/**
 * La même ancienneté, en court, collée au nom de l'étape dans la frise (« Découverte · 12 j ») :
 * « 0 j », « 1 j », « 12 j », « 3 mois », « 2 ans ».
 */
export function ancienneteCourte(etapeLe: string, aujourdhui: string): string {
  const jours = Math.max(0, ecartJours(etapeLe, aujourdhui))
  if (jours < 60) return `${jours} j`
  if (jours < 365) return `${Math.floor(jours / 30)} mois`
  const ans = Math.floor(jours / 365)
  return `${ans} an${ans > 1 ? 's' : ''}`
}

/**
 * L'ancienneté pour la frise des étapes (`BarreEtapes`) : en court, en clair, et si elle traîne.
 * `joursVecus` : le temps réel d'une étape reprise après une pause, d'après l'historique ; il
 * remplace l'écart de dates, dans la durée comme dans l'alerte.
 */
export function ancienneteFrise(
  etapeLe: string,
  aujourdhui: string,
  joursVecus: number | null = null,
): { court: string; texte: string; alerte: boolean; cumul?: boolean } {
  if (joursVecus !== null) {
    return {
      court: `${joursVecus} j`,
      texte: `${accorder(joursVecus, 'jour')} dans cette étape, pauses déduites`,
      alerte: etapeQuiTraine(etapeLe, aujourdhui, joursVecus),
      cumul: true,
    }
  }
  return {
    court: ancienneteCourte(etapeLe, aujourdhui),
    texte: ancienneteEtape(etapeLe, aujourdhui),
    alerte: etapeQuiTraine(etapeLe, aujourdhui),
  }
}

/**
 * Le projet stagne : plus de `JOURS_ETAPE_QUI_TRAINE` jours dans la même étape. Une pause
 * (perdu, à recontacter) ne compte pas : `joursVecus` la déduit, d'après l'historique.
 */
export function etapeQuiTraine(
  etapeLe: string,
  aujourdhui: string,
  joursVecus: number | null = null,
): boolean {
  return (joursVecus ?? ecartJours(etapeLe, aujourdhui)) > JOURS_ETAPE_QUI_TRAINE
}

// ---------------------------------------------------------------------------
// Passage d'étape et critères de sortie
// ---------------------------------------------------------------------------

/** Les informations qu'un passage d'étape peut demander. */
export type InfoPassage =
  | 'source'
  | 'motif_vente'
  | 'echeance_souhaitee'
  | 'estimation_basse'
  | 'estimation_haute'
  | 'avis_remis_le'
  | 'mandat_type'
  | 'mandat_le'

/**
 * Ce qu'il faut savoir pour avoir franchi chaque étape (son critère de sortie). Les
 * relances et objections du suivi ne sont pas une information à saisir : on en sort en
 * signant le mandat, qui demande son type et sa date.
 */
const CRITERES: Record<EtapeVendeur, readonly InfoPassage[]> = {
  premier_contact: ['source'],
  decouverte: ['motif_vente', 'echeance_souhaitee'],
  estimation: ['estimation_basse', 'estimation_haute', 'avis_remis_le'],
  suivi: [],
  mandat_signe: [],
}

/** Ce que désigne chaque information, dans une phrase (« il manque le motif de la vente »). */
export const SUJETS_PASSAGE: Record<InfoPassage, string> = {
  source: 'la source du contact',
  motif_vente: 'le motif de la vente',
  echeance_souhaitee: 'le délai souhaité',
  estimation_basse: 'l’estimation',
  estimation_haute: 'l’estimation',
  avis_remis_le: 'la remise de l’avis de valeur',
  mandat_type: 'le type de mandat',
  mandat_le: 'la date de signature',
}

/** Le nom de chaque information dans la liste « Pour passer à … » de la fiche du projet. */
export const LIBELLES_CRITERES: Record<InfoPassage, string> = {
  source: 'Source du contact',
  motif_vente: 'Motif de la vente',
  echeance_souhaitee: 'Délai souhaité',
  estimation_basse: 'Estimation (fourchette de prix)',
  estimation_haute: 'Estimation (fourchette de prix)',
  avis_remis_le: 'Avis de valeur remis',
  mandat_type: 'Type de mandat',
  mandat_le: 'Date de signature du mandat',
}

/**
 * Les informations qui se renseignent depuis la fenêtre « Modifier le projet » : un critère
 * manquant y mène par un lien (« Renseigner le motif de la vente › »). La source est celle du
 * contact, et le mandat n'a sa rubrique qu'une fois signé : ces critères restent sans lien
 * (la fenêtre de passage d'étape les demande).
 */
export type InfoRenseignable = Extract<
  InfoPassage,
  'motif_vente' | 'echeance_souhaitee' | 'estimation_basse' | 'estimation_haute' | 'avis_remis_le'
>

const RENSEIGNABLES: readonly InfoPassage[] = [
  'motif_vente',
  'echeance_souhaitee',
  'estimation_basse',
  'estimation_haute',
  'avis_remis_le',
]

/** Vrai pour une information du formulaire du projet (le lien d'un critère manquant). */
export function estRenseignable(info: string): info is InfoRenseignable {
  return (RENSEIGNABLES as readonly string[]).includes(info)
}

/** Ce que demande l'arrivée à une étape : les critères de toutes les étapes d'avant. */
export function exigencesEtape(cible: EtapeVendeur): InfoPassage[] {
  const avant = ETAPES_VENDEUR.slice(0, rangEtape(cible)).flatMap(({ valeur }) => CRITERES[valeur])
  return cible === 'mandat_signe' ? [...avant, 'mandat_type', 'mandat_le'] : avant
}

type Connu = Pick<
  ProjetVendeur,
  | 'motif_vente'
  | 'motif_vente_choix'
  | 'echeance_souhaitee'
  | 'estimation_basse'
  | 'estimation_haute'
  | 'avis_remis_le'
  | 'mandat_type'
  | 'mandat_le'
>

function estConnu(info: InfoPassage, projet: Connu, source: string | null): boolean {
  if (info === 'source') return source !== null && source !== ''
  // Le choix, ou le texte d'avant l'étape J.4 : la base accepte l'un ou l'autre.
  if (info === 'motif_vente')
    return projet.motif_vente_choix !== null || projet.motif_vente.trim() !== ''
  return projet[info] !== null
}

/**
 * Les informations qui manquent pour passer à l'étape `cible`. Revenir en arrière ne
 * demande rien. `source` : la source du contact principal (critère du premier contact).
 */
export function informationsManquantes(
  projet: Connu & Pick<ProjetVendeur, 'etape'>,
  source: string | null,
  cible: EtapeVendeur,
): InfoPassage[] {
  if (rangEtape(cible) <= rangEtape(projet.etape)) return []
  return exigencesEtape(cible).filter((info) => !estConnu(info, projet, source))
}

/** La saisie de la fenêtre de passage d'étape (tout en texte). */
export type BrouillonPassage = {
  source: string
  sourceDetail: string
  motifVente: Proposition<MotifVente>
  echeanceSouhaitee: string
  estimationBasse: string
  estimationHaute: string
  avisRemisLe: string
  mandatType: TypeMandat | ''
  mandatLe: string
}

export type ErreursPassage = Partial<Record<keyof BrouillonPassage, string>>

export function brouillonPassage(projet: ProjetVendeur, aujourdhui: string): BrouillonPassage {
  return {
    source: '',
    sourceDetail: '',
    motifVente: propositionDepuis(MOTIFS_VENTE, projet.motif_vente_choix, projet.motif_vente),
    echeanceSouhaitee: projet.echeance_souhaitee ?? '',
    estimationBasse: projet.estimation_basse === null ? '' : String(projet.estimation_basse),
    estimationHaute: projet.estimation_haute === null ? '' : String(projet.estimation_haute),
    // Le plus souvent, l'avis de valeur ou le mandat se notent le jour même.
    avisRemisLe: projet.avis_remis_le ?? aujourdhui,
    mandatType: estTypeMandatProjet(projet.mandat_type) ? projet.mandat_type : '',
    mandatLe: projet.mandat_le ?? aujourdhui,
  }
}

/** Ce qu'un passage d'étape enregistre : le projet, et la source du contact s'il le faut. */
export type Passage = {
  projet: {
    etape: EtapeVendeur
    etat: 'actif' | 'gagne'
    motif_vente_choix?: MotifVente
    motif_vente?: string
    echeance_souhaitee?: string
    estimation_basse?: number
    estimation_haute?: number
    avis_remis_le?: string
    mandat_type?: TypeMandat
    mandat_le?: string
  }
  source: { source: string; source_detail: string } | null
}

/** Les deux colonnes du motif de vente, telles qu'elles s'enregistrent. */
export function motifVenteAEnregistrer(motif: Proposition<MotifVente>): {
  motif_vente_choix: MotifVente | null
  motif_vente: string
} {
  const prete = propositionAEnregistrer(MOTIFS_VENTE, motif, LONGUEURS_MAX_PROJET.motif_vente)
  return { motif_vente_choix: prete.choix[0] ?? null, motif_vente: prete.precision }
}

const MONTANT_MAX = 2_000_000_000

/** Lit un montant en euros ; `'invalide'` s'il est illisible ou hors bornes. */
export function lireMontant(saisie: string): number | null | 'invalide' {
  const valeur = lireNombre(saisie)
  if (valeur === null) return null
  return valeur === 'invalide' || valeur > MONTANT_MAX ? 'invalide' : valeur
}

/**
 * Vérifie les informations demandées par le passage à `cible` et prépare l'enregistrement.
 * Seules les informations manquantes sont lues dans la saisie ; les autres sont déjà dans
 * le projet. Arriver à « Mandat signé » gagne le projet ; toute autre étape le garde actif.
 */
export function preparerPassage(
  projet: ProjetVendeur,
  source: string | null,
  cible: EtapeVendeur,
  saisie: BrouillonPassage,
  aujourdhui: string,
): { ok: true; passage: Passage } | { ok: false; erreurs: ErreursPassage } {
  const manquantes = new Set(informationsManquantes(projet, source, cible))
  const erreurs: ErreursPassage = {}
  const passage: Passage = {
    projet: { etape: cible, etat: cible === 'mandat_signe' ? 'gagne' : 'actif' },
    source: null,
  }

  if (manquantes.has('source')) {
    if (saisie.source === '') erreurs.source = 'Choisissez d’où vient ce contact.'
    else passage.source = { source: saisie.source, source_detail: saisie.sourceDetail.trim() }
  }
  if (manquantes.has('motif_vente')) {
    if (saisie.motifVente.precision.trim().length > LONGUEURS_MAX_PROJET.motif_vente)
      erreurs.motifVente = `${LONGUEURS_MAX_PROJET.motif_vente} caractères au plus.`
    else if (estVide(saisie.motifVente)) erreurs.motifVente = 'Choisissez le motif de la vente.'
    else {
      const motif = motifVenteAEnregistrer(saisie.motifVente)
      if (motif.motif_vente_choix !== null)
        passage.projet.motif_vente_choix = motif.motif_vente_choix
      passage.projet.motif_vente = motif.motif_vente
    }
  }
  if (manquantes.has('echeance_souhaitee')) {
    if (!estDateValide(saisie.echeanceSouhaitee))
      erreurs.echeanceSouhaitee = 'Choisissez la date avant laquelle il souhaite avoir vendu.'
    else passage.projet.echeance_souhaitee = saisie.echeanceSouhaitee
  }

  const basse = manquantes.has('estimation_basse') ? lireMontant(saisie.estimationBasse) : null
  const haute = manquantes.has('estimation_haute') ? lireMontant(saisie.estimationHaute) : null
  if (manquantes.has('estimation_basse')) {
    if (basse === null) erreurs.estimationBasse = 'Indiquez le bas de la fourchette.'
    else if (basse === 'invalide') erreurs.estimationBasse = 'Montant en euros, en chiffres.'
    else passage.projet.estimation_basse = basse
  }
  if (manquantes.has('estimation_haute')) {
    if (haute === null) erreurs.estimationHaute = 'Indiquez le haut de la fourchette.'
    else if (haute === 'invalide') erreurs.estimationHaute = 'Montant en euros, en chiffres.'
    else passage.projet.estimation_haute = haute
  }
  const bas = passage.projet.estimation_basse ?? projet.estimation_basse
  const haut = passage.projet.estimation_haute ?? projet.estimation_haute
  if (bas !== null && haut !== null && bas > haut && erreurs.estimationHaute === undefined) {
    erreurs.estimationHaute = 'Le haut de la fourchette est plus bas que le bas.'
  }
  if (manquantes.has('avis_remis_le')) {
    if (!estDateValide(saisie.avisRemisLe)) erreurs.avisRemisLe = 'Choisissez une date.'
    else if (saisie.avisRemisLe > aujourdhui)
      erreurs.avisRemisLe = 'L’avis de valeur doit avoir été remis : la date est passée.'
    else passage.projet.avis_remis_le = saisie.avisRemisLe
  }
  if (manquantes.has('mandat_type')) {
    if (saisie.mandatType === '') erreurs.mandatType = 'Simple, exclusif ou semi-exclusif ?'
    else passage.projet.mandat_type = saisie.mandatType
  }
  if (manquantes.has('mandat_le')) {
    if (!estDateValide(saisie.mandatLe)) erreurs.mandatLe = 'Choisissez une date.'
    else if (saisie.mandatLe > aujourdhui)
      erreurs.mandatLe = 'Le mandat doit être signé : la date est passée.'
    else passage.projet.mandat_le = saisie.mandatLe
  }

  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return { ok: true, passage }
}

// ---------------------------------------------------------------------------
// Sorties du pipeline : à recontacter, perdu
// ---------------------------------------------------------------------------

/** Date de la relance avant la fin d'un mandat concurrent ; jamais avant aujourd'hui. */
export function dateRelanceFinMandat(fin: string, aujourdhui: string): string {
  const relance = ajouterJours(fin, -JOURS_AVANT_FIN_MANDAT)
  return relance < aujourdhui ? aujourdhui : relance
}

/** Date d'un raccourci de « À recontacter ». */
export function dateRecontacter(aujourdhui: string, mois: number): string {
  return ajouterMois(aujourdhui, mois)
}

export type BrouillonSortie = {
  genre: 'a_recontacter' | 'perdu'
  recontacterLe: string
  /** Ce qu'il faudra dire ou vérifier à la relance (motif de la tâche). */
  pourquoi: string
  motifPerte: MotifPerte | ''
  detail: string
  /** Fin du mandat signé ailleurs (motif « mandat signé ailleurs »). */
  finMandatAilleurs: string
  /** Planifier une relance avant la fin du mandat concurrent. */
  relancer: boolean
}

export type ErreursSortie = Partial<
  Record<'recontacterLe' | 'motifPerte' | 'detail' | 'finMandatAilleurs', string>
>

export function brouillonSortie(
  genre: BrouillonSortie['genre'],
  projet: ProjetVendeur,
  aujourdhui: string,
): BrouillonSortie {
  return {
    genre,
    recontacterLe: dateRecontacter(aujourdhui, 6),
    pourquoi: '',
    motifPerte: '',
    detail: '',
    finMandatAilleurs: projet.mandat_ailleurs_fin ?? '',
    relancer: true,
  }
}

/** Paramètres de la fonction `sortir_projet_vendeur` de la base. */
export type ParametresSortie = {
  p_etat: 'a_recontacter' | 'perdu'
  p_recontacter_le?: string
  p_motif_perte?: MotifPerte
  p_motif_perte_detail?: string
  p_mandat_ailleurs_fin?: string
  p_relance_le?: string
  p_relance_titre?: string
  p_relance_motif?: string
}

/**
 * Vérifie une sortie et prépare l'appel à la base. « À recontacter » crée toujours sa
 * relance, à la date choisie. « Perdu » enregistre le motif ; si un mandat concurrent a
 * une date de fin, une relance est prévue `JOURS_AVANT_FIN_MANDAT` jours avant (sauf refus).
 */
export function preparerSortie(
  saisie: BrouillonSortie,
  aujourdhui: string,
): { ok: true; parametres: ParametresSortie } | { ok: false; erreurs: ErreursSortie } {
  const erreurs: ErreursSortie = {}
  const detail = saisie.detail.trim()
  if (detail.length > LONGUEURS_MAX_PROJET.motif_perte_detail) {
    erreurs.detail = `${LONGUEURS_MAX_PROJET.motif_perte_detail} caractères au plus.`
  }

  if (saisie.genre === 'a_recontacter') {
    if (!estDateValide(saisie.recontacterLe)) erreurs.recontacterLe = 'Choisissez une date.'
    else if (saisie.recontacterLe < aujourdhui)
      erreurs.recontacterLe = 'Cette date est passée : choisissez une date à venir.'
    if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
    return {
      ok: true,
      parametres: {
        p_etat: 'a_recontacter',
        p_recontacter_le: saisie.recontacterLe,
        p_relance_titre: 'Recontacter le vendeur',
        p_relance_motif: saisie.pourquoi.trim(),
      },
    }
  }

  if (saisie.motifPerte === '') erreurs.motifPerte = 'Pourquoi le projet est-il perdu ?'
  const avecFin = saisie.motifPerte === 'mandat_ailleurs' && saisie.finMandatAilleurs !== ''
  if (avecFin && !estDateValide(saisie.finMandatAilleurs)) {
    erreurs.finMandatAilleurs = 'Cette date n’est pas reconnue.'
  }
  if (Object.keys(erreurs).length > 0 || saisie.motifPerte === '') return { ok: false, erreurs }

  const parametres: ParametresSortie = {
    p_etat: 'perdu',
    p_motif_perte: saisie.motifPerte,
    p_motif_perte_detail: detail,
  }
  if (avecFin) {
    parametres.p_mandat_ailleurs_fin = saisie.finMandatAilleurs
    if (saisie.relancer) {
      parametres.p_relance_le = dateRelanceFinMandat(saisie.finMandatAilleurs, aujourdhui)
      parametres.p_relance_titre = 'Relancer : le mandat concurrent se termine'
      parametres.p_relance_motif = `Mandat signé ailleurs jusqu’au ${formaterDate(saisie.finMandatAilleurs)}. Proposer de reprendre la vente.`
    }
  }
  return { ok: true, parametres }
}

// ---------------------------------------------------------------------------
// Tableau du pipeline
// ---------------------------------------------------------------------------

/**
 * Range les projets par étape, dans l'ordre du pipeline ; dans une étape, ceux qui y sont
 * depuis le plus longtemps d'abord.
 */
export function grouperParEtape<
  P extends { projet: Pick<ProjetVendeur, 'etape' | 'etape_le' | 'created_at'> },
>(projets: readonly P[]): { etape: EtapeVendeur; projets: P[] }[] {
  return ETAPES_VENDEUR.map(({ valeur }) => ({
    etape: valeur,
    projets: projets
      .filter(({ projet }) => projet.etape === valeur)
      .sort(
        (a, b) =>
          a.projet.etape_le.localeCompare(b.projet.etape_le) ||
          a.projet.created_at.localeCompare(b.projet.created_at),
      ),
  }))
}

/** Premier jour depuis lequel un mandat signé reste dans la colonne « Mandat signé ». */
export function debutGagnesVisibles(aujourdhui: string): string {
  return ajouterJours(aujourdhui, -JOURS_GAGNES_VISIBLES)
}

/** Ce qu'il faut pour passer à l'étape suivante d'un projet en cours. */
export type AideEtape = {
  suivante: EtapeVendeur
  /** Le critère de sortie de l'étape en cours (« Avis de valeur remis »). */
  critere: string
  /** Ce qui manque encore, en mots (« l’estimation »), sans doublon. */
  manquantes: string[]
  /**
   * Les mêmes règles en liste, pour la fiche du projet : chaque information demandée par
   * l'étape suivante, acquise ou non (« Motif de la vente », « Délai souhaité »). Celles des
   * étapes d'avant n'y figurent que si elles manquent encore.
   */
  criteres: CritereSortie[]
}

/**
 * L'étape suivante d'un projet, son critère et ce qui manque pour y passer ; `null` après
 * « Mandat signé ». `source` : la source du contact principal (critère du premier contact).
 */
export function aideEtapeSuivante(
  projet: Connu & Pick<ProjetVendeur, 'etape'>,
  source: string | null,
): AideEtape | null {
  const suivante = etapeSuivante(projet.etape)
  if (suivante === null) return null
  const critere = ETAPES_VENDEUR[rangEtape(projet.etape)]?.critere ?? ''
  const manquantes = informationsManquantes(projet, source, suivante).map(
    (info) => SUJETS_PASSAGE[info],
  )
  const dejaDemandees = new Set(estEtapeVendeur(projet.etape) ? exigencesEtape(projet.etape) : [])
  const criteres = listeCriteres(
    exigencesEtape(suivante).map((info) => ({
      libelle: LIBELLES_CRITERES[info],
      acquis: estConnu(info, projet, source),
      propre: !dejaDemandees.has(info),
      ...(estRenseignable(info)
        ? { lien: { info, texte: texteRenseigner(SUJETS_PASSAGE[info]) } }
        : {}),
    })),
  )
  return { suivante, critere, manquantes: [...new Set(manquantes)], criteres }
}
