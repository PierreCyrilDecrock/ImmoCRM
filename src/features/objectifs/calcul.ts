import { ajouterMois } from '../../lib/dates'
import { accorder, formaterDecimal, formaterPrix } from '../../lib/nombres'

/**
 * Le calcul des objectifs (étape 3.1) : de l'objectif annuel d'honoraires, on remonte le
 * pipeline. Tant d'euros demandent tant de ventes, donc tant de mandats, donc tant
 * d'estimations, donc tant de nouveaux contacts. Fonctions pures, sans accès à la base.
 */

/** Les trois taux de transformation, en pour cent (10 = 10 %). */
export type Taux = {
  /** Part des nouveaux contacts qui mènent à une estimation. */
  contactsEstimations: number
  /** Part des estimations qui mènent à un mandat. */
  estimationsMandats: number
  /** Part des mandats qui mènent à une vente. */
  mandatsVentes: number
}

export type CleTaux = keyof Taux

/** Les taux, de l'amont à l'aval du pipeline, avec leur nom. */
export const TAUX: readonly { cle: CleTaux; libelle: string }[] = [
  { cle: 'contactsEstimations', libelle: 'Contacts → estimations' },
  { cle: 'estimationsMandats', libelle: 'Estimations → mandats' },
  { cle: 'mandatsVentes', libelle: 'Mandats → ventes' },
]

/** Ce qu'il faut pour lancer le calcul. */
export type Parametres = {
  /** Honoraires visés sur l'année, en euros. */
  honorairesVises: number
  /** Honoraire moyen par vente, en euros. */
  honoraireMoyen: number
  taux: Taux
}

/** Un volume nécessaire : sur l'année, par mois et par semaine. */
export type Volume = { an: number; mois: number; semaine: number }

/** Les quatre volumes nécessaires, de l'aval (ventes) à l'amont (nouveaux contacts). */
export type Chaine = {
  ventes: Volume
  mandats: Volume
  estimations: Volume
  contacts: Volume
}

export type CleVolume = keyof Chaine

/** Les volumes, dans l'ordre du calcul, avec leur nom au singulier et au pluriel. */
export const VOLUMES: readonly { cle: CleVolume; singulier: string; pluriel: string }[] = [
  { cle: 'ventes', singulier: 'vente', pluriel: 'ventes' },
  { cle: 'mandats', singulier: 'mandat', pluriel: 'mandats' },
  { cle: 'estimations', singulier: 'estimation', pluriel: 'estimations' },
  { cle: 'contacts', singulier: 'nouveau contact', pluriel: 'nouveaux contacts' },
]

/** Mois et semaines d'une année, pour passer du volume annuel au mensuel et à l'hebdomadaire. */
export const MOIS_PAR_AN = 12
export const SEMAINES_PAR_AN = 52

/**
 * Arrondit au nombre entier supérieur : une demi-vente n'existe pas. La marge écarte les
 * restes des calculs à virgule (20 ÷ 0,4 donne parfois 50,000000001).
 */
function entierSuperieur(valeur: number): number {
  return Math.ceil(valeur - 1e-9)
}

function volume(an: number): Volume {
  return { an, mois: an / MOIS_PAR_AN, semaine: an / SEMAINES_PAR_AN }
}

/** Le volume d'amont nécessaire pour obtenir `aval` avec un taux donné (en pour cent). */
function remonter(aval: number, taux: number): number {
  return entierSuperieur((aval * 100) / taux)
}

/** Vrai si les paramètres permettent le calcul : montants et taux positifs, taux ≤ 100 %. */
export function parametresValides(parametres: Parametres): boolean {
  const { honorairesVises, honoraireMoyen, taux } = parametres
  const positif = (n: number) => Number.isFinite(n) && n > 0
  return (
    positif(honorairesVises) &&
    positif(honoraireMoyen) &&
    TAUX.every(({ cle }) => positif(taux[cle]) && taux[cle] <= 100)
  )
}

/**
 * Remonte le pipeline. Chaque volume annuel est arrondi au nombre entier supérieur, et
 * l'étage d'au-dessus part de ce nombre arrondi : c'est le calcul que l'on refait à la main.
 * Par mois : volume annuel ÷ 12 ; par semaine : ÷ 52. `null` si les paramètres ne
 * permettent pas le calcul.
 */
export function calculerChaine(parametres: Parametres): Chaine | null {
  if (!parametresValides(parametres)) return null
  const { honorairesVises, honoraireMoyen, taux } = parametres
  const ventes = entierSuperieur(honorairesVises / honoraireMoyen)
  const mandats = remonter(ventes, taux.mandatsVentes)
  const estimations = remonter(mandats, taux.estimationsMandats)
  const contacts = remonter(estimations, taux.contactsEstimations)
  return {
    ventes: volume(ventes),
    mandats: volume(mandats),
    estimations: volume(estimations),
    contacts: volume(contacts),
  }
}

/** Un volume mensuel ou hebdomadaire, à une décimale au plus : « 9,6 », « 10 », « 0,2 ». */
export function formaterVolume(valeur: number): string {
  return formaterDecimal(Math.round(valeur * 10) / 10)
}

/** Un taux en pour cent : « 10 % », « 12,5 % ». */
export function formaterTaux(taux: number): string {
  return `${formaterDecimal(Math.round(taux * 10) / 10)} %`
}

/**
 * Le calcul écrit pas à pas, pour pouvoir le refaire à la main :
 * « 60 000 € ÷ 6 000 € par vente = 10 ventes », « 10 ventes ÷ 50 % = 20 mandats »…
 */
export function etapesCalcul(parametres: Parametres, chaine: Chaine): string[] {
  const { honorairesVises, honoraireMoyen, taux } = parametres
  const n = (cle: CleVolume) => {
    const nom = VOLUMES.find((v) => v.cle === cle)
    return nom === undefined
      ? String(chaine[cle].an)
      : accorder(chaine[cle].an, nom.singulier, nom.pluriel)
  }
  return [
    `${formaterPrix(honorairesVises)} ÷ ${formaterPrix(honoraireMoyen)} par vente = ${n('ventes')}`,
    `${n('ventes')} ÷ ${formaterTaux(taux.mandatsVentes)} = ${n('mandats')}`,
    `${n('mandats')} ÷ ${formaterTaux(taux.estimationsMandats)} = ${n('estimations')}`,
    `${n('estimations')} ÷ ${formaterTaux(taux.contactsEstimations)} = ${n('contacts')}`,
  ]
}

/**
 * L'effort hebdomadaire que demande le calcul, en nombres entiers (arrondis au-dessus) :
 * l'objectif proposé quand le champ est laissé vide.
 */
export function effortDuCalcul(chaine: Chaine): { contacts: number; estimations: number } {
  return {
    contacts: entierSuperieur(chaine.contacts.semaine),
    estimations: entierSuperieur(chaine.estimations.semaine),
  }
}

// ---------------------------------------------------------------------------
// Taux réels
// ---------------------------------------------------------------------------

/** Ce que le CRM a vu passer sur la période (fonction `objectifs_donnees_reelles`). */
export type DonneesReelles = {
  /** Création de la première fiche contact (`AAAA-MM-JJ`) ; `null` : aucune fiche. */
  premiereDonnee: string | null
  /** Période comptée, bornes comprises. */
  debut: string
  fin: string
  contacts: number
  estimations: number
  mandats: number
  ventes: number
}

/** Durée minimale de données avant de proposer les taux réels. */
export const MOIS_MINIMUM = 3

/** Le jour à partir duquel les taux réels peuvent être proposés ; `null` sans aucune donnée. */
export function jourDesTauxReels(premiereDonnee: string | null): string | null {
  return premiereDonnee === null ? null : ajouterMois(premiereDonnee, MOIS_MINIMUM)
}

/** Vrai quand le CRM contient au moins trois mois de données. */
export function tauxReelsDisponibles(premiereDonnee: string | null, aujourdhui: string): boolean {
  const jour = jourDesTauxReels(premiereDonnee)
  return jour !== null && jour <= aujourdhui
}

/**
 * Un taux réel en pour cent, à une décimale. `null` quand il ne se calcule pas (rien en
 * amont) ou qu'il vaut zéro (rien en aval : il rendrait le calcul impossible). Plafonné à
 * 100 % : sur une période, l'aval peut dépasser l'amont (une estimation pour un contact créé
 * avant la période).
 */
export function tauxReel(amont: number, aval: number): number | null {
  if (amont <= 0 || aval <= 0) return null
  return Math.min(100, Math.round((aval / amont) * 1000) / 10)
}

/** Les trois taux réels de la période ; chacun peut manquer. */
export function tauxReels(donnees: DonneesReelles): Record<CleTaux, number | null> {
  return {
    contactsEstimations: tauxReel(donnees.contacts, donnees.estimations),
    estimationsMandats: tauxReel(donnees.estimations, donnees.mandats),
    mandatsVentes: tauxReel(donnees.mandats, donnees.ventes),
  }
}

/**
 * L'écart entre le taux réel et le taux saisi, en points : « +2,5 points », « −1 point »,
 * « identique ».
 */
export function phraseEcart(saisi: number, reel: number): string {
  const ecart = Math.round((reel - saisi) * 10) / 10
  if (ecart === 0) return 'identique'
  const valeur = formaterDecimal(Math.abs(ecart))
  const mot = Math.abs(ecart) >= 2 ? 'points' : 'point'
  return `${ecart > 0 ? '+' : '−'}${valeur} ${mot}`
}
