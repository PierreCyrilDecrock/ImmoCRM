import type { GenreEtiquette } from '../../components/Etiquette'
import {
  ajouterJours,
  ajouterMois,
  ecartJours,
  estDateValide,
  formaterDate,
  formaterDateCourte,
  jourDeSemaine,
} from '../../lib/dates'
import {
  estCorrection,
  MOTIFS_PRIX,
  propositionDepuis,
  texteMotifPrix,
  type MotifPrix,
} from '../../lib/propositions'
import type { Ligne } from '../../lib/donnees'
import { formaterDecimal, formaterPrix, lireNombre } from '../../lib/nombres'
import { communeBien, type Bien } from '../biens/biens'
import { lireMontant } from '../projets/pipeline-vendeur'

/**
 * Mandats : types, libellés et règles de calcul (dates, délai de rétractation, honoraires,
 * saisie). Fonctions pures, testées ; la base vérifie les mêmes contraintes (migration 0020).
 * Voir docs/donnees.md, « Mandats ». Le CRM suit le mandat sans le rédiger : la rédaction, la
 * signature et le registre officiel restent hors de l'outil.
 */

export type Mandat = Ligne<'mandats'>
export type Avenant = Ligne<'mandats_avenants'>

export type TypeMandat = 'simple' | 'exclusif' | 'semi_exclusif'
export type EtatMandat = 'actif' | 'expire' | 'resilie' | 'vendu'
export type EtatTermine = Exclude<EtatMandat, 'actif'>
export type ChargeHonoraires = 'vendeur' | 'acquereur'
export type NatureAvenant = 'prix' | 'prolongation' | 'autre'

type Option<V extends string> = { valeur: V; libelle: string }

export const TYPES_MANDAT: readonly Option<TypeMandat>[] = [
  { valeur: 'simple', libelle: 'Simple' },
  { valeur: 'exclusif', libelle: 'Exclusif' },
  { valeur: 'semi_exclusif', libelle: 'Semi-exclusif' },
]

export const ETATS_MANDAT: readonly (Option<EtatMandat> & { genre: GenreEtiquette })[] = [
  { valeur: 'actif', libelle: 'Actif', genre: 'succes' },
  { valeur: 'expire', libelle: 'Expiré', genre: 'neutre' },
  { valeur: 'resilie', libelle: 'Résilié', genre: 'neutre' },
  { valeur: 'vendu', libelle: 'Vendu', genre: 'fort' },
]

/** Les fins possibles d'un mandat, proposées par « Clôturer le mandat ». */
export const FINS_MANDAT: readonly (Option<EtatTermine> & { aide: string })[] = [
  { valeur: 'vendu', libelle: 'Vendu', aide: 'Le bien passe « Vendu ».' },
  { valeur: 'expire', libelle: 'Expiré', aide: 'Arrivé à son terme : le bien repasse en veille.' },
  { valeur: 'resilie', libelle: 'Résilié', aide: 'Fin anticipée : le bien repasse en veille.' },
]

export const CHARGES_HONORAIRES: readonly Option<ChargeHonoraires>[] = [
  { valeur: 'vendeur', libelle: 'Vendeur' },
  { valeur: 'acquereur', libelle: 'Acquéreur' },
]

export const NATURES_AVENANT: readonly Option<NatureAvenant>[] = [
  { valeur: 'prix', libelle: 'Prix' },
  { valeur: 'prolongation', libelle: 'Prolongation' },
  { valeur: 'autre', libelle: 'Autre' },
]

/** Durée proposée d'office pour un nouveau mandat, en mois (modifiable). */
export const DUREE_MANDAT_PAR_DEFAUT = 3

/** Durées proposées d'un toucher, en mois. */
export const DUREES_COURANTES = [3, 6, 12] as const

/** Délai de rétractation d'un mandat signé hors établissement, en jours. */
export const JOURS_RETRACTATION = 14

export const LONGUEURS_MAX_MANDAT = { numero: 50, notes: 2000, details: 1000 } as const

function libelleDe<V extends string>(options: readonly Option<V>[], valeur: string | null) {
  return options.find((option) => option.valeur === valeur)?.libelle ?? valeur ?? ''
}

export const libelleTypeMandat = (type: string | null) => libelleDe(TYPES_MANDAT, type)
export const libelleChargeHonoraires = (charge: string) => libelleDe(CHARGES_HONORAIRES, charge)
export const libelleNatureAvenant = (nature: string) => libelleDe(NATURES_AVENANT, nature)

/** « Exclusif n° 2026-014 », ou « Exclusif, numéro à noter ». */
export function titreMandat(mandat: Pick<Mandat, 'type' | 'numero'>): string {
  const type = libelleTypeMandat(mandat.type) ?? 'Mandat'
  return mandat.numero.trim() === '' ? `${type}, numéro à noter` : `${type} n° ${mandat.numero}`
}

// ---------------------------------------------------------------------------
// En-tête de la fiche (revue de design n° 3, proposition 1 ; règle 13)
// ---------------------------------------------------------------------------

/**
 * Le titre de la fiche d'un mandat : le bien, par son adresse (la voie seule, sinon la
 * commune). Un titre se lit en mots ; le numéro au registre vient dessous.
 */
export function titreFicheMandat(
  bien: Pick<Bien, 'adresse' | 'code_postal' | 'ville'> | null,
): string {
  if (bien === null) return 'Bien introuvable'
  const adresse = bien.adresse.trim()
  if (adresse !== '') return adresse
  const commune = communeBien(bien)
  return commune === '' ? 'Adresse à compléter' : commune
}

/** « Mandat exclusif », « Mandat semi-exclusif », « Mandat simple ». */
export function natureMandat(type: string | null): string {
  const libelle = libelleTypeMandat(type)
  return libelle === '' ? 'Mandat' : `Mandat ${libelle.toLowerCase()}`
}

/**
 * La ligne au-dessus du titre, à côté de la pastille d'état : « Mandat exclusif · fin le
 * 27 janv. » pour un mandat en cours ; « Mandat exclusif · clos le 3 déc. » pour un mandat
 * terminé (la pastille dit comment).
 */
export function surtitreMandat(
  mandat: Pick<Mandat, 'type' | 'etat' | 'etat_le' | 'date_fin' | 'archived_at'>,
  aujourdhui: string,
): string {
  const nature = natureMandat(mandat.type)
  if (mandat.etat !== 'actif') {
    return mandat.etat_le === null
      ? nature
      : `${nature} · clos le ${formaterDateCourte(mandat.etat_le, aujourdhui)}`
  }
  if (mandat.date_fin === null) return `${nature} · fin à noter`
  const fin = formaterDateCourte(mandat.date_fin, aujourdhui)
  return mandat.date_fin < aujourdhui ? `${nature} · fini le ${fin}` : `${nature} · fin le ${fin}`
}

/**
 * La ligne grise sous le titre : « N° SIMUL-011 · Noa Brouillon · 315 000 € ». Sans numéro :
 * « Numéro à noter ». Le vendeur est omis s'il n'est pas connu.
 */
export function sousTitreMandat(
  mandat: Pick<Mandat, 'numero' | 'prix_vente'>,
  vendeur: string | null,
  formaterPrix: (montant: number) => string,
): string {
  const numero = mandat.numero.trim()
  return [
    numero === '' ? 'Numéro à noter' : `N° ${numero}`,
    vendeur === null || vendeur.trim() === '' ? null : vendeur.trim(),
    formaterPrix(mandat.prix_vente),
  ]
    .filter((morceau): morceau is string => morceau !== null)
    .join(' · ')
}

// ---------------------------------------------------------------------------
// En-tête de la fiche, nouvelle interface (maquette b07, étape H.11)
// ---------------------------------------------------------------------------

/** Espace insécable : « n° » et le numéro ne se séparent pas en fin de ligne. */
const INSECABLE = '\u00a0'

/**
 * Le titre de la fiche d'un mandat (maquette b07) : « Mandat exclusif n° 2026-047 » ;
 * « Mandat exclusif, numéro à noter » sans numéro. L'adresse et le vendeur sont dessous
 * (`ligneMandat`).
 */
export function titreMandatFiche(mandat: Pick<Mandat, 'type' | 'numero'>): string {
  const nature = natureMandat(mandat.type)
  const numero = mandat.numero.trim()
  return numero === '' ? `${nature}, numéro à noter` : `${nature} n°${INSECABLE}${numero}`
}

/**
 * Les dates de la ligne sous le titre : « signé le 14 déc. 2026 · fin le 14 mars 2027 » ;
 * « fini le … » quand la date de fin est passée, « clos le … » pour un mandat terminé, « fin
 * à noter » sans date de fin.
 */
export function datesMandat(
  mandat: Pick<Mandat, 'date_signature' | 'date_fin' | 'etat' | 'etat_le'>,
  aujourdhui: string,
): string {
  const signe = `signé le ${formaterDateCourte(mandat.date_signature, aujourdhui)}`
  if (mandat.etat !== 'actif') {
    return mandat.etat_le === null
      ? signe
      : `${signe} · clos le ${formaterDateCourte(mandat.etat_le, aujourdhui)}`
  }
  if (mandat.date_fin === null) return `${signe} · fin à noter`
  const fin = formaterDateCourte(mandat.date_fin, aujourdhui)
  return `${signe} · ${mandat.date_fin < aujourdhui ? 'fini le' : 'fin le'} ${fin}`
}

/** La fin a été repoussée au-delà de la durée signée (prolongation). */
export function finRepoussee(
  mandat: Partial<Pick<Mandat, 'duree_mois' | 'date_signature' | 'date_debut' | 'date_fin'>>,
): boolean {
  const debut = mandat.date_debut ?? mandat.date_signature
  if (debut === undefined || mandat.duree_mois == null || mandat.date_fin == null) return false
  return mandat.date_fin > dateFinMandat(debut, mandat.duree_mois)
}

/**
 * La durée du contrat, en bref : « 3 mois, reconductible », « 6 mois », « 3 mois au départ »
 * pour un mandat prolongé ; « Non renseignée » sans durée.
 */
export function dureeMandat(
  mandat: Pick<Mandat, 'duree_mois' | 'reconduction'> &
    Partial<Pick<Mandat, 'date_signature' | 'date_debut' | 'date_fin'>>,
): string {
  if (mandat.duree_mois === null) {
    return mandat.reconduction ? 'Non renseignée, reconductible' : 'Non renseignée'
  }
  const depart = finRepoussee(mandat) ? ' au départ' : ''
  return `${mandat.duree_mois} mois${depart}${mandat.reconduction ? ', reconductible' : ''}`
}

/** Une tuile chiffrée de la fiche : un libellé court, jamais coupé, et sa valeur. */
export type TuileMandat = { nom: string; valeur: string; ton: 'normal' | 'alerte' | 'danger' }

/**
 * La tuile du temps restant : « Restent 47 j » (ambre à 30 jours ou moins), « Restent 0 j »
 * le dernier jour, « Échu depuis 3 j » (rouge) ; « Fin — » sans date ; pour un mandat
 * terminé, « Fin — ».
 */
export function tuileJoursRestants(
  mandat: Pick<Mandat, 'etat' | 'archived_at' | 'date_fin'>,
  aujourdhui: string,
): TuileMandat {
  const enCours = mandat.etat === 'actif' && mandat.archived_at === null
  const jours = joursRestants(mandat.date_fin, aujourdhui)
  if (!enCours || jours === null) return { nom: 'Fin', valeur: '—', ton: 'normal' }
  if (jours < 0) return { nom: 'Échu depuis', valeur: `${-jours} j`, ton: 'danger' }
  return { nom: 'Restent', valeur: `${jours} j`, ton: jours <= 30 ? 'alerte' : 'normal' }
}

// ---------------------------------------------------------------------------
// Le mandat vu depuis le bien et dans la liste (revue de design n° 3, propositions 5 et 8)
// ---------------------------------------------------------------------------

/** Un repère court, jamais coupé : son texte, ce qui est lu en entier, et sa couleur. */
export type RepereMandat = { texte: string; annonce: string; ton: 'neutre' | 'alerte' | 'danger' }

/** Le mandat est signalé en ambre quand il lui reste ce nombre de jours ou moins. */
export const JOURS_FIN_PROCHE = 30

/**
 * Les jours restants, en pastille : « Restent 47 j » (gris), « Restent 12 j » (ambre à
 * 30 jours ou moins), « Reste 1 j », « Dernier jour », « Échu depuis 3 j » (rouge) ;
 * « Fin à noter » sans date. Le texte lu est la phrase entière (« Finit dans 47 jours »).
 */
export function pastilleJoursRestants(
  mandat: Pick<Mandat, 'date_fin'>,
  aujourdhui: string,
): RepereMandat {
  const annonce = phraseJoursRestants(mandat.date_fin, aujourdhui)
  const jours = joursRestants(mandat.date_fin, aujourdhui)
  if (jours === null) return { texte: 'Fin à noter', annonce, ton: 'neutre' }
  if (jours < 0) return { texte: `Échu depuis ${-jours} j`, annonce, ton: 'danger' }
  const ton = jours <= JOURS_FIN_PROCHE ? 'alerte' : 'neutre'
  if (jours === 0) return { texte: 'Dernier jour', annonce, ton }
  return { texte: jours === 1 ? 'Reste 1 j' : `Restent ${jours} j`, annonce, ton }
}

/**
 * La ligne de la carte « Mandat » d'un bien : « N° SIMUL-011 · fin le 27 janv. » ;
 * « Numéro à noter · fin à noter » quand l'un ou l'autre manque.
 */
export function ligneNumeroEtFin(
  mandat: Pick<Mandat, 'numero' | 'date_fin'>,
  aujourdhui: string,
): string {
  const numero = mandat.numero.trim()
  const fin =
    mandat.date_fin === null
      ? 'fin à noter'
      : `${mandat.date_fin < aujourdhui ? 'fini le' : 'fin le'} ${formaterDateCourte(mandat.date_fin, aujourdhui)}`
  return `${numero === '' ? 'Numéro à noter' : `N° ${numero}`} · ${fin}`
}

export function estTypeMandat(valeur: string | null): valeur is TypeMandat {
  return TYPES_MANDAT.some((option) => option.valeur === valeur)
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

/** Fin d'un mandat : son début plus sa durée, au même quantième (art. 641 du CPC). */
export function dateFinMandat(debut: string, mois: number): string {
  return ajouterMois(debut, mois)
}

/** Le dimanche de Pâques d'une année (calendrier grégorien, algorithme de Meeus). */
export function dimancheDePaques(annee: number): string {
  const a = annee % 19
  const b = Math.floor(annee / 100)
  const c = annee % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mois = Math.floor((h + l - 7 * m + 114) / 31)
  const jour = ((h + l - 7 * m + 114) % 31) + 1
  return `${annee}-${String(mois).padStart(2, '0')}-${String(jour).padStart(2, '0')}`
}

/** Les onze jours fériés de France métropolitaine d'une année. */
export function joursFeries(annee: number): string[] {
  const paques = dimancheDePaques(annee)
  const fixe = (mois: number, jour: number) =>
    `${annee}-${String(mois).padStart(2, '0')}-${String(jour).padStart(2, '0')}`
  return [
    fixe(1, 1),
    ajouterJours(paques, 1), // lundi de Pâques
    fixe(5, 1),
    fixe(5, 8),
    ajouterJours(paques, 39), // Ascension
    ajouterJours(paques, 50), // lundi de Pentecôte
    fixe(7, 14),
    fixe(8, 15),
    fixe(11, 1),
    fixe(11, 11),
    fixe(12, 25),
  ].sort()
}

/** Un samedi, un dimanche ou un jour férié : un délai n'expire pas ce jour-là. */
export function estJourNonOuvre(date: string): boolean {
  if (jourDeSemaine(date) >= 6) return true
  return joursFeries(Number(date.slice(0, 4))).includes(date)
}

/**
 * Dernier jour du délai de rétractation d'un mandat signé hors établissement : 14 jours à
 * compter du lendemain de la signature ; un délai qui expirerait un samedi, un dimanche ou
 * un jour férié est prorogé jusqu'au premier jour ouvrable suivant (Code de la consommation).
 * Le vendeur peut se rétracter jusqu'à la fin de ce jour inclus.
 */
export function finRetractation(signature: string): string {
  let fin = ajouterJours(signature, JOURS_RETRACTATION)
  while (estJourNonOuvre(fin)) fin = ajouterJours(fin, 1)
  return fin
}

type PourRetractation = Pick<
  Mandat,
  'hors_etablissement' | 'demande_expresse' | 'date_signature' | 'etat' | 'archived_at'
>

/** Le délai de rétractation court encore : `aujourdhui` est au plus son dernier jour. */
export function retractationEnCours(mandat: PourRetractation, aujourdhui: string): boolean {
  return mandat.hors_etablissement && aujourdhui <= finRetractation(mandat.date_signature)
}

/**
 * La diffusion du bien est bloquée : mandat actif signé hors établissement, délai de
 * rétractation en cours, et pas de demande expresse du vendeur.
 */
export function diffusionBloquee(mandat: PourRetractation, aujourdhui: string): boolean {
  return (
    mandat.etat === 'actif' &&
    mandat.archived_at === null &&
    !mandat.demande_expresse &&
    retractationEnCours(mandat, aujourdhui)
  )
}

/** Jours restants avant la fin du mandat (négatif : la date est passée) ; `null` sans date. */
export function joursRestants(dateFin: string | null, aujourdhui: string): number | null {
  return dateFin === null ? null : ecartJours(aujourdhui, dateFin)
}

/** « Finit dans 12 jours », « Finit demain », « Finit aujourd'hui », « Échu depuis 3 jours ». */
export function phraseJoursRestants(dateFin: string | null, aujourdhui: string): string {
  const jours = joursRestants(dateFin, aujourdhui)
  if (jours === null) return 'Date de fin non renseignée'
  if (jours === 0) return 'Finit aujourd’hui'
  if (jours === 1) return 'Finit demain'
  if (jours > 1) return `Finit dans ${jours} jours`
  if (jours === -1) return 'Échu depuis hier'
  return `Échu depuis ${-jours} jours`
}

/**
 * L'état à afficher : celui de la base, sauf un mandat actif dont la date de fin est passée,
 * signalé « échu » (à clôturer, ou à prolonger par un avenant).
 */
export function etatAffiche(
  mandat: Pick<Mandat, 'etat' | 'date_fin'>,
  aujourdhui: string,
): { libelle: string; genre: GenreEtiquette } {
  if (mandat.etat === 'actif' && mandat.date_fin !== null && mandat.date_fin < aujourdhui) {
    return { libelle: 'Échu', genre: 'alerte' }
  }
  const etat = ETATS_MANDAT.find((option) => option.valeur === mandat.etat)
  return { libelle: etat?.libelle ?? mandat.etat, genre: etat?.genre ?? 'neutre' }
}

/** La fin d'un mandat terminé, en une ligne : « Vendu le 1 octobre 2026 ». */
export function phraseFinMandat(
  mandat: Pick<Mandat, 'etat' | 'etat_le' | 'date_fin'>,
  aujourdhui: string,
): string {
  const etat = etatAffiche(mandat, aujourdhui).libelle
  return mandat.etat_le === null ? etat : `${etat} le ${formaterDate(mandat.etat_le)}`
}

/**
 * Ce qui manque au mandat pour que des visites puissent être planifiées (loi Hoguet : un
 * mandat actif avec numéro, type et dates). Le type est toujours connu. La base applique la
 * même règle (déclencheur `taches_verifier_mandat`).
 */
export function manquesPourVisites(
  mandat: Pick<Mandat, 'etat' | 'numero' | 'date_debut' | 'date_fin' | 'archived_at'>,
): string[] {
  if (mandat.etat !== 'actif' || mandat.archived_at !== null) return ['un mandat actif']
  const manques: string[] = []
  if (mandat.numero.trim() === '') manques.push('le numéro au registre')
  if (mandat.date_debut === null || mandat.date_fin === null) manques.push('les dates du mandat')
  return manques
}

// ---------------------------------------------------------------------------
// Honoraires
// ---------------------------------------------------------------------------

/** Le pourcentage, arrondi au centième, que représente un montant d'honoraires. */
export function pourcentageHonoraires(prix: number, montant: number): number | null {
  if (prix <= 0) return null
  return Math.round((montant / prix) * 10000) / 100
}

/** Le montant, arrondi à l'euro, d'honoraires exprimés en pourcentage du prix. */
export function montantHonoraires(prix: number, pourcentage: number): number {
  return Math.round((prix * pourcentage) / 100)
}

/** « 12 000 € (4,21 %) à la charge du vendeur », ou ce qui est connu. */
export function resumeHonoraires(
  mandat: Pick<Mandat, 'honoraires_montant' | 'honoraires_pourcentage' | 'honoraires_charge'>,
  formaterPrix: (euros: number) => string,
): string | null {
  const { honoraires_montant: montant, honoraires_pourcentage: pourcentage } = mandat
  if (montant === null && pourcentage === null) return null
  const morceaux = [
    montant === null ? null : formaterPrix(montant),
    pourcentage === null
      ? null
      : montant === null
        ? `${formaterDecimal(pourcentage)} %`
        : `(${formaterDecimal(pourcentage)} %)`,
  ].filter((morceau) => morceau !== null)
  return `${morceaux.join(' ')} à la charge ${
    mandat.honoraires_charge === 'acquereur' ? 'de l’acquéreur' : 'du vendeur'
  }`
}

// ---------------------------------------------------------------------------
// Saisie d'un mandat
// ---------------------------------------------------------------------------

export type BrouillonMandat = {
  type: TypeMandat | ''
  numero: string
  dateSignature: string
  dateDebut: string
  dureeMois: string
  dateFin: string
  reconduction: boolean
  prixVente: string
  honorairesMontant: string
  honorairesPourcentage: string
  honorairesCharge: ChargeHonoraires
  horsEtablissement: boolean
  demandeExpresse: boolean
  notes: string
  /**
   * La fin ne correspond pas au début et à la durée (mandat prolongé, ou fin saisie à part) :
   * elle ne les suit plus.
   */
  finLibre: boolean
}

export type ErreursMandat = Partial<Record<keyof BrouillonMandat, string>>

/** Les colonnes d'un mandat que la saisie remplit. */
export type ValeursMandat = {
  type: TypeMandat
  numero: string
  date_signature: string
  date_debut: string
  duree_mois: number | null
  date_fin: string
  reconduction: boolean
  prix_vente: number
  honoraires_montant: number | null
  honoraires_pourcentage: number | null
  honoraires_charge: ChargeHonoraires
  hors_etablissement: boolean
  demande_expresse: boolean
  notes: string
}

const texte = (nombre: number | null) => (nombre === null ? '' : String(nombre))
const texteDecimal = (nombre: number | null) =>
  nombre === null ? '' : String(nombre).replace('.', ',')

/**
 * Un nouveau mandat : signé aujourd'hui, commençant le jour même, pour
 * `DUREE_MANDAT_PAR_DEFAUT` mois, avec reconduction, au prix connu (prix du bien, à défaut
 * prix espéré ou haut de l'estimation), honoraires à la charge du vendeur.
 */
export function brouillonNouveauMandat(
  aujourdhui: string,
  connu: { type: string | null; signeLe: string | null; prix: number | null },
): BrouillonMandat {
  const signature = connu.signeLe ?? aujourdhui
  return {
    type: estTypeMandat(connu.type) ? connu.type : '',
    numero: '',
    dateSignature: signature,
    dateDebut: signature,
    dureeMois: String(DUREE_MANDAT_PAR_DEFAUT),
    dateFin: dateFinMandat(signature, DUREE_MANDAT_PAR_DEFAUT),
    reconduction: true,
    prixVente: texte(connu.prix),
    honorairesMontant: '',
    honorairesPourcentage: '',
    honorairesCharge: 'vendeur',
    horsEtablissement: false,
    demandeExpresse: false,
    notes: '',
    finLibre: false,
  }
}

/** Le formulaire « Modifier le mandat », prérempli. */
export function brouillonMandatDepuis(mandat: Mandat): BrouillonMandat {
  const brouillon: BrouillonMandat = {
    type: estTypeMandat(mandat.type) ? mandat.type : '',
    numero: mandat.numero,
    dateSignature: mandat.date_signature,
    dateDebut: mandat.date_debut ?? '',
    dureeMois: texte(mandat.duree_mois),
    dateFin: mandat.date_fin ?? '',
    reconduction: mandat.reconduction,
    prixVente: String(mandat.prix_vente),
    honorairesMontant: texte(mandat.honoraires_montant),
    honorairesPourcentage: texteDecimal(mandat.honoraires_pourcentage),
    honorairesCharge: mandat.honoraires_charge === 'acquereur' ? 'acquereur' : 'vendeur',
    horsEtablissement: mandat.hors_etablissement,
    demandeExpresse: mandat.demande_expresse,
    notes: mandat.notes,
    finLibre: false,
  }
  return { ...brouillon, finLibre: recalculerFin(brouillon).dateFin !== brouillon.dateFin }
}

/**
 * Le début ou la durée change : la fin suit (début + durée). Sans durée lisible, ou quand la
 * fin ne suit plus la durée (mandat prolongé), elle reste celle saisie.
 */
export function recalculerFin(brouillon: BrouillonMandat): BrouillonMandat {
  const duree = lireNombre(brouillon.dureeMois)
  if (
    brouillon.finLibre ||
    !estDateValide(brouillon.dateDebut) ||
    typeof duree !== 'number' ||
    duree < 1
  ) {
    return brouillon
  }
  return { ...brouillon, dateFin: dateFinMandat(brouillon.dateDebut, duree) }
}

/**
 * Vérifie la saisie d'un mandat et prépare l'enregistrement. Le type, la signature (passée),
 * le début (pas avant la signature), la fin (après le début) et le prix sont obligatoires ;
 * le numéro peut attendre, mais sans lui aucune visite ne se planifie. Les honoraires se
 * donnent en montant ou en pourcentage : l'autre est calculé ; si les deux sont saisis, le
 * montant fait foi.
 */
export function preparerMandat(
  brouillon: BrouillonMandat,
  aujourdhui: string,
): { ok: true; valeurs: ValeursMandat } | { ok: false; erreurs: ErreursMandat } {
  const erreurs: ErreursMandat = {}

  if (brouillon.type === '') erreurs.type = 'Simple, exclusif ou semi-exclusif ?'
  const numero = brouillon.numero.trim()
  if (numero.length > LONGUEURS_MAX_MANDAT.numero)
    erreurs.numero = `${LONGUEURS_MAX_MANDAT.numero} caractères au plus.`

  if (!estDateValide(brouillon.dateSignature)) erreurs.dateSignature = 'Choisissez une date.'
  else if (brouillon.dateSignature > aujourdhui)
    erreurs.dateSignature = 'Le mandat doit être signé : la date est passée.'

  if (!estDateValide(brouillon.dateDebut)) erreurs.dateDebut = 'Choisissez une date.'
  else if (estDateValide(brouillon.dateSignature) && brouillon.dateDebut < brouillon.dateSignature)
    erreurs.dateDebut = 'Le mandat ne peut pas commencer avant d’être signé.'

  const duree = lireNombre(brouillon.dureeMois)
  if (duree === 'invalide' || (typeof duree === 'number' && (duree < 1 || duree > 120)))
    erreurs.dureeMois = 'Un nombre de mois, de 1 à 120.'

  if (!estDateValide(brouillon.dateFin)) erreurs.dateFin = 'Choisissez une date.'
  else if (estDateValide(brouillon.dateDebut) && brouillon.dateFin <= brouillon.dateDebut)
    erreurs.dateFin = 'La fin doit tomber après le début.'

  const prix = lireMontant(brouillon.prixVente)
  if (prix === null) erreurs.prixVente = 'Indiquez le prix de vente du mandat.'
  else if (prix === 'invalide') erreurs.prixVente = 'Montant en euros, en chiffres, sans centimes.'

  const montantSaisi = lireMontant(brouillon.honorairesMontant)
  if (montantSaisi === 'invalide')
    erreurs.honorairesMontant = 'Montant en euros, en chiffres, sans centimes.'
  else if (typeof montantSaisi === 'number' && typeof prix === 'number' && montantSaisi > prix)
    erreurs.honorairesMontant = 'Les honoraires ne peuvent pas dépasser le prix de vente.'
  const pourcentageSaisi = lireNombre(brouillon.honorairesPourcentage, 2)
  if (
    pourcentageSaisi === 'invalide' ||
    (typeof pourcentageSaisi === 'number' && pourcentageSaisi > 100)
  )
    erreurs.honorairesPourcentage = 'Un pourcentage de 0 à 100, deux décimales au plus.'

  const notes = brouillon.notes.trim()
  if (notes.length > LONGUEURS_MAX_MANDAT.notes)
    erreurs.notes = `${LONGUEURS_MAX_MANDAT.notes} caractères au plus.`

  if (
    Object.keys(erreurs).length > 0 ||
    brouillon.type === '' ||
    typeof prix !== 'number' ||
    duree === 'invalide' ||
    montantSaisi === 'invalide' ||
    pourcentageSaisi === 'invalide'
  ) {
    return { ok: false, erreurs }
  }

  let montant: number | null = montantSaisi
  let pourcentage: number | null = pourcentageSaisi
  if (montant !== null) pourcentage = pourcentageHonoraires(prix, montant)
  else if (pourcentage !== null) montant = montantHonoraires(prix, pourcentage)

  return {
    ok: true,
    valeurs: {
      type: brouillon.type,
      numero,
      date_signature: brouillon.dateSignature,
      date_debut: brouillon.dateDebut,
      duree_mois: duree,
      date_fin: brouillon.dateFin,
      reconduction: brouillon.reconduction,
      prix_vente: prix,
      honoraires_montant: montant,
      honoraires_pourcentage: pourcentage,
      honoraires_charge: brouillon.honorairesCharge,
      hors_etablissement: brouillon.horsEtablissement,
      // La demande expresse n'a de sens que pour un mandat signé hors établissement.
      demande_expresse: brouillon.horsEtablissement && brouillon.demandeExpresse,
      notes,
    },
  }
}

// ---------------------------------------------------------------------------
// Avenants
// ---------------------------------------------------------------------------

export type BrouillonAvenant = {
  nature: NatureAvenant
  dateAvenant: string
  nouveauPrix: string
  nouvelleDateFin: string
  /** Pourquoi le prix change (avenant de prix) ; sa précision est `details`. */
  motifPrix: MotifPrix | null
  details: string
}

export type ErreursAvenant = Partial<Record<keyof BrouillonAvenant, string>>

export type ValeursAvenant = {
  mandat_id: string
  nature: NatureAvenant
  date_avenant: string
  nouveau_prix: number | null
  nouvelle_date_fin: string | null
  motif_prix: MotifPrix | null
  details: string
}

/**
 * Un nouvel avenant, signé aujourd'hui. Une prolongation propose d'office la fin actuelle
 * plus la durée initiale du mandat (3 mois à défaut).
 */
export function brouillonAvenant(
  nature: NatureAvenant,
  mandat: Pick<Mandat, 'date_fin' | 'duree_mois'>,
  aujourdhui: string,
): BrouillonAvenant {
  const depuis =
    mandat.date_fin !== null && mandat.date_fin > aujourdhui ? mandat.date_fin : aujourdhui
  return {
    nature,
    dateAvenant: aujourdhui,
    nouveauPrix: '',
    nouvelleDateFin:
      nature === 'prolongation'
        ? dateFinMandat(depuis, mandat.duree_mois ?? DUREE_MANDAT_PAR_DEFAUT)
        : '',
    motifPrix: null,
    details: '',
  }
}

/**
 * Vérifie un avenant : la date est passée ; un avenant de prix change le prix ; une
 * prolongation repousse la fin ; un autre avenant dit ce qu'il change.
 */
export function preparerAvenant(
  brouillon: BrouillonAvenant,
  mandat: Pick<
    Mandat,
    'id' | 'prix_vente' | 'date_fin' | 'date_debut' | 'date_signature' | 'honoraires_montant'
  >,
  aujourdhui: string,
): { ok: true; valeurs: ValeursAvenant } | { ok: false; erreurs: ErreursAvenant } {
  const erreurs: ErreursAvenant = {}
  if (!estDateValide(brouillon.dateAvenant)) erreurs.dateAvenant = 'Choisissez une date.'
  else if (brouillon.dateAvenant > aujourdhui)
    erreurs.dateAvenant = 'L’avenant doit être signé : la date est passée.'

  let nouveauPrix: number | null = null
  let nouvelleFin: string | null = null
  if (brouillon.nature === 'prix') {
    const prix = lireMontant(brouillon.nouveauPrix)
    if (prix === null) erreurs.nouveauPrix = 'Indiquez le nouveau prix.'
    else if (prix === 'invalide')
      erreurs.nouveauPrix = 'Montant en euros, en chiffres, sans centimes.'
    else if (prix === mandat.prix_vente) erreurs.nouveauPrix = 'C’est déjà le prix du mandat.'
    else if (mandat.honoraires_montant !== null && prix < mandat.honoraires_montant) {
      erreurs.nouveauPrix = `Les honoraires du mandat (${formaterPrix(mandat.honoraires_montant)}) dépassent ce prix : modifiez-les d’abord.`
    } else nouveauPrix = prix
  }
  if (brouillon.nature === 'prolongation') {
    const debut = mandat.date_debut ?? mandat.date_signature
    if (!estDateValide(brouillon.nouvelleDateFin)) erreurs.nouvelleDateFin = 'Choisissez une date.'
    else if (mandat.date_fin !== null && brouillon.nouvelleDateFin <= mandat.date_fin)
      erreurs.nouvelleDateFin = `Une prolongation repousse la fin, aujourd’hui le ${formaterDate(mandat.date_fin)}.`
    else if (brouillon.nouvelleDateFin <= debut)
      erreurs.nouvelleDateFin = 'La fin doit tomber après le début du mandat.'
    else nouvelleFin = brouillon.nouvelleDateFin
  }
  const details = brouillon.details.trim()
  if (details.length > LONGUEURS_MAX_MANDAT.details)
    erreurs.details = `${LONGUEURS_MAX_MANDAT.details} caractères au plus.`
  else if (brouillon.nature === 'autre' && details === '')
    erreurs.details = 'Dites ce que change cet avenant.'

  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  // Une précision sans motif coché compte comme « Autre », comme dans les autres listes.
  const motif =
    brouillon.nature === 'prix'
      ? (propositionDepuis(MOTIFS_PRIX, brouillon.motifPrix, details).choix[0] ?? null)
      : null
  return {
    ok: true,
    valeurs: {
      mandat_id: mandat.id,
      nature: brouillon.nature,
      date_avenant: brouillon.dateAvenant,
      nouveau_prix: nouveauPrix,
      nouvelle_date_fin: nouvelleFin,
      motif_prix: motif,
      details,
    },
  }
}

/** Ce que change un avenant, en une ligne : « 285 000 € → 275 000 € (−3,5 %) ». */
export function resumeAvenant(
  avenant: Pick<
    Avenant,
    | 'ancien_prix'
    | 'nouveau_prix'
    | 'ancienne_date_fin'
    | 'nouvelle_date_fin'
    | 'motif_prix'
    | 'details'
  >,
  formaterPrix: (euros: number) => string,
): string {
  const morceaux: string[] = []
  if (avenant.nouveau_prix !== null) {
    if (avenant.ancien_prix === null) morceaux.push(`Prix : ${formaterPrix(avenant.nouveau_prix)}`)
    else {
      const ecart =
        // Une correction n'est ni une baisse ni une hausse : pas de pourcentage.
        avenant.ancien_prix > 0 && !estCorrection(avenant.motif_prix)
          ? ((avenant.nouveau_prix - avenant.ancien_prix) / avenant.ancien_prix) * 100
          : null
      const variation =
        ecart === null
          ? ''
          : ` (${ecart > 0 ? '+' : '−'}${formaterDecimal(Math.round(Math.abs(ecart) * 10) / 10)} %)`
      morceaux.push(
        `${formaterPrix(avenant.ancien_prix)} → ${formaterPrix(avenant.nouveau_prix)}${variation}`,
      )
    }
  }
  if (avenant.nouvelle_date_fin !== null) {
    morceaux.push(
      avenant.ancienne_date_fin === null
        ? `Fin le ${formaterDate(avenant.nouvelle_date_fin)}`
        : `Fin repoussée du ${formaterDate(avenant.ancienne_date_fin)} au ${formaterDate(avenant.nouvelle_date_fin)}`,
    )
  }
  const motif = texteMotifPrix(avenant.motif_prix, avenant.details)
  if (motif !== '') morceaux.push(motif)
  return morceaux.join(' · ')
}

// ---------------------------------------------------------------------------
// Clôture
// ---------------------------------------------------------------------------

/**
 * La date proposée pour clôturer : pour une expiration, la date de fin si elle est passée ;
 * sinon aujourd'hui.
 */
export function dateClotureProposee(
  etat: EtatTermine,
  mandat: Pick<Mandat, 'date_fin'>,
  aujourdhui: string,
): string {
  if (etat === 'expire' && mandat.date_fin !== null && mandat.date_fin < aujourdhui) {
    return mandat.date_fin
  }
  return aujourdhui
}

/** Vérifie la date de clôture : valide, passée, pas avant la signature. */
export function erreurDateCloture(
  date: string,
  mandat: Pick<Mandat, 'date_signature'>,
  aujourdhui: string,
): string | null {
  if (!estDateValide(date)) return 'Choisissez une date.'
  if (date > aujourdhui) return 'Cette date est dans le futur.'
  if (date < mandat.date_signature) return 'Le mandat n’était pas encore signé à cette date.'
  return null
}
