import { ajouterJours, ecartJours, estDateValide, formaterDate } from '../../lib/dates'
import type { Ligne } from '../../lib/donnees'
import { listeEnFrancais } from '../../lib/etapes'
import { lireNombre } from '../../lib/nombres'
import type { Bien } from '../biens/biens'
import { diffusionBloquee, finRetractation, type Mandat } from '../mandats/regles-mandat'

/**
 * Checklists (étape 2.5) : les modèles modifiables dans Réglages (mise en vente, pièces du
 * dossier de vente) et la checklist de mise en vente d'un mandat, avec ses deux contrôles :
 * « annonce prête » (mentions obligatoires renseignées) et « diffusion lancée » (pas pendant le
 * délai de rétractation d'un mandat signé hors établissement). Fonctions pures, testées. La
 * base applique les mêmes règles (migration 0024, `manques_annonce` et
 * `mandats_checklist_verifier`) : les changer aux deux endroits.
 */

export type LigneChecklist = Ligne<'mandats_checklist'>
export type LigneModele = Ligne<'checklists_modeles'>

export type NomModele = 'mise_en_vente' | 'pieces_vente'
export type Controle = 'annonce' | 'diffusion'
export type ConditionPiece =
  | 'toujours'
  | 'avec_pret'
  | 'sans_pret'
  | 'diagnostics'
  | 'copropriete'
  | 'neuf'
  | 'viager'
  | 'commerce'
  | 'fonds'
  | 'terrain'

type Option<V extends string> = { valeur: V; libelle: string }

export const MODELES_CHECKLIST: readonly (Option<NomModele> & { aide: string })[] = [
  {
    valeur: 'mise_en_vente',
    libelle: 'Mise en vente',
    aide: 'Créée à la signature de chaque mandat. Un délai donne une date et une tâche.',
  },
  {
    valeur: 'pieces_vente',
    libelle: 'Pièces du dossier de vente',
    aide: 'Créée à l’ouverture de chaque vente, avec les pièces qui concernent son bien.',
  },
]

export const CONDITIONS_PIECE: readonly Option<ConditionPiece>[] = [
  { valeur: 'toujours', libelle: 'Toutes les ventes' },
  { valeur: 'avec_pret', libelle: 'Achat avec prêt' },
  { valeur: 'sans_pret', libelle: 'Achat sans prêt' },
  { valeur: 'diagnostics', libelle: 'Logement ou murs de commerce' },
  { valeur: 'copropriete', libelle: 'Copropriété' },
  { valeur: 'neuf', libelle: 'Neuf' },
  { valeur: 'viager', libelle: 'Viager' },
  { valeur: 'commerce', libelle: 'Commerce (murs ou fonds)' },
  { valeur: 'fonds', libelle: 'Fonds de commerce' },
  { valeur: 'terrain', libelle: 'Terrain' },
]

export const LONGUEURS_MAX_CHECKLIST = { libelle: 200, detail: 300, note: 500 } as const

/** Délai maximal proposé dans un modèle, en jours après la signature. */
export const DELAI_MAX_JOURS = 365

export function libelleCondition(condition: string): string {
  return CONDITIONS_PIECE.find((option) => option.valeur === condition)?.libelle ?? condition
}

export function estConditionPiece(valeur: string): valeur is ConditionPiece {
  return CONDITIONS_PIECE.some((option) => option.valeur === valeur)
}

/** « Le jour de la signature », « 7 jours après la signature », « Sans date ». */
export function libelleDelai(delai: number | null): string {
  if (delai === null) return 'Sans date'
  if (delai === 0) return 'Le jour de la signature'
  return `${delai} jour${delai > 1 ? 's' : ''} après la signature`
}

// ---------------------------------------------------------------------------
// Contrôles
// ---------------------------------------------------------------------------

type PourAnnonce = {
  mandat: Pick<Mandat, 'prix_vente' | 'honoraires_montant' | 'honoraires_pourcentage'>
  bien: Pick<Bien, 'type' | 'dpe_classe' | 'ges_classe'> | null
  /** La mention du statut d'agent commercial, dans les réglages. */
  mention: string
}

/**
 * Ce qui manque pour qu'une annonce soit prête : le prix, les honoraires (et qui les paie :
 * toujours connu), les classes DPE et GES du bien (sauf un terrain) et la mention du statut
 * d'agent commercial. Liste vide : l'annonce peut être cochée. Mêmes textes que la base.
 */
export function manquesAnnonce({ mandat, bien, mention }: PourAnnonce): string[] {
  const manques: string[] = []
  const terrain = bien?.type === 'terrain'
  if (mandat.prix_vente <= 0) manques.push('le prix')
  if (mandat.honoraires_montant === null && mandat.honoraires_pourcentage === null) {
    manques.push('les honoraires et qui les paie')
  }
  if (!terrain && (bien === null || bien.dpe_classe === null)) {
    manques.push('la classe énergie (DPE) du bien')
  }
  if (!terrain && (bien === null || bien.ges_classe === null)) {
    manques.push('la classe climat (GES) du bien')
  }
  if (mention.trim() === '') {
    manques.push('la mention de votre statut d’agent commercial (Réglages)')
  }
  return manques
}

/** « L'annonce n'est pas prête : il manque le prix et la classe climat (GES) du bien. » */
export function phraseAnnonceIncomplete(manques: readonly string[]): string {
  return manques.length === 0
    ? ''
    : `L’annonce n’est pas prête : il manque ${listeEnFrancais(manques)}.`
}

type PourDiffusion = Pick<
  Mandat,
  'hors_etablissement' | 'demande_expresse' | 'date_signature' | 'etat' | 'archived_at'
>

/**
 * Premier jour où la diffusion peut être lancée, si elle est bloquée aujourd'hui (délai de
 * rétractation d'un mandat signé hors établissement, sans demande expresse) ; `null` sinon.
 */
export function diffusionPossibleLe(mandat: PourDiffusion, aujourdhui: string): string | null {
  if (!diffusionBloquee(mandat, aujourdhui)) return null
  return ajouterJours(finRetractation(mandat.date_signature), 1)
}

/**
 * Pourquoi une ligne ne peut pas être cochée aujourd'hui, ou `null` si elle le peut.
 * `annonce` : mentions obligatoires ; `diffusion` : rétractation en cours.
 */
export function blocageLigne(
  ligne: Pick<LigneChecklist, 'controle' | 'faite_le'>,
  contexte: PourAnnonce & { mandatComplet: PourDiffusion; aujourdhui: string },
): string | null {
  if (ligne.faite_le !== null) return null
  if (ligne.controle === 'annonce') {
    const manques = manquesAnnonce(contexte)
    return manques.length === 0 ? null : phraseAnnonceIncomplete(manques)
  }
  if (ligne.controle === 'diffusion') {
    const possible = diffusionPossibleLe(contexte.mandatComplet, contexte.aujourdhui)
    return possible === null
      ? null
      : `Diffusion bloquée jusqu’à la fin du délai de rétractation : pas avant le ${formaterDate(possible)}, sauf demande expresse du vendeur.`
  }
  return null
}

// ---------------------------------------------------------------------------
// Avancement et état des lignes
// ---------------------------------------------------------------------------

/** Avancement : lignes faites sur lignes de la checklist (retirées exclues). */
export function avancementChecklist(
  lignes: readonly Pick<LigneChecklist, 'faite_le' | 'archived_at'>[],
): { faites: number; total: number } {
  const actives = lignes.filter((ligne) => ligne.archived_at === null)
  return {
    faites: actives.filter((ligne) => ligne.faite_le !== null).length,
    total: actives.length,
  }
}

/** « 3 sur 6 », ou « Terminée » quand tout est fait. */
export function phraseAvancement({ faites, total }: { faites: number; total: number }): string {
  if (total === 0) return 'Aucune ligne'
  return faites === total ? 'Terminée' : `${faites} sur ${total}`
}

export type EtatLigne = 'faite' | 'en_retard' | 'a_venir' | 'sans_date'

export function etatLigne(
  ligne: Pick<LigneChecklist, 'faite_le' | 'echeance_le'>,
  aujourdhui: string,
): EtatLigne {
  if (ligne.faite_le !== null) return 'faite'
  if (ligne.echeance_le === null) return 'sans_date'
  return ligne.echeance_le < aujourdhui ? 'en_retard' : 'a_venir'
}

/** « Fait le 12 décembre 2026 », « Avant le 17 décembre 2026 », « En retard (prévu le …) ». */
export function phraseLigne(
  ligne: Pick<LigneChecklist, 'faite_le' | 'echeance_le'>,
  aujourdhui: string,
): string | null {
  switch (etatLigne(ligne, aujourdhui)) {
    case 'faite':
      return `Fait le ${formaterDate(ligne.faite_le)}`
    case 'en_retard':
      return `En retard (prévu le ${formaterDate(ligne.echeance_le)})`
    case 'a_venir':
      return `Avant le ${formaterDate(ligne.echeance_le)}`
    default:
      return null
  }
}

/**
 * Le délai d'une ligne à faire en quelques mots, sur la carte « Mise en vente » de la fiche
 * d'un bien (maquette b03) : « dans 1 j », « aujourd'hui », « en retard de 2 j » ; `null`
 * pour une ligne faite ou sans date.
 */
export function delaiLigneCourt(
  ligne: Pick<LigneChecklist, 'faite_le' | 'echeance_le'>,
  aujourdhui: string,
): string | null {
  if (ligne.faite_le !== null || ligne.echeance_le === null) return null
  const ecart = ecartJours(aujourdhui, ligne.echeance_le)
  if (ecart === 0) return 'aujourd’hui'
  return ecart > 0 ? `dans ${ecart} j` : `en retard de ${-ecart} j`
}

/** Sous ce nombre de jours, l'échéance d'une ligne à faire est proche : son délai est ambre. */
export const JOURS_ECHEANCE_PROCHE = 7

/**
 * L'ordre d'affichage de la checklist (revue de design n° 3, proposition 13) : d'abord les
 * lignes à faire, par échéance (la plus proche en tête ; sans date à la fin), puis les lignes
 * faites ; à égalité, l'ordre du modèle (`rang`).
 */
export function ordonnerLignes<L extends Pick<LigneChecklist, 'faite_le' | 'echeance_le' | 'rang'>>(
  lignes: readonly L[],
): L[] {
  const cle = (ligne: L) => (ligne.faite_le !== null ? 2 : ligne.echeance_le === null ? 1 : 0)
  return [...lignes].sort((a, b) => {
    const groupe = cle(a) - cle(b)
    if (groupe !== 0) return groupe
    if (cle(a) === 0 && a.echeance_le !== b.echeance_le) {
      return (a.echeance_le ?? '').localeCompare(b.echeance_le ?? '')
    }
    return a.rang - b.rang
  })
}

/** Le délai d'une ligne à faire, en mots, et sa couleur. */
export type DelaiLigne = { texte: string; ton: 'normal' | 'alerte' | 'danger' }

/**
 * Le délai relatif, à droite d'une ligne à faire : « dans 3 j », « demain », « aujourd’hui »
 * (ambre sous `JOURS_ECHEANCE_PROCHE` jours), « 2 j de retard » (rouge). `null` pour une
 * ligne faite ou sans date.
 */
export function delaiLigne(
  ligne: Pick<LigneChecklist, 'faite_le' | 'echeance_le'>,
  aujourdhui: string,
): DelaiLigne | null {
  if (ligne.faite_le !== null || ligne.echeance_le === null) return null
  const jours = ecartJours(aujourdhui, ligne.echeance_le)
  if (jours < 0) return { texte: `${-jours} j de retard`, ton: 'danger' }
  const ton = jours < JOURS_ECHEANCE_PROCHE ? 'alerte' : 'normal'
  if (jours === 0) return { texte: 'aujourd’hui', ton }
  if (jours === 1) return { texte: 'demain', ton }
  return { texte: `dans ${jours} j`, ton }
}

/** Il manque la mention du statut d'agent commercial : « L'ajouter » mène aux Réglages. */
export function mentionManquante(mention: string): boolean {
  return mention.trim() === ''
}

/** Le rang d'une ligne ajoutée : après la dernière. */
export function rangSuivant(lignes: readonly Pick<LigneChecklist, 'rang'>[]): number {
  return lignes.reduce((max, ligne) => Math.max(max, ligne.rang + 1), 0)
}

/**
 * Monte (`-1`) ou descend (`+1`) la ligne `index` : renvoie les nouveaux rangs (0, 1, 2…) des
 * seules lignes qui changent, ou une liste vide si le déplacement est impossible.
 */
export function deplacerLigne(
  lignes: readonly Pick<LigneModele, 'id' | 'rang'>[],
  index: number,
  sens: -1 | 1,
): { id: string; rang: number }[] {
  const cible = index + sens
  if (index < 0 || index >= lignes.length || cible < 0 || cible >= lignes.length) return []
  const ordre = [...lignes]
  const deplacee = ordre[index]
  const autre = ordre[cible]
  if (deplacee === undefined || autre === undefined) return []
  ordre[index] = autre
  ordre[cible] = deplacee
  return ordre
    .map((ligne, rang) => ({ id: ligne.id, rang, avant: ligne.rang }))
    .filter((ligne) => ligne.rang !== ligne.avant)
    .map(({ id, rang }) => ({ id, rang }))
}

// ---------------------------------------------------------------------------
// Saisie d'une ligne de checklist (fiche du mandat)
// ---------------------------------------------------------------------------

export type BrouillonLigne = {
  libelle: string
  /** Une date d'échéance : la ligne devient une tâche. */
  avecEcheance: boolean
  echeanceLe: string
  faite: boolean
  faiteLe: string
  note: string
}
export type ErreursLigne = Partial<Record<keyof BrouillonLigne, string>>
export type ValeursLigne = {
  libelle: string
  echeance_le: string | null
  faite_le: string | null
  note: string
}

export function brouillonLigne(
  ligne: Pick<LigneChecklist, 'libelle' | 'echeance_le' | 'faite_le' | 'note'> | null,
  aujourdhui: string,
): BrouillonLigne {
  return {
    libelle: ligne?.libelle ?? '',
    avecEcheance: ligne !== null && ligne.echeance_le !== null,
    echeanceLe: ligne?.echeance_le ?? ajouterJours(aujourdhui, 7),
    faite: ligne !== null && ligne.faite_le !== null,
    faiteLe: ligne?.faite_le ?? aujourdhui,
    note: ligne?.note ?? '',
  }
}

export function preparerLigne(
  saisie: BrouillonLigne,
  aujourdhui: string,
): { ok: true; valeurs: ValeursLigne } | { ok: false; erreurs: ErreursLigne } {
  const erreurs: ErreursLigne = {}
  const libelle = saisie.libelle.trim()
  if (libelle === '') erreurs.libelle = 'Donnez un nom à la ligne.'
  else if (libelle.length > LONGUEURS_MAX_CHECKLIST.libelle) {
    erreurs.libelle = `${LONGUEURS_MAX_CHECKLIST.libelle} caractères au plus.`
  }
  let echeance: string | null = null
  if (saisie.avecEcheance) {
    if (!estDateValide(saisie.echeanceLe)) erreurs.echeanceLe = 'Choisissez une date.'
    else echeance = saisie.echeanceLe
  }
  let faite: string | null = null
  if (saisie.faite) {
    if (!estDateValide(saisie.faiteLe)) erreurs.faiteLe = 'Indiquez le jour où c’est fait.'
    else if (saisie.faiteLe > aujourdhui)
      erreurs.faiteLe = 'Cette date ne peut pas être dans le futur.'
    else faite = saisie.faiteLe
  }
  const note = saisie.note.trim()
  if (note.length > LONGUEURS_MAX_CHECKLIST.note) {
    erreurs.note = `${LONGUEURS_MAX_CHECKLIST.note} caractères au plus.`
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return { ok: true, valeurs: { libelle, echeance_le: echeance, faite_le: faite, note } }
}

// ---------------------------------------------------------------------------
// Saisie d'une ligne de modèle (Réglages)
// ---------------------------------------------------------------------------

export type BrouillonLigneModele = {
  libelle: string
  detail: string
  /** Mise en vente : jours après la signature ; vide : sans date ni tâche. */
  delai: string
  /** Pièces de vente : les ventes concernées. */
  condition: ConditionPiece
  vigilance: boolean
}
export type ErreursLigneModele = Partial<Record<keyof BrouillonLigneModele, string>>
export type ValeursLigneModele = {
  libelle: string
  detail: string
  delai_jours: number | null
  condition: ConditionPiece
  vigilance: boolean
}

export function brouillonLigneModele(
  ligne: Pick<LigneModele, 'libelle' | 'detail' | 'delai_jours' | 'condition' | 'vigilance'> | null,
): BrouillonLigneModele {
  return {
    libelle: ligne?.libelle ?? '',
    detail: ligne?.detail ?? '',
    delai: ligne?.delai_jours === null || ligne === null ? '' : String(ligne.delai_jours),
    condition: ligne !== null && estConditionPiece(ligne.condition) ? ligne.condition : 'toujours',
    vigilance: ligne?.vigilance ?? false,
  }
}

export function preparerLigneModele(
  saisie: BrouillonLigneModele,
  modele: NomModele,
): { ok: true; valeurs: ValeursLigneModele } | { ok: false; erreurs: ErreursLigneModele } {
  const erreurs: ErreursLigneModele = {}
  const libelle = saisie.libelle.trim()
  if (libelle === '') erreurs.libelle = 'Donnez un nom à la ligne.'
  else if (libelle.length > LONGUEURS_MAX_CHECKLIST.libelle) {
    erreurs.libelle = `${LONGUEURS_MAX_CHECKLIST.libelle} caractères au plus.`
  }
  const detail = saisie.detail.trim()
  if (detail.length > LONGUEURS_MAX_CHECKLIST.detail) {
    erreurs.detail = `${LONGUEURS_MAX_CHECKLIST.detail} caractères au plus.`
  }
  let delai: number | null = null
  if (modele === 'mise_en_vente' && saisie.delai.trim() !== '') {
    const lu = lireNombre(saisie.delai)
    if (typeof lu !== 'number' || !Number.isInteger(lu) || lu < 0 || lu > DELAI_MAX_JOURS) {
      erreurs.delai = `Un nombre de jours entre 0 et ${DELAI_MAX_JOURS}, ou rien.`
    } else delai = lu
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  const pieces = modele === 'pieces_vente'
  return {
    ok: true,
    valeurs: {
      libelle,
      detail,
      delai_jours: delai,
      condition: pieces ? saisie.condition : 'toujours',
      vigilance: pieces && saisie.vigilance,
    },
  }
}
