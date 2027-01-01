import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, type Resultat } from '../../lib/donnees'
import {
  ajouterJours,
  ecartJours,
  finDeSemaine,
  formaterDuree,
  jourDeSemaine,
} from '../../lib/dates'
import {
  calculerChaine,
  effortDuCalcul,
  parametresValides,
  type Parametres,
} from '../objectifs/calcul'
import type { Objectif } from '../objectifs/objectifs'
import type { ClePeriodeTableau } from './pilotage'

/**
 * Le volet Effort du tableau de bord (étape 3.2) : « est-ce que je travaille assez ? ».
 * Les nombres viennent de la fonction `effort_hebdomadaire` (calcul fait par la base, à partir
 * du journal d'activité et des fiches contact) ; ici, seulement la mise en forme et la
 * comparaison à l'objectif hebdomadaire. Fonctions pures, sauf `lireEffort`.
 */

/** Les quatre indicateurs d'effort. */
export type CleIndicateur = 'appels' | 'portes' | 'contacts' | 'estimations'

/** Les cinq types d'activité du temps passé. */
export type CleTemps = 'prospection' | 'rendezVous' | 'visites' | 'suivi' | 'administratif'

/** Une semaine d'effort (du lundi au dimanche). */
export type SemaineEffort = {
  /** Lundi de la semaine (`AAAA-MM-JJ`). */
  semaine: string
  appels: number
  portes: number
  contacts: number
  estimations: number
  /** Minutes passées, par type d'activité (seules les activités dont la durée est saisie). */
  temps: Record<CleTemps, number>
  /** Activités de la semaine sans durée saisie (notes exceptées). */
  sansDuree: number
}

/** Les indicateurs, dans l'ordre d'affichage. */
export const INDICATEURS: readonly {
  cle: CleIndicateur
  libelle: string
  /** Le nom au pluriel dans une phrase : « 3 appels sur 40 ». */
  pluriel: string
  singulier: string
}[] = [
  { cle: 'appels', libelle: 'Appels de prospection', pluriel: 'appels', singulier: 'appel' },
  { cle: 'portes', libelle: 'Portes frappées', pluriel: 'portes', singulier: 'porte' },
  { cle: 'contacts', libelle: 'Nouveaux contacts', pluriel: 'contacts', singulier: 'contact' },
  {
    cle: 'estimations',
    libelle: 'Estimations réalisées',
    pluriel: 'estimations',
    singulier: 'estimation',
  },
]

/** Les types d'activité du temps passé, dans l'ordre d'affichage, avec ce qu'ils comprennent. */
export const TYPES_TEMPS: readonly { cle: CleTemps; libelle: string; detail: string }[] = [
  {
    cle: 'prospection',
    libelle: 'Prospection',
    detail: 'Portes frappées, appels et messages de prospection',
  },
  { cle: 'rendezVous', libelle: 'Rendez-vous', detail: 'Rendez-vous et estimations' },
  { cle: 'visites', libelle: 'Visites', detail: 'Visites avec les acquéreurs' },
  {
    cle: 'suivi',
    libelle: 'Suivi des clients',
    detail: 'Appels et messages aux personnes qui ont un projet',
  },
  { cle: 'administratif', libelle: 'Administratif', detail: 'Documents envoyés et autres tâches' },
]

/** Nombre de semaines de l'historique. */
export const SEMAINES_HISTORIQUE = 12

// ---------------------------------------------------------------------------
// Objectif hebdomadaire
// ---------------------------------------------------------------------------

/** L'objectif de la semaine pour chaque indicateur ; `null` : pas d'objectif fixé. */
export type ObjectifsEffort = Record<CleIndicateur, number | null>

/** Aucun objectif fixé. */
export const SANS_OBJECTIF: ObjectifsEffort = {
  appels: null,
  portes: null,
  contacts: null,
  estimations: null,
}

/**
 * L'objectif hebdomadaire de l'année (écran Objectifs, étape 3.1). Appels et portes : le
 * chiffre saisi, ou aucun. Nouveaux contacts et estimations : le chiffre saisi, sinon celui
 * que demande le calcul de l'objectif d'honoraires (arrondi au-dessus), comme sur l'écran
 * Objectifs.
 */
export function objectifsEffort(objectif: Objectif | null): ObjectifsEffort {
  if (objectif === null) return SANS_OBJECTIF
  const parametres: Parametres = {
    honorairesVises: objectif.honoraires_vises,
    honoraireMoyen: objectif.honoraire_moyen,
    taux: {
      contactsEstimations: objectif.taux_contacts_estimations,
      estimationsMandats: objectif.taux_estimations_mandats,
      mandatsVentes: objectif.taux_mandats_ventes,
    },
  }
  const chaine = parametresValides(parametres) ? calculerChaine(parametres) : null
  const calcul = chaine === null ? null : effortDuCalcul(chaine)
  return {
    appels: objectif.effort_appels,
    portes: objectif.effort_portes,
    contacts: objectif.effort_contacts ?? calcul?.contacts ?? null,
    estimations: objectif.effort_estimations ?? calcul?.estimations ?? null,
  }
}

/** L'objectif de l'année en cours parmi tous ceux du compte, ou `null`. */
export function objectifDeLAnnee(
  objectifs: readonly Objectif[],
  aujourdhui: string,
): Objectif | null {
  const annee = Number(aujourdhui.slice(0, 4))
  return objectifs.find((objectif) => objectif.annee === annee) ?? null
}

/** Un objectif est atteint quand le nombre l'égale ou le dépasse (un objectif à 0 l'est d'office). */
export function objectifAtteint(valeur: number, objectif: number | null): boolean {
  return objectif !== null && valeur >= objectif
}

/** La part de l'objectif faite, entre 0 et 1 ; `null` sans objectif. */
export function partObjectif(valeur: number, objectif: number | null): number | null {
  if (objectif === null) return null
  if (objectif <= 0) return 1
  return Math.min(1, Math.max(0, valeur / objectif))
}

/** « 12 sur 40 », « 3 » sans objectif. */
export function valeurSurObjectif(valeur: number, objectif: number | null): string {
  return objectif === null ? String(valeur) : `${valeur} sur ${objectif}`
}

/** Le nom d'un compteur : au singulier pour 0 ou 1 quand aucun objectif ne le suit. */
export function motIndicateur(
  indicateur: { singulier: string; pluriel: string },
  valeur: number,
  objectif: number | null,
): string {
  return objectif === null && valeur <= 1 ? indicateur.singulier : indicateur.pluriel
}

/**
 * Ce qu'il reste à faire, en mots : « encore 28 », « objectif atteint », « 5 de plus que
 * l'objectif » ; `null` sans objectif.
 */
export function phraseReste(valeur: number, objectif: number | null): string | null {
  if (objectif === null) return null
  if (valeur < objectif) return `encore ${objectif - valeur}`
  if (valeur === objectif) return 'objectif atteint'
  return `objectif dépassé de ${valeur - objectif}`
}

// ---------------------------------------------------------------------------
// Semaines et historique
// ---------------------------------------------------------------------------

/** La semaine en cours : la dernière de l'historique (la base les renvoie dans l'ordre). */
export function semaineCourante(semaines: readonly SemaineEffort[]): SemaineEffort | null {
  return semaines.at(-1) ?? null
}

/** Les semaines passées de l'historique (la semaine en cours, pas finie, est écartée). */
export function semainesPassees(semaines: readonly SemaineEffort[]): SemaineEffort[] {
  return semaines.slice(0, -1)
}

/**
 * La régularité sur les semaines passées : combien ont atteint leur objectif, et la moyenne
 * par semaine (à une décimale). Chaque semaine a le sien (étape J.10) ; `total` compte celles
 * qui en ont un. `atteintes` est `null` si aucune n'en a.
 */
export function regularite(
  semaines: readonly SemaineEffort[],
  cle: CleIndicateur,
  objectifs: readonly (number | null)[],
): { atteintes: number | null; total: number; moyenne: number } {
  const passees = semainesPassees(semaines)
  const somme = passees.reduce((total, semaine) => total + semaine[cle], 0)
  const comparees = passees
    .map((semaine, rang) => ({ semaine, objectif: objectifs[rang] ?? null }))
    .filter(({ objectif }) => objectif !== null)
  return {
    atteintes:
      comparees.length === 0
        ? null
        : comparees.filter(({ semaine, objectif }) => objectifAtteint(semaine[cle], objectif))
            .length,
    total: comparees.length === 0 ? passees.length : comparees.length,
    moyenne: passees.length === 0 ? 0 : Math.round((somme / passees.length) * 10) / 10,
  }
}

/** Un nombre « rond » au-dessus de la valeur, pour le haut d'un axe : 1, 2, 5, 10, 20, 50… */
export function hautDeLAxe(valeur: number): number {
  if (valeur <= 1) return 1
  const puissance = 10 ** Math.floor(Math.log10(valeur))
  for (const pas of [1, 2, 5, 10]) {
    if (pas * puissance >= valeur) return pas * puissance
  }
  return 10 * puissance
}

/** Le haut de l'axe d'un historique : le plus grand nombre de la série ou des objectifs. */
export function hautHistorique(
  semaines: readonly SemaineEffort[],
  cle: CleIndicateur,
  objectifs: readonly (number | null)[],
): number {
  const plusGrand = Math.max(
    0,
    ...objectifs.map((o) => o ?? 0),
    ...semaines.map((semaine) => semaine[cle]),
  )
  return hautDeLAxe(plusGrand)
}

/** Le dimanche qui clôt la semaine commencée le lundi donné. */
export function finDeLaSemaine(lundi: string): string {
  return ajouterJours(lundi, 6)
}

// ---------------------------------------------------------------------------
// Période du tableau de bord (étape H.15)
// ---------------------------------------------------------------------------

/** Les semaines entières d'une période : leur nombre et leurs bornes (du lundi au dimanche). */
export type SemainesPeriode = { nombre: number; debut: string; fin: string }

/**
 * Les semaines d'effort d'une période du tableau de bord : la semaine en cours, les douze
 * dernières (celle-ci comprise), ou toutes celles de l'année, depuis la semaine qui contient
 * le 1er janvier. L'effort se compte par semaine entière, comme `effort_hebdomadaire`.
 */
export function semainesDeLaPeriode(cle: ClePeriodeTableau, aujourdhui: string): SemainesPeriode {
  const lundi = ajouterJours(aujourdhui, 1 - jourDeSemaine(aujourdhui))
  const fin = finDeSemaine(aujourdhui)
  let nombre = 1
  if (cle === '12s') nombre = SEMAINES_HISTORIQUE
  if (cle === 'annee') {
    const premier = `${aujourdhui.slice(0, 4)}-01-01`
    const lundiPremier = ajouterJours(premier, 1 - jourDeSemaine(premier))
    nombre = ecartJours(lundiPremier, lundi) / 7 + 1
  }
  return { nombre, debut: ajouterJours(lundi, -7 * (nombre - 1)), fin }
}

/** Les quatre indicateurs additionnés sur les `nombre` dernières semaines de l'historique. */
export function sommeEffort(
  semaines: readonly SemaineEffort[],
  nombre: number,
): Record<CleIndicateur, number> {
  const retenues = semaines.slice(-nombre)
  const somme = (cle: CleIndicateur) => retenues.reduce((total, s) => total + s[cle], 0)
  return {
    appels: somme('appels'),
    portes: somme('portes'),
    contacts: somme('contacts'),
    estimations: somme('estimations'),
  }
}

// ---------------------------------------------------------------------------
// Temps passé
// ---------------------------------------------------------------------------

/** Une ligne de la répartition du temps. */
export type PartTemps = {
  cle: CleTemps
  libelle: string
  detail: string
  minutes: number
  part: number
}

/**
 * La répartition du temps sur les semaines données, par type d'activité, dans l'ordre fixe
 * de `TYPES_TEMPS` (un type garde sa place d'une période à l'autre). `part` entre 0 et 1.
 */
export function repartitionTemps(semaines: readonly SemaineEffort[]): {
  parts: PartTemps[]
  total: number
  sansDuree: number
} {
  const total = semaines.reduce(
    (somme, semaine) => somme + TYPES_TEMPS.reduce((s, type) => s + semaine.temps[type.cle], 0),
    0,
  )
  const parts = TYPES_TEMPS.map((type) => {
    const minutes = semaines.reduce((somme, semaine) => somme + semaine.temps[type.cle], 0)
    return { ...type, minutes, part: total === 0 ? 0 : minutes / total }
  })
  const sansDuree = semaines.reduce((somme, semaine) => somme + semaine.sansDuree, 0)
  return { parts, total, sansDuree }
}

/** Une durée longue, arrondie à l'heure au-delà de dix heures : « 45 min », « 3 h 30 », « 42 h ». */
export function dureeArrondie(minutes: number): string {
  if (minutes >= 600) return `${Math.round(minutes / 60)} h`
  return formaterDuree(minutes)
}

/** Une part en pour cent, entière : « 34 % ». Moins de 1 % non nul : « moins de 1 % ». */
export function pourcent(part: number): string {
  if (part > 0 && part < 0.005) return 'moins de 1 %'
  return `${Math.round(part * 100)} %`
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

/** Les semaines d'effort, de la plus ancienne à la semaine en cours, semaines vides comprises. */
export async function lireEffort(
  client: SupabaseClient,
  semaines: number = SEMAINES_HISTORIQUE,
): Promise<Resultat<SemaineEffort[]>> {
  const resultat = await appeler(client, 'effort_hebdomadaire', { p_semaines: semaines })
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: resultat.donnees.map((ligne) => ({
      semaine: ligne.semaine,
      appels: ligne.appels,
      portes: ligne.portes,
      contacts: ligne.contacts,
      estimations: ligne.estimations,
      temps: {
        prospection: ligne.minutes_prospection,
        rendezVous: ligne.minutes_rendez_vous,
        visites: ligne.minutes_visites,
        suivi: ligne.minutes_suivi,
        administratif: ligne.minutes_administratif,
      },
      sansDuree: ligne.sans_duree,
    })),
  }
}
