import type { SupabaseClient } from '@supabase/supabase-js'
import type { NomIcone } from '../../components/Icone'
import { creer, listerPage, type Resultat } from '../../lib/donnees'
import {
  ajouterJours,
  estDateValide,
  estHeureValide,
  formaterDuree,
  formaterHeure,
  formaterJourMois,
  jourEnMots,
  phraseProchaineAction,
} from '../../lib/dates'
import {
  brouillonActiviteVide,
  COMPTE_RENDU_VISITE_VIDE,
  creerActivite,
  INTERETS_VISITE,
  libelleResultatAppel,
  libelleTypeActivite,
  modifierActivite,
  preparerActivite,
  RESULTATS_APPEL,
  SUITES_VISITE,
  TYPES_ACTIVITE,
  type Activite,
  type CompteRenduVisite,
  type ErreursActivite,
  type ResultatAppel,
  type TypeActivite,
  type ValeursActivite,
} from '../activites/activites'
import { reactionApresVisite, type RaisonRefus, type Reaction } from '../acquereurs/biens-proposes'
import { estVide, POINTS_NEGATIFS, propositionDepuis } from '../../lib/propositions'
import type { ReglagesAutomatisations } from '../automatisations/regles'
import { adresseBien, type Bien } from '../biens/biens'
import {
  changerTemperatureEchange,
  deNom,
  libelleTemperature,
  nomComplet,
  TEMPERATURES,
  type Contact,
  type Temperature,
} from '../contacts/contacts'
import type { LienFiche } from '../liens/fiches-liees'
import type { LienProjet } from '../liens/lien-projet'
import {
  bouclerTache,
  brouillonBoucle,
  JOURS_RAPPEL_APRES_VISITE,
  plusProcheSuite,
  preparerBoucle,
  suiteAutomatique,
  suitePrevue,
  titreRappelVisite,
  titreRelance,
  type ParametresBoucle,
  type SuitePrevue,
} from '../relances/boucle'
import { ajouterDelai, libelleDelai, proposerRelance, type DelaisRelance } from '../relances/delais'
import { libelleJour } from '../taches/echeances'
import {
  brouillonTacheVide,
  LONGUEURS_MAX_TACHE,
  preparerTache,
  type CategorieTache,
  type Tache,
  type ValeursTache,
} from '../taches/taches'
import {
  prochaineAffichee,
  prochaineVide,
  verifierProchaine,
  type BrouillonProchaine,
  type ErreursProchaine,
  type ProchaineProposee,
} from './prochaine-action'

/**
 * « Consigner un échange » en trois étapes (étape H.4, maquettes s01 à s04) : une seule
 * fenêtre remplace le bloc des fiches, le compte rendu express et l'écran de la boucle de
 * relance. Ce fichier en tient la logique, sans affichage :
 *
 *   1. Qui et quoi : avec qui, lié à quoi, le type, la date, l'heure et la durée ;
 *   2. Ce qui s'est dit : le résultat d'un appel, le texte, la relance à clore ; pour une
 *      visite, l'intérêt, les points positifs et négatifs, la suite et la réaction au bien ;
 *   3. Et ensuite : la prochaine action proposée selon la température (le lendemain d'une
 *      visite), la température elle-même, et le récapitulatif de ce qui sera enregistré.
 *
 * L'enregistrement reste celui d'avant : quand l'échange clôt une tâche, la fonction
 * `boucler_tache` fait tout en une opération (tâche faite, activité, prochaine action) ;
 * sinon, l'activité entre au journal, puis la prochaine action est créée.
 */

// ---------------------------------------------------------------------------
// Les choix proposés
// ---------------------------------------------------------------------------

type OptionType = { valeur: TypeActivite; libelle: string; icone: NomIcone }

function optionType(valeur: TypeActivite, libelle?: string): OptionType {
  const option = TYPES_ACTIVITE.find((type) => type.valeur === valeur)
  return {
    valeur,
    libelle: libelle ?? option?.libelle ?? valeur,
    icone: option?.icone ?? 'journal',
  }
}

/** Les neuf types de la maquette, dans son ordre ; un SMS s'y dit « Message ». */
export const TYPES_ECHANGE: readonly OptionType[] = [
  optionType('appel'),
  optionType('rendez_vous'),
  optionType('visite'),
  optionType('sms', 'Message'),
  optionType('courriel'),
  optionType('estimation'),
  optionType('porte_a_porte'),
  optionType('document'),
  optionType('note'),
]

/** Les délais proposés en pastilles à l'étape 3 (« Autre date… » ouvre le calendrier). */
export const DELAIS_ECHANGE: readonly string[] = ['1j', '2j', '1s', '2s', '1m', '3m']

/** Libellé d'un délai en pastille : « Demain » pour un jour, sinon « 2 jours », « 1 mois ». */
export function libelleDelaiEchange(code: string): string {
  return code === '1j' ? 'Demain' : libelleDelai(code)
}

// ---------------------------------------------------------------------------
// Le brouillon
// ---------------------------------------------------------------------------

export type EtapeEchange = 1 | 2 | 3

/**
 * Ce que l'échange relie en plus du contact. `cle` : `projet:vendeur:<id>`,
 * `projet:acquereur:<id>`, `bien:<id>` ou `rien`.
 */
export type OptionLien = {
  cle: string
  libelle: string
  bien: Bien | null
  projet: LienProjet | null
}

export const LIEN_RIEN = 'rien'

/** Un projet qu'on peut lier à l'échange : son lien, son bien, et ce qui le nomme. */
export type ProjetLiable = { lien: LienProjet; bien: Bien | null; nom: string | null }

/** La saisie de la fenêtre, étape par étape. */
export type BrouillonEchange = {
  /** Avec qui ; `null` : personne n'est encore choisi, ou « Sans contact » (sur un bien). */
  contact: Contact | null
  /** Vrai quand « Sans contact » est choisi (une note sur un bien). */
  sansContact: boolean
  /** Le lien choisi (`OptionLien.cle`) ; `null` : celui proposé par défaut. */
  lien: string | null
  type: TypeActivite
  /** `AAAA-MM-JJ`, jamais après aujourd'hui. */
  date: string
  /** `HH:MM`. */
  heure: string
  /** Minutes, ou vide. */
  duree: string
  resultat: ResultatAppel | ''
  compteRendu: string
  visite: CompteRenduVisite
  /** Réaction au bien visité dans la sélection ; `null` : celle que suggère le compte rendu. */
  reactionBien: Reaction | 'inchangee' | null
  /** Raison d'un refus, corrigée à la main ; `null` : elle suit les points négatifs. */
  raisonRefus: RaisonRefus | null
  /** La tâche que l'utilisateur a décoché « Marquer comme faite » ; `null` sinon. */
  relanceGardee: string | null
  /** Température choisie à l'étape 3 ; vide : celle de la fiche. */
  temperature: Temperature | ''
  prochaine: BrouillonProchaine
  /** Heure de la prochaine action (`HH:MM`), ou vide. */
  heureProchaine: string
  /** Motif de la prochaine action, ou vide. */
  motif: string
}

export type ErreursEchange = ErreursProchaine &
  Partial<Record<'contact' | 'compteRendu' | 'date' | 'heure' | 'duree' | 'heureProchaine', string>>

/** Le brouillon de départ : un appel maintenant, sans texte, la suite proposée. */
export function brouillonEchange(
  contact: Contact | null,
  maintenant: { date: string; heure: string },
  type: TypeActivite = 'appel',
): BrouillonEchange {
  return {
    contact,
    sansContact: false,
    lien: null,
    type,
    date: maintenant.date,
    heure: maintenant.heure,
    duree: '',
    resultat: '',
    compteRendu: '',
    visite: COMPTE_RENDU_VISITE_VIDE,
    reactionBien: null,
    raisonRefus: null,
    relanceGardee: null,
    temperature: '',
    // « Déjà prévu » vaut « planifier » quand rien d'autre n'est prévu (`prochaineEffective`).
    prochaine: prochaineVide('deja_prevue'),
    heureProchaine: '',
    motif: '',
  }
}

/** Change la personne : la relance à clore et la suite repartent de zéro. */
export function choisirContact(
  brouillon: BrouillonEchange,
  contact: Contact | null,
  sansContact = false,
): BrouillonEchange {
  return {
    ...brouillon,
    contact,
    sansContact: contact === null && sansContact,
    lien: null,
    relanceGardee: null,
    temperature: '',
    prochaine: prochaineVide('deja_prevue'),
  }
}

/** Vrai s'il y a de quoi garder : du texte, un résultat, ou un compte rendu de visite commencé. */
export function aGarder(
  brouillon: Pick<BrouillonEchange, 'compteRendu' | 'visite'> &
    Partial<Pick<BrouillonEchange, 'resultat'>>,
): boolean {
  const { visite } = brouillon
  return (
    brouillon.compteRendu.trim() !== '' ||
    (brouillon.resultat ?? '') !== '' ||
    visite.pointsPositifs.trim() !== '' ||
    !estVide(visite.pointsNegatifs) ||
    visite.interet !== '' ||
    visite.suite !== ''
  )
}

// ---------------------------------------------------------------------------
// Étape 1 : avec qui, lié à quoi, quand
// ---------------------------------------------------------------------------

function libelleProjet(projet: ProjetLiable): string {
  const genre = projet.lien.genre === 'vendeur' ? 'Projet de vente' : 'Projet d’achat'
  const quoi = projet.bien === null ? projet.nom : adresseBien(projet.bien)
  return quoi === null || quoi === '' ? genre : `${genre} · ${quoi}`
}

/**
 * Les liens proposés (« Lié à ») : les projets en cours, « Le bien seul » quand un bien est
 * connu (celui de la fiche, ou d'un projet de vente), puis « Rien d'autre ».
 */
export function optionsLien(source: {
  projets: readonly ProjetLiable[]
  biens: readonly Bien[]
}): OptionLien[] {
  const options: OptionLien[] = source.projets.map((projet) => ({
    cle: `projet:${projet.lien.genre}:${projet.lien.id}`,
    libelle: libelleProjet(projet),
    bien: projet.bien,
    projet: projet.lien,
  }))
  const biens = new Map<string, Bien>()
  for (const bien of source.biens) biens.set(bien.id, bien)
  for (const projet of source.projets)
    if (projet.bien !== null) biens.set(projet.bien.id, projet.bien)
  for (const bien of biens.values()) {
    options.push({
      cle: `bien:${bien.id}`,
      libelle: biens.size === 1 ? 'Le bien seul' : `Le bien seul · ${adresseBien(bien)}`,
      bien,
      projet: null,
    })
  }
  options.push({ cle: LIEN_RIEN, libelle: 'Rien d’autre', bien: null, projet: null })
  return options
}

/**
 * Le lien retenu : celui choisi s'il est encore proposé, sinon `parDefaut` (la fiche
 * ouverte, la tâche cochée), sinon le seul projet en cours, sinon « Rien d'autre ».
 */
export function lienRetenu(
  options: readonly OptionLien[],
  choisi: string | null,
  parDefaut: string | null,
): OptionLien {
  const rien: OptionLien = { cle: LIEN_RIEN, libelle: 'Rien d’autre', bien: null, projet: null }
  const trouver = (cle: string | null) =>
    cle === null ? undefined : options.find((option) => option.cle === cle)
  const projets = options.filter((option) => option.projet !== null)
  return (
    trouver(choisi) ??
    trouver(parDefaut) ??
    (projets.length === 1 ? projets[0] : undefined) ??
    trouver(LIEN_RIEN) ??
    rien
  )
}

/** La clé du lien d'une fiche (bien ou projet) ou d'une tâche ; `null` sans lien. */
export function cleLien(liens: { bien?: Bien | null; projet?: LienProjet | null }): string | null {
  if (liens.projet != null) return `projet:${liens.projet.genre}:${liens.projet.id}`
  if (liens.bien != null) return `bien:${liens.bien.id}`
  return null
}

/** Vérifie l'étape 1 : quelqu'un (ou « Sans contact » permis), une date passée, une heure. */
export function verifierEtape1(
  brouillon: BrouillonEchange,
  contexte: { aujourdhui: string; sansContactPermis: boolean },
): ErreursEchange {
  const erreurs: ErreursEchange = {}
  if (brouillon.contact === null && !(brouillon.sansContact && contexte.sansContactPermis)) {
    erreurs.contact = 'Choisissez avec qui.'
  }
  if (!estDateValide(brouillon.date)) erreurs.date = 'Choisissez une date.'
  else if (brouillon.date > contexte.aujourdhui) {
    erreurs.date = 'Un échange a déjà eu lieu : pour une action à venir, créez une tâche.'
  }
  if (!estHeureValide(brouillon.heure.trim())) erreurs.heure = 'Heure illisible. Exemple : 14:30.'
  return erreurs
}

/** « Appel avec Camille Martin · projet de vente 12 rue des Lilas · aujourd'hui 10 h 20 » */
export function resumeEtape1(
  brouillon: BrouillonEchange,
  lien: OptionLien,
  aujourdhui: string,
): string {
  const type = libelleType(brouillon.type)
  const qui = brouillon.contact === null ? type : `${type} avec ${nomComplet(brouillon.contact)}`
  const quoi = lien.cle === LIEN_RIEN ? null : lien.libelle.replace(/^Le bien seul · /, '')
  const jour =
    brouillon.date === ajouterJours(aujourdhui, -1)
      ? 'hier'
      : jourEnMots(brouillon.date, aujourdhui)
  const quand = `${jour} ${formaterHeure(brouillon.heure)}`.trim()
  const duree = Number(brouillon.duree)
  return [
    qui,
    quoi === null || quoi === 'Le bien seul' ? null : quoi.charAt(0).toLowerCase() + quoi.slice(1),
    quand,
    brouillon.duree === '' || !Number.isFinite(duree) ? null : formaterDuree(duree),
  ]
    .filter((partie): partie is string => partie !== null && partie !== '')
    .join(' · ')
}

/** Le libellé d'un type dans la fenêtre (« Message » pour un SMS). */
export function libelleType(type: TypeActivite): string {
  return (
    TYPES_ECHANGE.find((option) => option.valeur === type)?.libelle ?? libelleTypeActivite(type)
  )
}

// ---------------------------------------------------------------------------
// Étape 2 : la tâche que l'échange clôt
// ---------------------------------------------------------------------------

/** Les tâches auxquelles un échange de ce type répond (une relance se fait par un appel…). */
const CATEGORIES_CLOSES: Partial<Record<TypeActivite, readonly CategorieTache[]>> = {
  appel: ['relance', 'prospection'],
  sms: ['relance', 'prospection'],
  courriel: ['relance', 'prospection'],
  porte_a_porte: ['prospection', 'relance'],
  rendez_vous: ['rendez_vous', 'estimation', 'relance', 'prospection'],
  estimation: ['estimation', 'rendez_vous'],
  visite: ['visite'],
}

/**
 * La tâche que l'échange clôt par défaut : la plus ancienne des tâches à faire du contact,
 * prévue aujourd'hui ou en retard, à laquelle ce type d'échange répond. `null` s'il n'y en a
 * pas (une note ne clôt rien).
 */
export function tacheAClore(
  taches: readonly Tache[],
  type: TypeActivite,
  aujourdhui: string,
): Tache | null {
  const categories = CATEGORIES_CLOSES[type] ?? []
  return (
    [...taches]
      .filter(
        (tache) =>
          tache.etat === 'a_faire' &&
          tache.echeance <= aujourdhui &&
          (categories as readonly string[]).includes(tache.categorie),
      )
      .sort(
        (a, b) =>
          a.echeance.localeCompare(b.echeance) || (a.heure ?? '99').localeCompare(b.heure ?? '99'),
      )[0] ?? null
  )
}

/**
 * Les tâches qu'un échange lié à ce bien ou à ce projet peut clore : celles qui y sont liées
 * aussi, pour que l'activité, qui reprend les liens de la tâche close, reste au bon endroit.
 * Sans lien (« Rien d'autre »), toutes celles du contact.
 */
export function tachesDuLien(taches: readonly Tache[], lien: OptionLien): Tache[] {
  if (lien.projet !== null) {
    const colonne = lien.projet.genre === 'vendeur' ? 'projet_vendeur_id' : 'projet_acquereur_id'
    const id = lien.projet.id
    return taches.filter((tache) => tache[colonne] === id)
  }
  if (lien.bien !== null) {
    const id = lien.bien.id
    return taches.filter((tache) => tache.bien_id === id)
  }
  return [...taches]
}

/**
 * La tâche que l'échange clôt : la tâche cochée (ouverture depuis une tâche), sinon celle
 * que propose `tacheAClore` ; aucune si l'utilisateur a décoché la case.
 */
export function tacheClose(
  brouillon: Pick<BrouillonEchange, 'type' | 'relanceGardee' | 'contact'>,
  contexte: {
    taches: readonly Tache[] | null
    lien: OptionLien
    aujourdhui: string
    cochee?: Tache | null
  },
): { candidate: Tache | null; close: Tache | null } {
  if (brouillon.contact === null) return { candidate: null, close: null }
  const candidate =
    contexte.cochee != null && contexte.cochee.contact_id === brouillon.contact.id
      ? contexte.cochee
      : contexte.taches === null
        ? null
        : tacheAClore(
            tachesDuLien(contexte.taches, contexte.lien),
            brouillon.type,
            contexte.aujourdhui,
          )
  const close = candidate !== null && candidate.id !== brouillon.relanceGardee ? candidate : null
  return { candidate, close }
}

/** Le jour d'une tâche, entre parenthèses : « (demain) », « (en retard de 2 j) ». */
function quandEntreParentheses(echeance: string, aujourdhui: string, suite = ''): string {
  const retard = Math.round(
    (Date.parse(`${aujourdhui}T00:00:00Z`) - Date.parse(`${echeance}T00:00:00Z`)) / 86_400_000,
  )
  if (retard > 0) return `(en retard de ${retard} j${suite})`
  const jour = libelleJour(echeance, aujourdhui)
  const enMinuscules = /^(Aujourd|Demain)/.test(jour)
    ? jour.charAt(0).toLowerCase() + jour.slice(1)
    : jour
  return `(${enMinuscules}${suite})`
}

/** « « Retour sur l'avis de valeur » (en retard de 2 j) » : la tâche que l'échange va cocher. */
export function texteTacheClose(tache: Tache, aujourdhui: string): string {
  return `« ${tache.titre} » ${quandEntreParentheses(tache.echeance, aujourdhui)}`
}

/** « « Relancer Camille Fictif » (lun. 23 nov.) », pour « Déjà prévu ». */
export function texteDejaPrevu(suite: SuitePrevue, aujourdhui: string): string {
  const serie = suite.serie ? ', suite de la série' : ''
  return `« ${suite.titre} » ${quandEntreParentheses(suite.echeance, aujourdhui, serie)}`
}

/** La visite porte sur un bien d'un projet d'achat : la réaction au bien peut se mettre à jour. */
export function reactionPossible(close: Tache | null, type: TypeActivite): boolean {
  return (
    close !== null &&
    type === 'visite' &&
    close.projet_acquereur_id !== null &&
    close.bien_id !== null
  )
}

/** La réaction qui sera enregistrée : celle choisie, sinon celle que suggère le compte rendu. */
export function reactionRetenue(
  brouillon: Pick<BrouillonEchange, 'reactionBien' | 'visite'>,
): Reaction | 'inchangee' {
  return brouillon.reactionBien ?? reactionApresVisite(brouillon.visite) ?? 'inchangee'
}

/** Ce qu'on demande dans le texte : « Qu'avez-vous échangé avec Camille ? ». */
export function libelleTexte(type: TypeActivite, contact: Contact | null): string {
  const prenom = contact === null ? null : contact.prenom.trim() || nomComplet(contact)
  if (type === 'note') return prenom === null ? 'Votre note' : `Votre note sur ${prenom}`
  if (type === 'visite') return 'Note libre (facultatif)'
  return prenom === null ? 'Qu’avez-vous échangé ?' : `Qu’avez-vous échangé avec ${prenom} ?`
}

// ---------------------------------------------------------------------------
// Étape 3 : et ensuite
// ---------------------------------------------------------------------------

/** La température qui fixe le rythme : celle choisie à l'étape 3, sinon celle de la fiche. */
export function temperatureRetenue(
  brouillon: Pick<BrouillonEchange, 'temperature' | 'contact'>,
): Temperature | null {
  if (brouillon.temperature !== '') return brouillon.temperature
  return (
    TEMPERATURES.find((option) => option.valeur === brouillon.contact?.temperature)?.valeur ?? null
  )
}

/**
 * La prochaine action proposée : après une visite, rappeler l'acquéreur le lendemain
 * (cadrage, automatisations) ; sinon, relancer au rythme de la température.
 */
export function prochaineProposee(
  brouillon: Pick<BrouillonEchange, 'contact' | 'type' | 'temperature'>,
  aujourdhui: string,
  delais: DelaisRelance,
): ProchaineProposee {
  const { contact, type } = brouillon
  if (type === 'visite') {
    return {
      titre: contact === null ? 'Rappeler après la visite' : titreRappelVisite(contact),
      echeance: ajouterJours(aujourdhui, JOURS_RAPPEL_APRES_VISITE),
    }
  }
  return {
    titre: contact === null ? 'Relancer' : titreRelance(contact),
    echeance: proposerRelance(aujourdhui, temperatureRetenue(brouillon), delais).echeance,
  }
}

/** D'où vient la date proposée : « contact chaud, donc dans 1 semaine ». */
export function origineProposition(
  brouillon: Pick<BrouillonEchange, 'contact' | 'type' | 'temperature'>,
  aujourdhui: string,
  delais: DelaisRelance,
): string {
  if (brouillon.type === 'visite') return 'le lendemain de la visite'
  const rythme = proposerRelance(aujourdhui, temperatureRetenue(brouillon), delais)
  const temperature = libelleTemperature(rythme.temperature)?.toLowerCase() ?? ''
  return rythme.parDefaut
    ? `température non renseignée, donc dans ${libelleDelai(rythme.delai)}`
    : `contact ${temperature}, donc dans ${libelleDelai(rythme.delai)}`
}

/** La date qu'un délai en pastille donne, depuis aujourd'hui. */
export function dateDuDelai(aujourdhui: string, code: string): string {
  return ajouterDelai(aujourdhui, code) ?? aujourdhui
}

/**
 * Ce qui restera prévu pour le contact après l'enregistrement : la plus proche des autres
 * tâches à faire (et la suite d'une série, ou ce que créera une automatisation, si
 * l'échange clôt une tâche) ; `null` s'il n'y a rien.
 */
export function resteePrevue(
  taches: readonly Tache[],
  close: Tache | null,
  aujourdhui: string,
  automatisations?: ReglagesAutomatisations,
): SuitePrevue | null {
  if (close !== null) {
    return plusProcheSuite(
      suitePrevue(close, taches, aujourdhui),
      automatisations === undefined ? null : suiteAutomatique(close, automatisations, aujourdhui),
    )
  }
  const prochaine = [...taches]
    .filter((tache) => tache.etat === 'a_faire')
    .sort((a, b) => a.echeance.localeCompare(b.echeance))[0]
  return prochaine === undefined
    ? null
    : { titre: prochaine.titre, echeance: prochaine.echeance, serie: false }
}

/**
 * La prochaine action telle qu'elle s'applique : « déjà prévu » n'a de sens que si quelque
 * chose reste prévu ; sinon, on planifie la relance proposée.
 */
export function prochaineEffective(
  prochaine: BrouillonProchaine,
  suite: SuitePrevue | null,
): BrouillonProchaine {
  return prochaine.mode === 'deja_prevue' && suite === null
    ? { ...prochaine, mode: 'planifier' }
    : prochaine
}

/** « Ce qui sera enregistré » : trois lignes au plus. */
export function recapitulatif(
  brouillon: BrouillonEchange,
  contexte: {
    lien: OptionLien
    close: Tache | null
    suite: SuitePrevue | null
    aujourdhui: string
    delais: DelaisRelance
  },
): string[] {
  const { lien, close, suite, aujourdhui, delais } = contexte
  const resultat =
    brouillon.type === 'appel' ? libelleResultatAppel(brouillon.resultat || null) : null
  const quoi =
    lien.projet !== null
      ? lien.libelle
          .replace(/^Projet de vente · /, 'projet ')
          .replace(/^Projet d’achat · /, 'projet ')
      : lien.bien !== null
        ? adresseBien(lien.bien)
        : null
  const lignes = [
    [
      libelleType(brouillon.type),
      resultat,
      brouillon.contact === null ? 'sans contact' : nomComplet(brouillon.contact),
      quoi,
      brouillon.date === aujourdhui ? null : `le ${formaterJourMois(brouillon.date, aujourdhui)}`,
    ]
      .filter((partie): partie is string => partie !== null && partie !== '')
      .join(' · '),
  ]
  if (close !== null) {
    lignes.push(`${close.categorie === 'relance' ? 'Relance' : 'Tâche'} « ${close.titre} » close`)
  }
  if (brouillon.contact === null) return lignes
  const prochaine = prochaineEffective(brouillon.prochaine, suite)
  if (prochaine.mode === 'planifier') {
    const { echeance } = prochaineAffichee(
      prochaine,
      prochaineProposee(brouillon, aujourdhui, delais),
    )
    const jour = estDateValide(echeance) ? formaterJourLongMinuscule(echeance, aujourdhui) : ''
    lignes.push(`Nouvelle relance le ${jour}`)
  } else if (prochaine.mode === 'aucune') {
    lignes.push('Aucune prochaine action')
  } else if (suite !== null) {
    lignes.push(`Rien de plus : ${texteDejaPrevu(suite, aujourdhui)} reste prévu`)
  }
  const temperature = temperatureChangee(brouillon)
  if (temperature !== null) {
    lignes.push(`Température : ${libelleTemperature(temperature)?.toLowerCase() ?? ''}`)
  }
  return lignes
}

/** « lundi 21 décembre » (l'année si elle diffère). */
function formaterJourLongMinuscule(date: string, aujourdhui: string): string {
  const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  )
  return `${jour} ${formaterJourMois(date, aujourdhui)}`
}

/** La nouvelle température, si elle diffère de celle de la fiche ; `null` sinon. */
export function temperatureChangee(
  brouillon: Pick<BrouillonEchange, 'temperature' | 'contact'>,
): Temperature | null {
  if (brouillon.contact === null || brouillon.temperature === '') return null
  return brouillon.temperature === brouillon.contact.temperature ? null : brouillon.temperature
}

// ---------------------------------------------------------------------------
// Enregistrement
// ---------------------------------------------------------------------------

/** Le moment de l'échange, à reporter sur l'activité créée par la boucle. */
export type MomentEchange = { date: string; heure: string; duree: number | null }

/** Ce qui part vers la base : la boucle (une tâche est close) ou l'activité puis la tâche. */
export type EnvoiEchange =
  | {
      genre: 'boucle'
      parametres: ParametresBoucle
      /** Le contact de la tâche close : l'activité créée est la sienne. */
      contactId: string
      moment: MomentEchange
      echeance: string | null
    }
  | {
      genre: 'simple'
      activite: ValeursActivite
      tache: ValeursTache | null
      /** La température à écrire sur la fiche, si elle change. */
      temperature: { contactId: string; valeur: Temperature } | null
      echeance: string | null
    }

export type ContexteEchange = {
  aujourdhui: string
  delais: DelaisRelance
  /** Les automatisations choisies (Réglages) ; celles par défaut si elles manquent. */
  automatisations?: ReglagesAutomatisations
  /** Les tâches à faire du contact. */
  taches: readonly Tache[]
  /** La tâche que l'échange clôt, ou `null`. */
  close: Tache | null
  /** Le bien ou le projet liés (« Lié à »). */
  lien: OptionLien
  /** « Sans contact » est permis (un bien) : rien n'est alors prévu ensuite. */
  sansContactPermis?: boolean
}

/**
 * Vérifie les trois étapes et prépare l'envoi. Quand une tâche est close, l'envoi passe par
 * la boucle de relance, qui fait tout en une seule opération ; sinon, l'activité entre au
 * journal, puis la prochaine action (relance) est créée.
 */
export function preparerEchange(
  brouillon: BrouillonEchange,
  contexte: ContexteEchange,
): { ok: true; envoi: EnvoiEchange } | { ok: false; erreurs: ErreursEchange; etape: EtapeEchange } {
  const { aujourdhui, delais, automatisations, taches, close, lien } = contexte
  const contact = brouillon.contact

  const erreurs1 = verifierEtape1(brouillon, {
    aujourdhui,
    sansContactPermis: contexte.sansContactPermis ?? false,
  })
  const activite = preparerActivite(
    {
      ...brouillonActiviteVide(
        brouillon.type,
        { date: brouillon.date, heure: brouillon.heure.trim() },
        { contact, bien: lien.bien, projet: lien.projet },
      ),
      duree: brouillon.duree,
      resultat: brouillon.resultat,
      compteRendu: brouillon.compteRendu,
      visite: brouillon.visite,
    },
    aujourdhui,
  )
  const erreursActivite: ErreursActivite = activite.ok ? {} : activite.erreurs
  if (erreursActivite.duree !== undefined) erreurs1.duree = erreursActivite.duree
  if (Object.keys(erreurs1).length > 0) return { ok: false, erreurs: erreurs1, etape: 1 }
  if (erreursActivite.compteRendu !== undefined) {
    return { ok: false, erreurs: { compteRendu: erreursActivite.compteRendu }, etape: 2 }
  }
  if (!activite.ok) return { ok: false, erreurs: erreursActivite, etape: 1 }

  const suite = resteePrevue(taches, close, aujourdhui, automatisations)
  // Sans contact, rien n'est prévu ensuite : il n'y a personne à relancer.
  const prochaine =
    contact === null ? prochaineVide('aucune') : prochaineEffective(brouillon.prochaine, suite)
  const proposee = prochaineProposee(brouillon, aujourdhui, delais)
  const verifiee = verifierProchaine(prochaine, proposee, aujourdhui)
  const heureProchaine = brouillon.heureProchaine.trim()
  const erreurs3: ErreursEchange = verifiee.ok ? {} : { ...verifiee.erreurs }
  if (prochaine.mode === 'planifier' && heureProchaine !== '' && !estHeureValide(heureProchaine)) {
    erreurs3.heureProchaine = 'Heure illisible. Exemple : 14:30.'
  }
  if (Object.keys(erreurs3).length > 0 || !verifiee.ok) {
    return { ok: false, erreurs: erreurs3, etape: 3 }
  }
  const echeance = verifiee.tache?.echeance ?? null
  const motif = brouillon.motif.trim().slice(0, LONGUEURS_MAX_TACHE.motif)

  if (close === null || contact === null) {
    let tache: ValeursTache | null = null
    if (verifiee.tache !== null && contact !== null) {
      const preparee = preparerTache({
        ...brouillonTacheVide(verifiee.tache.echeance, {
          contact,
          bien: lien.bien,
          projet: lien.projet,
        }),
        titre: verifiee.tache.titre,
        motif,
        heure: heureProchaine,
        categorie: 'relance',
      })
      if (!preparee.ok) return { ok: false, erreurs: preparee.erreurs, etape: 3 }
      tache = preparee.valeurs
    }
    const temperature = temperatureChangee(brouillon)
    return {
      ok: true,
      envoi: {
        genre: 'simple',
        activite: activite.valeurs,
        tache,
        temperature:
          temperature === null || contact === null
            ? null
            : { contactId: contact.id, valeur: temperature },
        echeance,
      },
    }
  }

  const relanceProposee = automatisations?.relance_suivante.active ?? true
  const depart = brouillonBoucle(close, contact, { aujourdhui, delais, suite, relanceProposee })
  const affichee = prochaineAffichee(prochaine, proposee)
  const boucle = preparerBoucle(
    {
      ...depart,
      type: brouillon.type,
      resultat: brouillon.type === 'appel' ? brouillon.resultat : '',
      compteRendu: brouillon.compteRendu,
      visite: brouillon.visite,
      reactionBien: brouillon.reactionBien,
      raisonRefus: brouillon.raisonRefus,
      mode: prochaine.mode,
      temperature: temperatureRetenue(brouillon) ?? '',
      titre: affichee.titre,
      echeance: affichee.echeance,
      heure: heureProchaine,
      motif,
    },
    { tache: close, contact, aujourdhui, suite, relanceProposee },
  )
  if (!boucle.ok) {
    // Les vérifications sont les mêmes que plus haut : ce cas ne devrait pas se produire.
    const { compteRendu, titre, echeance: erreurDate, mode, heure } = boucle.erreurs
    return {
      ok: false,
      etape: compteRendu === undefined ? 3 : 2,
      erreurs: {
        ...(compteRendu === undefined ? {} : { compteRendu }),
        ...(titre === undefined && mode === undefined ? {} : { titre: titre ?? mode }),
        ...(erreurDate === undefined ? {} : { echeance: erreurDate }),
        ...(heure === undefined ? {} : { heureProchaine: heure }),
      },
    }
  }
  return {
    ok: true,
    envoi: {
      genre: 'boucle',
      parametres: boucle.parametres,
      contactId: contact.id,
      moment: {
        date: activite.valeurs.date_activite ?? aujourdhui,
        heure: activite.valeurs.heure ?? brouillon.heure,
        duree: activite.valeurs.duree ?? null,
      },
      echeance,
    },
  }
}

/**
 * L'activité créée par la boucle est datée du moment de l'enregistrement (fonction
 * `boucler_tache`). Quand l'échange a eu lieu à un autre moment (date, heure ou durée
 * saisies à l'étape 1), on la retrouve (la plus récente du contact, de ce type, créée depuis
 * `depuis`) et on la corrige.
 */
export function momentACorriger(activite: Activite, moment: MomentEchange): boolean {
  return (
    activite.date_activite !== moment.date ||
    activite.heure.slice(0, 5) !== moment.heure.slice(0, 5) ||
    activite.duree !== moment.duree
  )
}

async function corrigerMoment(
  client: SupabaseClient,
  envoi: Extract<EnvoiEchange, { genre: 'boucle' }>,
  depuis: string,
): Promise<boolean> {
  const lues = await listerPage(client, 'activites', {
    filtres: [
      { colonne: 'contact_id', genre: 'egal', valeur: envoi.contactId },
      { colonne: 'type', genre: 'egal', valeur: envoi.parametres.p_type },
      { colonne: 'created_at', genre: 'min', valeur: depuis },
    ],
    tri: [{ colonne: 'created_at', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  if (!lues.ok) return false
  const activite = lues.donnees.lignes[0]
  if (activite === undefined) return false
  if (!momentACorriger(activite, envoi.moment)) return true
  const corrigee = await modifierActivite(client, activite.id, {
    ...activite,
    date_activite: envoi.moment.date,
    heure: envoi.moment.heure,
    duree: envoi.moment.duree,
  })
  return corrigee.ok
}

/**
 * Enregistre l'échange. `activiteDejaCreee` : un premier essai a déjà mis l'activité au
 * journal ; seule la tâche reste à créer.
 */
export async function enregistrerEchange(
  client: SupabaseClient,
  envoi: EnvoiEchange,
  activiteDejaCreee: boolean,
  maintenant: Date = new Date(),
): Promise<
  | { ok: true; avertissement: string | null }
  | { ok: false; message: string; activiteCreee: boolean }
> {
  if (envoi.genre === 'boucle') {
    // Une marge d'une minute couvre un léger écart d'horloge entre l'appareil et la base.
    const depuis = new Date(maintenant.getTime() - 60_000).toISOString()
    const resultat = await bouclerTache(client, envoi.parametres)
    if (!resultat.ok) {
      return {
        ok: false,
        message: `L'enregistrement a échoué. ${resultat.erreur.message}`,
        activiteCreee: false,
      }
    }
    const corrige = await corrigerMoment(client, envoi, depuis)
    return {
      ok: true,
      avertissement: corrige
        ? null
        : 'L’échange est enregistré, à l’heure de l’enregistrement : corrigez sa date dans l’historique si besoin.',
    }
  }

  if (!activiteDejaCreee) {
    const activite = await creerActivite(client, envoi.activite)
    if (!activite.ok) {
      return {
        ok: false,
        message: `L'enregistrement a échoué. ${activite.erreur.message}`,
        activiteCreee: false,
      }
    }
  }
  if (envoi.tache !== null) {
    const tache: Resultat<Tache> = await creer(client, 'taches', envoi.tache)
    if (!tache.ok) {
      return {
        ok: false,
        message: `L’échange est enregistré, mais la prochaine action n'a pas pu l'être. ${tache.erreur.message}`,
        activiteCreee: true,
      }
    }
  }
  if (envoi.temperature !== null) {
    const temperature = await changerTemperatureEchange(
      client,
      envoi.temperature.contactId,
      envoi.temperature.valeur,
    )
    if (!temperature.ok) {
      return {
        ok: true,
        avertissement: `La température n'a pas pu être changée. ${temperature.erreur.message}`,
      }
    }
  }
  return { ok: true, avertissement: null }
}

/** Le message qui confirme l'enregistrement. */
export function messageEchange(
  contact: Contact | null,
  echeance: string | null,
  aujourdhui: string,
): string {
  const debut =
    contact === null ? 'Ajouté au journal.' : `Ajouté au journal ${deNom(nomComplet(contact))}.`
  if (echeance === null) return debut
  return `${debut} ${phraseProchaineAction(echeance, aujourdhui)}`
}

// ---------------------------------------------------------------------------
// Brouillon gardé sur l'appareil
// ---------------------------------------------------------------------------

/** Ce qui est gardé d'une saisie non enregistrée. */
export type BrouillonGarde = {
  etape: EtapeEchange
  /** Le contact choisi, `aucun` (« Sans contact ») ou vide. */
  contactId: string
  lien: string | null
  type: TypeActivite
  date: string
  heure: string
  duree: string
  resultat: ResultatAppel | ''
  compteRendu: string
  visite: CompteRenduVisite
  /** Moment où il a été gardé (ISO). */
  le: string
}

/** Un brouillon plus vieux que cela n'est plus proposé. */
export const JOURS_GARDE_BROUILLON = 14

const PREFIXE_CLE = 'immocrm.echange.'

/**
 * La clé du brouillon : la fiche ouverte (l'identifiant du contact comme à l'étape D.6,
 * `bien.`, `vendeur.` ou `acquereur.` suivi de l'identifiant), la tâche cochée
 * (`tache.<id>`), ou `libre` (ouvert depuis la navigation).
 */
export function cleBrouillonEchange(origine: string): string {
  return `${PREFIXE_CLE}${origine}`
}

export function ficheEchange(lien: LienFiche): string {
  if ('contactId' in lien) return lien.contactId
  if ('bienId' in lien) return `bien.${lien.bienId}`
  if ('projetVendeurId' in lien) return `vendeur.${lien.projetVendeurId}`
  return `acquereur.${lien.projetAcquereurId}`
}

export function brouillonAGarder(
  brouillon: BrouillonEchange,
  etape: EtapeEchange,
  maintenant: Date,
): BrouillonGarde {
  return {
    etape,
    contactId: brouillon.contact?.id ?? (brouillon.sansContact ? 'aucun' : ''),
    lien: brouillon.lien,
    type: brouillon.type,
    date: brouillon.date,
    heure: brouillon.heure,
    duree: brouillon.duree,
    resultat: brouillon.resultat,
    compteRendu: brouillon.compteRendu,
    visite: brouillon.visite,
    le: maintenant.toISOString(),
  }
}

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur : ''
}

function parmi<V extends string>(valeur: unknown, options: readonly { valeur: V }[]): V | '' {
  return options.find((option) => option.valeur === valeur)?.valeur ?? ''
}

/** Les points négatifs gardés ; un simple texte dans un brouillon d'avant l'étape J.4. */
function negatifsGardes(valeur: unknown): CompteRenduVisite['pointsNegatifs'] {
  if (typeof valeur !== 'object' || valeur === null) {
    return propositionDepuis(POINTS_NEGATIFS, null, texte(valeur))
  }
  const { choix, precision } = valeur as Record<string, unknown>
  return propositionDepuis(
    POINTS_NEGATIFS,
    Array.isArray(choix) ? choix.map(texte) : null,
    texte(precision),
  )
}

/**
 * Relit un brouillon gardé. `null` s'il est illisible, vide, ou trop vieux
 * (`JOURS_GARDE_BROUILLON`). Un brouillon d'avant l'étape H.4 (sans étape ni date) reprend
 * à l'étape 2, daté du moment où il a été gardé.
 */
export function lireBrouillonGarde(
  contenu: string | null,
  maintenant: Date,
): BrouillonGarde | null {
  if (contenu === null) return null
  let lu: unknown
  try {
    lu = JSON.parse(contenu)
  } catch {
    return null
  }
  if (typeof lu !== 'object' || lu === null) return null
  const objet = lu as Record<string, unknown>
  const type = parmi(objet.type, TYPES_ACTIVITE)
  const le = new Date(texte(objet.le))
  if (type === '' || Number.isNaN(le.getTime())) return null
  if (maintenant.getTime() - le.getTime() > JOURS_GARDE_BROUILLON * 24 * 3600 * 1000) return null
  const visite =
    typeof objet.visite === 'object' && objet.visite !== null
      ? (objet.visite as Record<string, unknown>)
      : {}
  const etape = objet.etape === 1 || objet.etape === 2 || objet.etape === 3 ? objet.etape : 2
  const date = texte(objet.date)
  const heure = texte(objet.heure)
  const duree = texte(objet.duree)
  const garde: BrouillonGarde = {
    etape,
    contactId: texte(objet.contactId),
    lien: typeof objet.lien === 'string' ? objet.lien : null,
    type,
    date: estDateValide(date) ? date : le.toISOString().slice(0, 10),
    heure: estHeureValide(heure) ? heure : '',
    duree: /^\d{1,4}$/.test(duree) ? duree : '',
    resultat: parmi(objet.resultat, RESULTATS_APPEL),
    compteRendu: texte(objet.compteRendu),
    visite: {
      pointsPositifs: texte(visite.pointsPositifs),
      pointsNegatifs: negatifsGardes(visite.pointsNegatifs),
      interet: parmi(visite.interet, INTERETS_VISITE),
      suite: parmi(visite.suite, SUITES_VISITE),
    },
    le: le.toISOString(),
  }
  return aGarder(garde) ? garde : null
}

/** La saisie reprise d'un brouillon gardé (la suite repart de la proposition). */
export function brouillonDepuisGarde(
  garde: BrouillonGarde,
  contact: Contact | null,
  maintenant: { date: string; heure: string },
): BrouillonEchange {
  return {
    ...brouillonEchange(contact, maintenant, garde.type),
    sansContact: contact === null && garde.contactId === 'aucun',
    lien: garde.lien,
    date: garde.date,
    heure: garde.heure === '' ? maintenant.heure : garde.heure,
    duree: garde.duree,
    resultat: garde.type === 'appel' ? garde.resultat : '',
    compteRendu: garde.compteRendu,
    visite: garde.visite,
  }
}

/** Le brouillon gardé pour cette origine sur cet appareil, ou `null`. */
export function brouillonMemorise(
  origine: string,
  maintenant: Date = new Date(),
): BrouillonGarde | null {
  try {
    return lireBrouillonGarde(window.localStorage.getItem(cleBrouillonEchange(origine)), maintenant)
  } catch {
    return null
  }
}

/** Garde le brouillon (ou l'efface s'il n'y a plus rien à garder). */
export function memoriserBrouillon(
  origine: string,
  brouillon: BrouillonEchange,
  etape: EtapeEchange,
): void {
  try {
    const cle = cleBrouillonEchange(origine)
    if (aGarder(brouillon)) {
      window.localStorage.setItem(
        cle,
        JSON.stringify(brouillonAGarder(brouillon, etape, new Date())),
      )
    } else {
      window.localStorage.removeItem(cle)
    }
  } catch {
    // Mémoire de l'appareil indisponible (navigation privée) : on s'en passe.
  }
}

/** Efface le brouillon gardé (après l'enregistrement). */
export function oublierBrouillon(origine: string): void {
  try {
    window.localStorage.removeItem(cleBrouillonEchange(origine))
  } catch {
    // Rien à faire.
  }
}

/** Ce qu'il faut de la mémoire de l'appareil pour y faire le ménage. */
type Memoire = Pick<Storage, 'length' | 'key' | 'getItem' | 'removeItem'>

/** Efface les brouillons que `aEffacer` désigne. Sans mémoire disponible, rien à faire. */
function effacerBrouillons(
  aEffacer: (cle: string, contenu: string | null) => boolean,
  memoire: Memoire | undefined,
): void {
  try {
    const appareil = memoire ?? window.localStorage
    const cles = Array.from({ length: appareil.length }, (_, rang) => appareil.key(rang))
    for (const cle of cles) {
      if (cle?.startsWith(PREFIXE_CLE) && aEffacer(cle, appareil.getItem(cle))) {
        appareil.removeItem(cle)
      }
    }
  } catch {
    // Mémoire de l'appareil indisponible (navigation privée) : rien n'y est gardé.
  }
}

/** La fiche désignée dans un brouillon gardé, même périmé. */
function contactDuBrouillon(contenu: string | null): string {
  try {
    const lu: unknown = JSON.parse(contenu ?? '')
    return typeof lu === 'object' && lu !== null
      ? texte((lu as Record<string, unknown>).contactId)
      : ''
  } catch {
    return ''
  }
}

/**
 * Une personne effacée (suppression définitive, anonymisation) ne doit rien laisser sur
 * l'appareil : le brouillon de sa fiche, et tout brouillon qui la désigne (tâche, bien, projet).
 */
export function effacerBrouillonsDuContact(contactId: string, memoire?: Memoire): void {
  effacerBrouillons(
    (cle, contenu) =>
      cle === cleBrouillonEchange(contactId) || contactDuBrouillon(contenu) === contactId,
    memoire,
  )
}

/** À la déconnexion : aucune saisie ne reste sur l'appareil. */
export function effacerTousLesBrouillons(memoire?: Memoire): void {
  effacerBrouillons(() => true, memoire)
}

/** À l'ouverture : les brouillons qui ne seront plus proposés (périmés, illisibles) partent. */
export function purgerBrouillons(maintenant: Date = new Date(), memoire?: Memoire): void {
  effacerBrouillons((_, contenu) => lireBrouillonGarde(contenu, maintenant) === null, memoire)
}

/** Vrai quand une saisie non enregistrée attend pour cette origine (`ficheEchange`). */
export function brouillonEnAttente(origine: string): boolean {
  return brouillonMemorise(origine) !== null
}

/**
 * Un rendez-vous noté comme fait avant son heure : l'échange ne peut pas être daté dans le
 * futur, il le sera de maintenant. La mention à afficher, `null` sinon.
 */
export function mentionRendezVousAVenir(
  tache: { echeance: string; heure: string | null },
  maintenant: { date: string; heure: string },
): string | null {
  if (tache.heure === null) return null
  const heure = tache.heure.slice(0, 5)
  if (`${tache.echeance} ${heure}` <= `${maintenant.date} ${maintenant.heure}`) return null
  const jour =
    tache.echeance === maintenant.date
      ? 'aujourd’hui'
      : `le ${formaterJourMois(tache.echeance, maintenant.date)}`
  return `Ce rendez-vous est prévu ${jour} à ${formaterHeure(tache.heure)} : l’échange sera daté de maintenant.`
}
