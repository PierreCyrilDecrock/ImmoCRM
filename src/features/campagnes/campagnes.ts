import type { SupabaseClient } from '@supabase/supabase-js'
import type { GenreEtiquette } from '../../components/Etiquette'
import {
  ecartJours,
  estDateValide,
  formaterDateCourte,
  dateDuJour,
  heureDuMoment,
} from '../../lib/dates'
import {
  appeler,
  archiver,
  creer,
  lister,
  listerPage,
  modifier,
  type Ligne,
  type Resultat,
  appelerTout,
  restaurer,
} from '../../lib/donnees'
import { accorder, formaterDecimal, lireNombre } from '../../lib/nombres'

/**
 * Campagnes de prospection (étape 3.6) : une opération de boitage, de porte-à-porte, d'appels
 * ou de pige, sur une zone. Les portes frappées sont des activités « porte-à-porte » du
 * journal (le tableau de bord les compte) ; les contacts venus d'une campagne y sont
 * rattachés ; la pige suit chaque annonce de particulier saisie à la main. Les règles sont
 * ici, en fonctions pures testées ; les écrans sont dans `src/pages` (`Campagnes.tsx`,
 * `FicheCampagne.tsx`, `Terrain.tsx`, `Pige.tsx`).
 */

export type Campagne = Ligne<'campagnes'>
export type AnnoncePige = Ligne<'annonces_pige'>
/** Une porte frappée : une activité « porte-à-porte » du journal. */
export type Porte = Pick<
  Ligne<'activites'>,
  | 'id'
  | 'zone_id'
  | 'porte_numero'
  | 'porte_resultat'
  | 'contact_id'
  | 'date_activite'
  | 'heure'
  | 'created_at'
>

export type TypeCampagne = 'boitage' | 'porte_a_porte' | 'appels' | 'pige'

export const TYPES_CAMPAGNE: readonly {
  valeur: TypeCampagne
  libelle: string
  aide: string
}[] = [
  { valeur: 'boitage', libelle: 'Boitage', aide: 'Un support déposé dans les boîtes d’une zone.' },
  {
    valeur: 'porte_a_porte',
    libelle: 'Porte-à-porte',
    aide: 'Les portes d’une zone, rue par rue, numéro par numéro.',
  },
  { valeur: 'appels', libelle: 'Appels', aide: 'Des appels à des personnes qui l’ont accepté.' },
  { valeur: 'pige', libelle: 'Pige', aide: 'Les annonces de particuliers, saisies à la main.' },
]

export function estTypeCampagne(valeur: string): valeur is TypeCampagne {
  return TYPES_CAMPAGNE.some((t) => t.valeur === valeur)
}

export function libelleTypeCampagne(type: string): string {
  return TYPES_CAMPAGNE.find((t) => t.valeur === type)?.libelle ?? type
}

export const LONGUEURS_MAX_CAMPAGNE = {
  nom: 160,
  support: 200,
  objectif: 500,
  notes: 5000,
} as const

// ---------------------------------------------------------------------------
// Porte-à-porte
// ---------------------------------------------------------------------------

export type ResultatPorte = 'absent' | 'pas_interesse' | 'a_revoir' | 'contact_cree'

export const RESULTATS_PORTE: readonly {
  valeur: ResultatPorte
  libelle: string
  genre: GenreEtiquette
}[] = [
  { valeur: 'absent', libelle: 'Absent', genre: 'neutre' },
  { valeur: 'pas_interesse', libelle: 'Pas intéressé', genre: 'neutre' },
  { valeur: 'a_revoir', libelle: 'À revoir', genre: 'info' },
  { valeur: 'contact_cree', libelle: 'Contact créé', genre: 'succes' },
]

export function libelleResultatPorte(resultat: string | null): string {
  return RESULTATS_PORTE.find((r) => r.valeur === resultat)?.libelle ?? 'Porte frappée'
}

export function genreResultatPorte(resultat: string | null): GenreEtiquette {
  return RESULTATS_PORTE.find((r) => r.valeur === resultat)?.genre ?? 'neutre'
}

export const LONGUEUR_MAX_NUMERO = 12

/** Le numéro tapé, propre : espaces simplifiés, suffixe en minuscules (« 12 BIS » → « 12 bis »). */
export function nettoyerNumero(saisie: string): string {
  const propre = saisie.trim().replace(/\s+/g, ' ').slice(0, LONGUEUR_MAX_NUMERO)
  const morceaux = /^(\d+)\s*([a-zA-Z]+)?$/.exec(propre)
  if (morceaux === null) return propre
  const suffixe = morceaux[2]?.toLowerCase() ?? ''
  return suffixe === '' ? (morceaux[1] ?? propre) : `${morceaux[1] ?? ''} ${suffixe}`
}

/**
 * Un numéro de porte lisible : un nombre, suivi au besoin de « bis », « ter » ou d'une lettre ;
 * deux nombres liés pour un portail double (« 12-14 »).
 */
export function numeroValide(saisie: string): boolean {
  return /^\d+([-/]\d+)?( (bis|ter|quater|quinquies|[a-z]))?$/.test(nettoyerNumero(saisie))
}

/** La partie chiffrée d'un numéro (« 12 bis » → 12) ; `null` s'il n'en a pas. */
export function valeurNumero(numero: string): number | null {
  const chiffres = /^\s*(\d+)/.exec(numero)
  return chiffres === null ? null : Number(chiffres[1])
}

/**
 * La porte suivante : on avance de `pas` (2 pour un trottoir, pair ou impair ; 1 pour les deux
 * côtés). « 12 bis » mène à 14 ; sans numéro, on commence à 1 (ou 2 pour les pairs).
 */
export function numeroSuivant(numero: string, pas: 1 | 2): string {
  const valeur = valeurNumero(numero)
  if (valeur === null) return '1'
  return String(valeur + pas)
}

/** Le côté de la rue parcouru : les impairs, les pairs, ou les deux à la suite. */
export type Cote = 'impairs' | 'pairs' | 'tous'

export const COTES: readonly { valeur: Cote; libelle: string }[] = [
  { valeur: 'impairs', libelle: 'Impairs' },
  { valeur: 'pairs', libelle: 'Pairs' },
  { valeur: 'tous', libelle: 'Tous' },
]

export function pasDuCote(cote: Cote): 1 | 2 {
  return cote === 'tous' ? 1 : 2
}

/** Met le numéro du bon côté : 12 devient 13 pour les impairs ; sans numéro, 1 ou 2. */
export function numeroDuCote(numero: string, cote: Cote): string {
  const valeur = valeurNumero(numero)
  if (valeur === null) return cote === 'pairs' ? '2' : '1'
  if (cote === 'tous') return numero
  const pair = valeur % 2 === 0
  return pair === (cote === 'pairs') ? numero : String(valeur + 1)
}

/**
 * Les rues d'une campagne : sa zone si c'est une rue, ses rues (sous-zones comprises) si c'est
 * un quartier ou un secteur ; par nom. Pour une zone dessinée (phase I), les rues viennent de
 * la base (`zone_rues` : les rues dont un bien placé est dans le contour), passées dans
 * `ruesCalculees` ; tant qu'elles ne sont pas lues, il n'y en a aucune. Vide sans zone.
 */
export function ruesDeLaZone<Z extends { id: string; type: string; nom: string }>(
  zoneId: string | null,
  zones: readonly Z[],
  ruesCalculees?: readonly string[],
): Z[] {
  if (zoneId === null) return []
  const zone = zones.find((z) => z.id === zoneId)
  if (zone === undefined) return []
  if (zone.type === 'rue') return [zone]
  if (zone.type === 'zone') {
    const calculees = new Set(ruesCalculees ?? [])
    return zones
      .filter((z) => z.type === 'rue' && calculees.has(z.id))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }
  return []
}

/** La porte précédente ; jamais en dessous de 1. */
export function numeroPrecedent(numero: string, pas: 1 | 2): string {
  const valeur = valeurNumero(numero)
  if (valeur === null) return '1'
  return String(Math.max(1, valeur - pas))
}

/** Ordre des portes d'une rue : par numéro, puis suffixe (12, 12 bis, 14) ; sans numéro à la fin. */
export function comparerNumeros(a: string, b: string): number {
  const va = valeurNumero(a)
  const vb = valeurNumero(b)
  if (va === null || vb === null) return va === null ? (vb === null ? a.localeCompare(b) : 1) : -1
  return va - vb || a.localeCompare(b)
}

/** Le dernier passage à chaque porte d'une rue : le plus récent résultat par numéro. */
export function dernierPassageParPorte<P extends Porte>(portes: readonly P[]): Map<string, P> {
  const parNumero = new Map<string, P>()
  for (const porte of portes) {
    const cle = porte.porte_numero
    const deja = parNumero.get(cle)
    if (deja === undefined || momentPorte(porte) > momentPorte(deja)) parNumero.set(cle, porte)
  }
  return parNumero
}

function momentPorte(porte: Porte): string {
  return `${porte.date_activite}T${porte.heure}|${porte.created_at}`
}

/** Les portes à revoir : celles dont le dernier passage dit « à revoir », par rue puis numéro. */
export function portesARevoir<P extends Porte>(portes: readonly P[]): P[] {
  const parRue = new Map<string, P[]>()
  for (const porte of portes) {
    const rue = porte.zone_id ?? ''
    parRue.set(rue, [...(parRue.get(rue) ?? []), porte])
  }
  const aRevoir: P[] = []
  for (const portesRue of parRue.values()) {
    for (const porte of dernierPassageParPorte(portesRue).values()) {
      if (porte.porte_resultat === 'a_revoir') aRevoir.push(porte)
    }
  }
  return aRevoir.sort(
    (a, b) =>
      (a.zone_id ?? '').localeCompare(b.zone_id ?? '') ||
      comparerNumeros(a.porte_numero, b.porte_numero),
  )
}

/** L'adresse d'une porte : « 12 bis Rue des Lilas » ; la rue seule sans numéro. */
export function adressePorte(numero: string, rue: string): string {
  return [numero.trim(), rue.trim()].filter((m) => m !== '').join(' ')
}

/** Ce que le contact express reçoit d'une porte : source, adresse, ville, détail, campagne. */
export type PrerempliContact = {
  source: 'porte_a_porte' | 'boitage' | 'pige'
  adresse: string
  ville: string
  sourceDetail: string
  campagneId: string | null
}

export function prerempliPorte(
  porte: { numero: string },
  rue: { nom: string; commune: string },
  campagne: Pick<Campagne, 'id' | 'nom'>,
): PrerempliContact {
  const adresse = adressePorte(porte.numero, rue.nom)
  return {
    source: 'porte_a_porte',
    adresse,
    ville: rue.commune,
    sourceDetail: `${adresse} (${campagne.nom})`.slice(0, 200),
    campagneId: campagne.id,
  }
}

// ---------------------------------------------------------------------------
// Pige
// ---------------------------------------------------------------------------

export type ReponsePige =
  'sans_reponse' | 'a_rappeler' | 'rendez_vous' | 'pas_interesse' | 'refus_agence' | 'deja_vendu'

export const REPONSES_PIGE: readonly {
  valeur: ReponsePige
  libelle: string
  /** La réponse clôt l'annonce : plus de rappel. */
  close: boolean
  genre: GenreEtiquette
}[] = [
  { valeur: 'sans_reponse', libelle: 'Pas de réponse', close: false, genre: 'neutre' },
  { valeur: 'a_rappeler', libelle: 'À rappeler', close: false, genre: 'info' },
  { valeur: 'rendez_vous', libelle: 'Rendez-vous', close: false, genre: 'succes' },
  { valeur: 'pas_interesse', libelle: 'Pas intéressé', close: true, genre: 'neutre' },
  { valeur: 'refus_agence', libelle: 'Refuse les agences', close: true, genre: 'neutre' },
  { valeur: 'deja_vendu', libelle: 'Déjà vendu', close: true, genre: 'neutre' },
]

export function estReponsePige(valeur: string): valeur is ReponsePige {
  return REPONSES_PIGE.some((r) => r.valeur === valeur)
}

export function libelleReponsePige(reponse: string): string {
  return REPONSES_PIGE.find((r) => r.valeur === reponse)?.libelle ?? 'Pas encore appelée'
}

export function reponseClose(reponse: string): boolean {
  return REPONSES_PIGE.find((r) => r.valeur === reponse)?.close ?? false
}

/** Rappel proposé selon la réponse : dans 2 jours sans réponse, 7 jours « à rappeler ». */
export function rappelPropose(reponse: ReponsePige | '', aujourdhui: string): string {
  if (reponse === 'sans_reponse') return decalerJours(aujourdhui, 2)
  if (reponse === 'a_rappeler') return decalerJours(aujourdhui, 7)
  return ''
}

function decalerJours(date: string, jours: number): string {
  const instant = new Date(`${date}T12:00:00Z`)
  instant.setUTCDate(instant.getUTCDate() + jours)
  return instant.toISOString().slice(0, 10)
}

/** Où en est une annonce, pour la ranger. */
export type EtatAnnonce = 'a_rappeler' | 'a_appeler' | 'rappel_prevu' | 'en_cours' | 'close'

export function etatAnnonce(
  annonce: Pick<AnnoncePige, 'reponse' | 'rappel_le' | 'appels'>,
  aujourdhui: string,
): EtatAnnonce {
  if (reponseClose(annonce.reponse)) return 'close'
  if (annonce.rappel_le !== null) {
    return annonce.rappel_le <= aujourdhui ? 'a_rappeler' : 'rappel_prevu'
  }
  if (annonce.appels === 0) return 'a_appeler'
  return 'en_cours'
}

const RANG_ETAT: Record<EtatAnnonce, number> = {
  a_rappeler: 0,
  a_appeler: 1,
  rappel_prevu: 2,
  en_cours: 3,
  close: 4,
}

/**
 * L'ordre de la pige : les rappels dus d'abord (les plus anciens en tête), puis les annonces
 * jamais appelées (les plus récentes en tête), les rappels à venir (les plus proches), les
 * annonces en cours, enfin les annonces closes.
 */
export function ordonnerAnnonces<A extends AnnoncePige>(
  annonces: readonly A[],
  aujourdhui: string,
): A[] {
  return [...annonces].sort((a, b) => {
    const ea = etatAnnonce(a, aujourdhui)
    const eb = etatAnnonce(b, aujourdhui)
    if (ea !== eb) return RANG_ETAT[ea] - RANG_ETAT[eb]
    if (ea === 'a_rappeler' || ea === 'rappel_prevu') {
      return (a.rappel_le ?? '').localeCompare(b.rappel_le ?? '') || a.id.localeCompare(b.id)
    }
    return b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)
  })
}

/** La phrase du suivi d'une annonce : « rappel le 10 déc. · 2 appels, dernier le 3 déc. ». */
export function phraseSuiviAnnonce(
  annonce: Pick<AnnoncePige, 'appels' | 'dernier_appel_le' | 'rappel_le' | 'reponse'>,
  aujourdhui: string,
): string {
  const morceaux: string[] = []
  if (annonce.appels === 0) morceaux.push('Pas encore appelée')
  else {
    const dernier =
      annonce.dernier_appel_le === null
        ? ''
        : formaterDateCourte(annonce.dernier_appel_le, aujourdhui)
    morceaux.push(
      `${accorder(annonce.appels, 'appel')}${dernier === '' ? '' : `, dernier le ${dernier}`}`,
    )
  }
  if (annonce.rappel_le !== null && !reponseClose(annonce.reponse)) {
    const ecart = ecartJours(aujourdhui, annonce.rappel_le)
    morceaux.push(
      ecart < 0
        ? `rappel en retard de ${accorder(-ecart, 'jour')}`
        : ecart === 0
          ? 'à rappeler aujourd’hui'
          : `rappel le ${formaterDateCourte(annonce.rappel_le, aujourdhui)}`,
    )
  }
  // Le rappel, qui décide de l'ordre du jour, passe devant : il ne se coupe jamais.
  return morceaux.reverse().join(' · ')
}

/** Le titre d'une annonce, en mots : l'adresse (ou la zone), puis le type de bien. */
export function titreAnnonce(
  annonce: Pick<AnnoncePige, 'adresse' | 'ville' | 'type_bien'>,
  nomZone: string | null,
): string {
  const ou = annonce.adresse.trim() !== '' ? annonce.adresse.trim() : (nomZone ?? 'Annonce')
  return annonce.type_bien.trim() === '' ? ou : `${annonce.type_bien.trim()}, ${ou}`
}

// ---------------------------------------------------------------------------
// Bilan d'une campagne (fonction campagnes_bilan de la migration 0040)
// ---------------------------------------------------------------------------

export type BilanCampagne = {
  portes: number
  portesParResultat: Record<ResultatPorte, number>
  appels: number
  annonces: number
  rendezVous: number
  contacts: number
  estimations: number
  mandats: number
  derniereActiviteLe: string | null
}

export const BILAN_VIDE: BilanCampagne = {
  portes: 0,
  portesParResultat: { absent: 0, pas_interesse: 0, a_revoir: 0, contact_cree: 0 },
  appels: 0,
  annonces: 0,
  rendezVous: 0,
  contacts: 0,
  estimations: 0,
  mandats: 0,
  derniereActiviteLe: null,
}

export type LigneBilan = {
  campagne_id: string
  portes: number
  portes_absent: number
  portes_pas_interesse: number
  portes_a_revoir: number
  portes_contact_cree: number
  appels: number
  annonces: number
  rendez_vous: number
  contacts: number
  estimations: number
  mandats: number
  derniere_activite_le: string | null
}

export function rangerBilans(lignes: readonly LigneBilan[]): Map<string, BilanCampagne> {
  const parCampagne = new Map<string, BilanCampagne>()
  for (const l of lignes) {
    parCampagne.set(l.campagne_id, {
      portes: l.portes,
      portesParResultat: {
        absent: l.portes_absent,
        pas_interesse: l.portes_pas_interesse,
        a_revoir: l.portes_a_revoir,
        contact_cree: l.portes_contact_cree,
      },
      appels: l.appels,
      annonces: l.annonces,
      rendezVous: l.rendez_vous,
      contacts: l.contacts,
      estimations: l.estimations,
      mandats: l.mandats,
      derniereActiviteLe: l.derniere_activite_le,
    })
  }
  return parCampagne
}

/**
 * Taux de retour d'un boitage : contacts rattachés pour cent exemplaires distribués ;
 * `null` sans nombre d'exemplaires.
 */
export function tauxRetour(contacts: number, exemplaires: number | null): number | null {
  if (exemplaires === null || exemplaires <= 0) return null
  return (contacts / exemplaires) * 100
}

/** « 0,75 % » ; deux décimales au plus, « 0 % » sans retour. */
export function formaterTaux(taux: number): string {
  return `${formaterDecimal(Math.round(taux * 100) / 100)}\u00a0%`
}

/** L'effort fourni, selon le type : exemplaires, portes, appels ou annonces. */
export function effortCampagne(
  campagne: Pick<Campagne, 'type' | 'exemplaires'>,
  bilan: BilanCampagne,
): { nombre: number | null; singulier: string; pluriel: string } {
  switch (campagne.type) {
    case 'boitage':
      return { nombre: campagne.exemplaires, singulier: 'exemplaire', pluriel: 'exemplaires' }
    case 'porte_a_porte':
      return { nombre: bilan.portes, singulier: 'porte', pluriel: 'portes' }
    case 'pige':
      return { nombre: bilan.annonces, singulier: 'annonce', pluriel: 'annonces' }
    default:
      return { nombre: bilan.appels, singulier: 'appel', pluriel: 'appels' }
  }
}

/** Le bilan en une ligne, pour la liste : « 20 portes · 2 contacts · 1 estimation ». */
export function resumeBilan(
  campagne: Pick<Campagne, 'type' | 'exemplaires'>,
  bilan: BilanCampagne,
) {
  const effort = effortCampagne(campagne, bilan)
  const morceaux: string[] = []
  // Le taux de retour d'un boitage, le chiffre qui décide, passe devant : il ne se coupe pas.
  if (campagne.type === 'boitage') {
    const taux = tauxRetour(bilan.contacts, campagne.exemplaires)
    if (taux !== null) morceaux.push(`retour ${formaterTaux(taux)}`)
  }
  if (effort.nombre !== null)
    morceaux.push(accorder(effort.nombre, effort.singulier, effort.pluriel))
  morceaux.push(accorder(bilan.contacts, 'contact'))
  if (campagne.type === 'pige' && bilan.rendezVous > 0) {
    morceaux.push(accorder(bilan.rendezVous, 'rendez-vous', 'rendez-vous'))
  }
  if (bilan.estimations > 0) morceaux.push(accorder(bilan.estimations, 'estimation'))
  if (bilan.mandats > 0) morceaux.push(accorder(bilan.mandats, 'mandat'))
  return morceaux.join(' · ')
}

/** Les dates d'une campagne : « depuis le 3 déc. », « 3 déc. – 20 déc. », « le 3 déc. ». */
export function periodeCampagne(
  campagne: Pick<Campagne, 'date_debut' | 'date_fin'>,
  aujourdhui: string,
): string {
  const debut = formaterDateCourte(campagne.date_debut, aujourdhui)
  if (campagne.date_fin === null) return `depuis le ${debut}`
  if (campagne.date_fin === campagne.date_debut) return `le ${debut}`
  return `${debut} – ${formaterDateCourte(campagne.date_fin, aujourdhui)}`
}

/** Une campagne est en cours tant que sa date de fin n'est pas passée. */
export function campagneEnCours(
  campagne: Pick<Campagne, 'date_debut' | 'date_fin'>,
  aujourdhui: string,
): boolean {
  return campagne.date_fin === null || campagne.date_fin >= aujourdhui
}

/** Les campagnes en cours d'abord (les plus récentes en tête), puis les terminées. */
export function ordonnerCampagnes<C extends Campagne>(campagnes: readonly C[], aujourdhui: string) {
  return [...campagnes].sort((a, b) => {
    const ea = campagneEnCours(a, aujourdhui)
    const eb = campagneEnCours(b, aujourdhui)
    if (ea !== eb) return ea ? -1 : 1
    return b.date_debut.localeCompare(a.date_debut) || a.nom.localeCompare(b.nom, 'fr')
  })
}

// ---------------------------------------------------------------------------
// Saisie d'une campagne
// ---------------------------------------------------------------------------

export type BrouillonCampagne = {
  nom: string
  type: TypeCampagne
  zone_id: string
  date_debut: string
  date_fin: string
  support: string
  exemplaires: string
  objectif: string
  notes: string
}

export type ValeursCampagne = {
  nom: string
  type: TypeCampagne
  zone_id: string | null
  date_debut: string
  date_fin: string | null
  support: string
  exemplaires: number | null
  objectif: string
  notes: string
}

export type ErreursCampagne = Partial<Record<keyof BrouillonCampagne, string>>

export function brouillonCampagneVide(
  aujourdhui: string,
  type: TypeCampagne = 'boitage',
): BrouillonCampagne {
  return {
    nom: '',
    type,
    zone_id: '',
    date_debut: aujourdhui,
    date_fin: type === 'boitage' ? aujourdhui : '',
    support: '',
    exemplaires: '',
    objectif: '',
    notes: '',
  }
}

export function brouillonCampagneDepuis(campagne: Campagne): BrouillonCampagne {
  return {
    nom: campagne.nom,
    type: estTypeCampagne(campagne.type) ? campagne.type : 'boitage',
    zone_id: campagne.zone_id ?? '',
    date_debut: campagne.date_debut,
    date_fin: campagne.date_fin ?? '',
    support: campagne.support,
    exemplaires: campagne.exemplaires === null ? '' : String(campagne.exemplaires),
    objectif: campagne.objectif,
    notes: campagne.notes,
  }
}

/** Le nom proposé : « Boitage Rue des Lilas », « Pige » sans zone. */
export function nomPropose(type: TypeCampagne, nomZone: string | null): string {
  return nomZone === null ? libelleTypeCampagne(type) : `${libelleTypeCampagne(type)} ${nomZone}`
}

export function validerCampagne(
  brouillon: BrouillonCampagne,
): { ok: true; valeurs: ValeursCampagne } | { ok: false; erreurs: ErreursCampagne } {
  const erreurs: ErreursCampagne = {}
  const nom = brouillon.nom.trim().replace(/\s+/g, ' ')
  const support = brouillon.support.trim()
  const objectif = brouillon.objectif.trim()
  const notes = brouillon.notes.trim()
  const L = LONGUEURS_MAX_CAMPAGNE
  if (nom === '') erreurs.nom = 'Donnez un nom à la campagne.'
  else if (nom.length > L.nom) erreurs.nom = `${L.nom} caractères au plus.`
  if (!estDateValide(brouillon.date_debut)) erreurs.date_debut = 'Choisissez la date de début.'
  if (brouillon.date_fin !== '') {
    if (!estDateValide(brouillon.date_fin)) erreurs.date_fin = 'Date illisible.'
    else if (estDateValide(brouillon.date_debut) && brouillon.date_fin < brouillon.date_debut)
      erreurs.date_fin = 'La fin ne peut pas précéder le début.'
  }
  if (support.length > L.support) erreurs.support = `${L.support} caractères au plus.`
  if (objectif.length > L.objectif) erreurs.objectif = `${L.objectif} caractères au plus.`
  if (notes.length > L.notes) erreurs.notes = `${L.notes} caractères au plus.`
  let exemplaires: number | null = null
  if (brouillon.type === 'boitage') {
    const lu = lireNombre(brouillon.exemplaires)
    if (lu === 'invalide' || lu === 0 || (lu !== null && lu > 1_000_000))
      erreurs.exemplaires = 'Un nombre entier, entre 1 et 1 000 000.'
    else exemplaires = lu
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  const boitage = brouillon.type === 'boitage'
  return {
    ok: true,
    valeurs: {
      nom,
      type: brouillon.type,
      zone_id: brouillon.zone_id === '' ? null : brouillon.zone_id,
      date_debut: brouillon.date_debut,
      date_fin: brouillon.date_fin === '' ? null : brouillon.date_fin,
      support: boitage ? support : '',
      exemplaires,
      objectif,
      notes,
    },
  }
}

// ---------------------------------------------------------------------------
// Saisie d'une annonce de pige
// ---------------------------------------------------------------------------

export const LONGUEURS_MAX_ANNONCE = {
  adresse: 200,
  ville: 80,
  type_bien: 80,
  lien: 1000,
  notes: 5000,
} as const

export type BrouillonAnnonce = {
  adresse: string
  ville: string
  zone_id: string
  type_bien: string
  prix: string
  lien: string
  campagne_id: string
  notes: string
}

export type ValeursAnnonce = {
  adresse: string
  ville: string
  zone_id: string | null
  type_bien: string
  prix: number | null
  lien: string
  campagne_id: string | null
  notes: string
}

export type ErreursAnnonce = Partial<Record<keyof BrouillonAnnonce, string>>

export function brouillonAnnonceVide(campagneId = ''): BrouillonAnnonce {
  return {
    adresse: '',
    ville: '',
    zone_id: '',
    type_bien: '',
    prix: '',
    lien: '',
    campagne_id: campagneId,
    notes: '',
  }
}

export function brouillonAnnonceDepuis(annonce: AnnoncePige): BrouillonAnnonce {
  return {
    adresse: annonce.adresse,
    ville: annonce.ville,
    zone_id: annonce.zone_id ?? '',
    type_bien: annonce.type_bien,
    prix: annonce.prix === null ? '' : String(annonce.prix),
    lien: annonce.lien,
    campagne_id: annonce.campagne_id ?? '',
    notes: annonce.notes,
  }
}

/** Un lien d'annonce : « https://… » ; « www.… » reçoit « https:// ». */
export function nettoyerLien(saisie: string): string {
  const lien = saisie.trim()
  if (lien === '') return ''
  if (/^https?:\/\//i.test(lien)) return lien
  return /^[\w-]+(\.[\w-]+)+/.test(lien) ? `https://${lien}` : lien
}

export function validerAnnonce(
  brouillon: BrouillonAnnonce,
): { ok: true; valeurs: ValeursAnnonce } | { ok: false; erreurs: ErreursAnnonce } {
  const erreurs: ErreursAnnonce = {}
  const L = LONGUEURS_MAX_ANNONCE
  const adresse = brouillon.adresse.trim().replace(/\s+/g, ' ')
  const ville = brouillon.ville.trim().replace(/\s+/g, ' ')
  const typeBien = brouillon.type_bien.trim()
  const lien = nettoyerLien(brouillon.lien)
  const notes = brouillon.notes.trim()
  if (adresse === '' && brouillon.zone_id === '')
    erreurs.adresse = 'Indiquez l’adresse, ou au moins le secteur.'
  else if (adresse.length > L.adresse) erreurs.adresse = `${L.adresse} caractères au plus.`
  if (ville.length > L.ville) erreurs.ville = `${L.ville} caractères au plus.`
  if (typeBien.length > L.type_bien) erreurs.type_bien = `${L.type_bien} caractères au plus.`
  if (lien !== '' && !/^https?:\/\/\S+$/i.test(lien))
    erreurs.lien = 'Collez l’adresse de l’annonce, qui commence par https://'
  else if (lien.length > L.lien) erreurs.lien = `${L.lien} caractères au plus.`
  if (notes.length > L.notes) erreurs.notes = `${L.notes} caractères au plus.`
  const prix = lireNombre(brouillon.prix)
  if (prix === 'invalide' || prix === 0 || (prix !== null && prix > 100_000_000))
    erreurs.prix = 'Un prix en euros, sans centimes.'
  if (Object.keys(erreurs).length > 0 || prix === 'invalide') return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: {
      adresse,
      ville,
      zone_id: brouillon.zone_id === '' ? null : brouillon.zone_id,
      type_bien: typeBien,
      prix,
      lien,
      campagne_id: brouillon.campagne_id === '' ? null : brouillon.campagne_id,
      notes,
    },
  }
}

/** Ce que le contact express reçoit d'une annonce : source pige, adresse, détail, campagne. */
export function prerempliAnnonce(
  annonce: Pick<AnnoncePige, 'adresse' | 'ville' | 'type_bien' | 'prix' | 'lien' | 'campagne_id'>,
): PrerempliContact {
  const morceaux = [
    'Annonce',
    annonce.type_bien.trim(),
    annonce.prix === null ? '' : `${annonce.prix.toLocaleString('fr-FR')} €`,
    annonce.lien,
  ].filter((m) => m !== '')
  return {
    source: 'pige',
    adresse: annonce.adresse,
    ville: annonce.ville,
    sourceDetail: morceaux
      .join(', ')
      .replace(/\u202f|\u00a0/g, ' ')
      .slice(0, 200),
    campagneId: annonce.campagne_id,
  }
}

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

export const CAMPAGNES_MAX = 2000
export const PORTES_MAX = 5000
export const ANNONCES_MAX = 2000

export function lireCampagnes(client: SupabaseClient): Promise<Resultat<Campagne[]>> {
  return lister(client, 'campagnes', {
    tri: { colonne: 'date_debut', croissant: false },
    limite: CAMPAGNES_MAX,
  })
}

export async function lireBilans(
  client: SupabaseClient,
): Promise<Resultat<Map<string, BilanCampagne>>> {
  const resultat = await appelerTout(client, 'campagnes_bilan', undefined, ['campagne_id'])
  if (!resultat.ok) return resultat
  return { ok: true, donnees: rangerBilans(resultat.donnees) }
}

export function creerCampagne(
  client: SupabaseClient,
  valeurs: ValeursCampagne,
): Promise<Resultat<Campagne>> {
  return creer(client, 'campagnes', valeurs)
}

export function modifierCampagne(
  client: SupabaseClient,
  id: string,
  valeurs: Partial<ValeursCampagne>,
): Promise<Resultat<Campagne>> {
  return modifier(client, 'campagnes', id, valeurs)
}

export function retirerCampagne(client: SupabaseClient, id: string): Promise<Resultat<Campagne>> {
  return archiver(client, 'campagnes', id)
}

export function lireCampagnesRetirees(client: SupabaseClient): Promise<Resultat<Campagne[]>> {
  return lister(client, 'campagnes', {
    archives: 'seulement',
    tri: { colonne: 'archived_at', croissant: false },
    limite: CAMPAGNES_MAX,
  })
}

export function restaurerCampagne(client: SupabaseClient, id: string): Promise<Resultat<Campagne>> {
  return restaurer(client, 'campagnes', id)
}

const COLONNES_PORTE = [
  'id',
  'zone_id',
  'porte_numero',
  'porte_resultat',
  'contact_id',
  'date_activite',
  'heure',
  'created_at',
] as const

/** Les portes frappées d'une campagne (d'une seule rue avec `zoneId`), les plus récentes d'abord. */
export async function lirePortes(
  client: SupabaseClient,
  campagneId: string,
  zoneId?: string,
): Promise<Resultat<Porte[]>> {
  const resultat = await listerPage(client, 'activites', {
    filtres: [
      { colonne: 'campagne_id', genre: 'egal', valeur: campagneId },
      { colonne: 'type', genre: 'egal', valeur: 'porte_a_porte' },
      ...(zoneId === undefined
        ? []
        : [{ colonne: 'zone_id' as const, genre: 'egal' as const, valeur: zoneId }]),
    ],
    tri: [
      { colonne: 'date_activite', croissant: false },
      { colonne: 'heure', croissant: false },
      { colonne: 'created_at', croissant: false },
      { colonne: 'id' },
    ],
    debut: 0,
    taille: PORTES_MAX,
  })
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: resultat.donnees.lignes.map((ligne) => {
      const porte: Record<string, unknown> = {}
      for (const colonne of COLONNES_PORTE) porte[colonne] = ligne[colonne]
      return porte as Porte
    }),
  }
}

/** Note une porte frappée : une activité « porte-à-porte » au journal, avec sa campagne. */
export function noterPorte(
  client: SupabaseClient,
  porte: {
    campagneId: string
    zoneId: string
    numero: string
    resultat: ResultatPorte
    adresse: string
    contactId?: string
    /** Le moment du geste : sans lui, la base date la porte de son arrivée. */
    le?: number
  },
): Promise<Resultat<Ligne<'activites'>>> {
  const moment = porte.le === undefined ? null : new Date(porte.le)
  return creer(client, 'activites', {
    ...(moment === null ? {} : { date_activite: dateDuJour(moment), heure: heureDuMoment(moment) }),
    type: 'porte_a_porte',
    campagne_id: porte.campagneId,
    zone_id: porte.zoneId,
    porte_numero: porte.numero,
    porte_resultat: porte.resultat,
    contact_id: porte.contactId ?? null,
    compte_rendu: `${porte.adresse} : ${libelleResultatPorte(porte.resultat).toLowerCase()}`,
  })
}

/** Retire une porte notée par erreur (elle quitte le journal et les compteurs). */
export function annulerPorte(client: SupabaseClient, id: string) {
  return archiver(client, 'activites', id)
}

/** Les contacts rattachés à une campagne, par nom (500 au plus). */
export async function lireContactsCampagne(client: SupabaseClient, campagneId: string) {
  const resultat = await listerPage(client, 'contacts', {
    filtres: [{ colonne: 'campagne_id', genre: 'egal', valeur: campagneId }],
    tri: [{ colonne: 'nom_tri', croissant: true }, { colonne: 'id' }],
    debut: 0,
    taille: 500,
  })
  if (!resultat.ok) return resultat
  return { ok: true as const, donnees: resultat.donnees.lignes }
}

/** Rattache un contact à une campagne (`null` : l'en détache). */
export function rattacherContact(
  client: SupabaseClient,
  contactId: string,
  campagneId: string | null,
) {
  return modifier(client, 'contacts', contactId, { campagne_id: campagneId })
}

/** Les annonces de pige (d'une campagne avec `campagneId`). */
export async function lireAnnonces(
  client: SupabaseClient,
  campagneId?: string,
): Promise<Resultat<AnnoncePige[]>> {
  const resultat = await listerPage(client, 'annonces_pige', {
    filtres:
      campagneId === undefined
        ? []
        : [{ colonne: 'campagne_id', genre: 'egal', valeur: campagneId }],
    tri: [{ colonne: 'created_at', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: ANNONCES_MAX,
  })
  if (!resultat.ok) return resultat
  return { ok: true, donnees: resultat.donnees.lignes }
}

export function creerAnnonce(client: SupabaseClient, valeurs: ValeursAnnonce) {
  return creer(client, 'annonces_pige', valeurs)
}

export function modifierAnnonce(
  client: SupabaseClient,
  id: string,
  valeurs: Partial<ValeursAnnonce> & { contact_id?: string | null },
) {
  return modifier(client, 'annonces_pige', id, valeurs)
}

export function retirerAnnonce(client: SupabaseClient, id: string) {
  return archiver(client, 'annonces_pige', id)
}

export function lireAnnoncesRetirees(client: SupabaseClient): Promise<Resultat<AnnoncePige[]>> {
  return lister(client, 'annonces_pige', {
    archives: 'seulement',
    tri: { colonne: 'archived_at', croissant: false },
    limite: ANNONCES_MAX,
  })
}

export function restaurerAnnonce(client: SupabaseClient, id: string) {
  return restaurer(client, 'annonces_pige', id)
}

/**
 * Note un appel sur une annonce. La base vérifie le consentement téléphonique du vendeur
 * (fiche liée, pas d'opposition, accord ou motif du jour) et refuse sinon, en français.
 */
export function noterAppelPige(
  client: SupabaseClient,
  appel: { annonceId: string; reponse: ReponsePige; rappelLe: string; compteRendu: string },
): Promise<Resultat<AnnoncePige>> {
  return appeler(client, 'pige_noter_appel', {
    p_annonce: appel.annonceId,
    p_reponse: appel.reponse,
    p_rappel_le: appel.rappelLe === '' || reponseClose(appel.reponse) ? undefined : appel.rappelLe,
    p_compte_rendu: appel.compteRendu.trim(),
  })
}

/** Les fiches des vendeurs liés aux annonces (accord, opposition, téléphone), lues d'un coup. */
export async function lireVendeursAnnonces(
  client: SupabaseClient,
  annonces: readonly Pick<AnnoncePige, 'contact_id'>[],
): Promise<Resultat<Map<string, Ligne<'contacts'>>>> {
  const ids = [...new Set(annonces.flatMap((a) => (a.contact_id === null ? [] : [a.contact_id])))]
  const vendeurs = new Map<string, Ligne<'contacts'>>()
  // Par paquets de 200 : l'adresse de la requête reste courte.
  for (let debut = 0; debut < ids.length; debut += 200) {
    const resultat = await listerPage(client, 'contacts', {
      archives: 'avec',
      filtres: [{ colonne: 'id', genre: 'parmi', valeur: ids.slice(debut, debut + 200) }],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: 200,
    })
    if (!resultat.ok) return resultat
    for (const contact of resultat.donnees.lignes) vendeurs.set(contact.id, contact)
  }
  return { ok: true, donnees: vendeurs }
}

/** Un appel noté sur une annonce : une activité « appel » du journal du vendeur. */
export type AppelAnnonce = Pick<
  Ligne<'activites'>,
  'id' | 'date_activite' | 'heure' | 'resultat' | 'compte_rendu' | 'created_at'
>

/** Les appels notés sur une annonce, les plus récents d'abord (100 au plus). */
export async function lireAppelsAnnonce(
  client: SupabaseClient,
  annonceId: string,
): Promise<Resultat<AppelAnnonce[]>> {
  const resultat = await listerPage(client, 'activites', {
    filtres: [{ colonne: 'annonce_id', genre: 'egal', valeur: annonceId }],
    tri: [
      { colonne: 'date_activite', croissant: false },
      { colonne: 'heure', croissant: false },
      { colonne: 'created_at', croissant: false },
      { colonne: 'id' },
    ],
    debut: 0,
    taille: 100,
  })
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: resultat.donnees.lignes.map((l) => ({
      id: l.id,
      date_activite: l.date_activite,
      heure: l.heure,
      resultat: l.resultat,
      compte_rendu: l.compte_rendu,
      created_at: l.created_at,
    })),
  }
}

/** La règle du démarchage téléphonique, rappelée sur les écrans de la pige (étape 1.3). */
export const REGLE_PIGE =
  'Depuis août 2026, appeler un particulier pour prospecter sans son accord préalable est interdit, même s’il a publié une annonce. Écrivez-lui d’abord par la messagerie du site ; appelez seulement s’il l’a accepté (accord noté sur sa fiche) ou s’il a demandé à être rappelé (motif noté le jour de l’appel). Une personne opposée au démarchage n’est jamais appelée.'
