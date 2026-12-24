import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, ajouterMois, jourDeSemaine } from '../../lib/dates'
import { type Resultat, appelerTout } from '../../lib/donnees'

/**
 * Les dossiers des volets Transformation et Revenu du tableau de bord (étape 3.3), tels que
 * les renvoie la fonction `pilotage_dossiers` : une ligne allégée par dossier. Les indicateurs
 * sont calculés ici, dans l'application (`transformation.ts`, `revenu.ts`), pour que chaque
 * chiffre puisse lister les dossiers qui le composent et que changer de période ne relise
 * pas la base.
 */

export type GenreDossier = 'projet_vendeur' | 'mandat' | 'vente' | 'offre' | 'visites'

/** Un dossier allégé. Le sens de chaque colonne dépend du genre (voir la migration 0037). */
export type Dossier = {
  genre: GenreDossier
  /** Vide pour les visites (regroupées par bien et par jour). */
  id: string | null
  bienId: string | null
  /** Adresse et ville du bien. */
  titre: string | null
  /** Le vendeur (projets, mandats, ventes) ou l'acquéreur (offres). */
  personne: string | null
  /** Création du projet, signature du mandat, offre acceptée, jour de l'offre ou des visites. */
  le: string
  /** Projet de vente : jour de l'estimation (ou de la remise de l'avis de valeur). */
  estimeLe: string | null
  /** Mandat : simple, exclusif ou semi_exclusif. */
  type: string | null
  etat: string | null
  etatLe: string | null
  /** Projet perdu : motif de perte ; vente annulée : motif d'annulation. */
  motif: string | null
  /** Mandat : honoraires prévus au mandat ; vente : honoraires de la vente. */
  honoraires: number | null
  /** Vente : part du mandataire. */
  part: number | null
  /** Vente : acte prévu ; mandat : fin du mandat. */
  prevuLe: string | null
  /** Vente : acte signé. */
  finLe: string | null
  /** Vente : honoraires encaissés. */
  encaisseLe: string | null
  /** Vente : compromis signé. */
  compromisLe: string | null
  /** Vente : signature du mandat. */
  mandatLe: string | null
  /** Mandat : une vente non annulée existe. */
  vendu: boolean
  /** Visites : nombre de visites ce jour-là. */
  nombre: number
  /** Vente : montant réellement encaissé par le mandataire (vide : non saisi). */
  encaisse: number | null
  /** Vente : jour prévu pour l'encaissement des honoraires (vide : celui de l'acte). */
  encaissementPrevuLe: string | null
}

const GENRES: readonly GenreDossier[] = ['projet_vendeur', 'mandat', 'vente', 'offre', 'visites']

function estGenre(valeur: string): valeur is GenreDossier {
  return (GENRES as readonly string[]).includes(valeur)
}

/** Une ligne telle que renvoyée par la base : toute colonne peut être vide selon le genre. */
type LigneBrute = { [C in keyof LigneTypee]: LigneTypee[C] | null }
type LigneTypee = {
  genre: string
  id: string
  bien_id: string
  titre: string
  personne: string
  le: string
  estime_le: string
  type: string
  etat: string
  etat_le: string
  motif: string
  honoraires: number
  part: number
  prevu_le: string
  fin_le: string
  encaisse_le: string
  compromis_le: string
  mandat_le: string
  vendu: boolean
  nombre: number
  encaisse: number
  encaissement_prevu_le: string
}

/** Met une ligne de la base en forme ; `null` si elle est illisible (genre inconnu, sans date). */
export function lireDossier(ligne: LigneBrute): Dossier | null {
  if (ligne.genre === null || !estGenre(ligne.genre) || ligne.le === null) return null
  return {
    genre: ligne.genre,
    id: ligne.id,
    bienId: ligne.bien_id,
    titre: ligne.titre,
    personne: ligne.personne === '' ? null : ligne.personne,
    le: ligne.le,
    estimeLe: ligne.estime_le,
    type: ligne.type,
    etat: ligne.etat,
    etatLe: ligne.etat_le,
    motif: ligne.motif,
    honoraires: ligne.honoraires,
    part: ligne.part,
    prevuLe: ligne.prevu_le,
    finLe: ligne.fin_le,
    encaisseLe: ligne.encaisse_le,
    compromisLe: ligne.compromis_le,
    mandatLe: ligne.mandat_le,
    vendu: ligne.vendu === true,
    nombre: ligne.nombre ?? 0,
    encaisse: ligne.encaisse,
    encaissementPrevuLe: ligne.encaissement_prevu_le,
  }
}

/** Les dossiers du compte connecté (fiches archivées écartées). */
export async function lireDossiers(
  client: SupabaseClient,
  aujourdhui: string,
): Promise<Resultat<Dossier[]>> {
  // Les visites des treize derniers mois suffisent aux périodes proposées.
  const resultat = await appelerTout(
    client,
    'pilotage_dossiers',
    { p_visites_depuis: ajouterMois(aujourdhui, -13) },
    ['genre', 'id', 'le'],
  )
  if (!resultat.ok) return resultat
  // Les types générés disent chaque colonne remplie ; la base les laisse vides selon le genre.
  const lignes: LigneBrute[] = resultat.donnees
  const dossiers: Dossier[] = []
  for (const ligne of lignes) {
    const dossier = lireDossier(ligne)
    if (dossier !== null) dossiers.push(dossier)
  }
  return { ok: true, donnees: dossiers }
}

// ---------------------------------------------------------------------------
// Périodes
// ---------------------------------------------------------------------------

/**
 * Les périodes du tableau de bord (étape H.15, maquette t01) : la semaine en cours, les douze
 * dernières semaines, l'année en cours. Les anciennes périodes en mois (étape 3.3) restent
 * lisibles : une adresse gardée en favori (`?periode=12m`) ouvre la période proche, et les
 * calculs savent encore les borner.
 */
export type ClePeriodeTableau = 'semaine' | '12s' | 'annee'
export type ClePeriodeAncienne = '3m' | '6m' | '12m'
export type ClePeriode = ClePeriodeTableau | ClePeriodeAncienne

export type Periode = { cle: ClePeriode; debut: string; fin: string; libelle: string }

/** Les périodes proposées, avec leur nom court (commande segmentée) et long (phrase). */
export const PERIODES: readonly { cle: ClePeriodeTableau; court: string; long: string }[] = [
  { cle: 'semaine', court: 'Semaine', long: 'cette semaine' },
  { cle: '12s', court: '12 semaines', long: 'les 12 dernières semaines' },
  { cle: 'annee', court: 'Année', long: 'l’année en cours' },
]

const PERIODES_ANCIENNES: readonly {
  cle: ClePeriodeAncienne
  long: string
  devient: ClePeriodeTableau
}[] = [
  { cle: '3m', long: 'les 3 derniers mois', devient: '12s' },
  { cle: '6m', long: 'les 6 derniers mois', devient: '12s' },
  { cle: '12m', long: 'les 12 derniers mois', devient: 'annee' },
]

export const PERIODE_PAR_DEFAUT: ClePeriodeTableau = '12s'

/**
 * Lit une période écrite dans l'adresse ; une ancienne période en mois mène à la plus proche
 * (3 et 6 mois : 12 semaines ; 12 mois : l'année) ; la période par défaut si elle est inconnue.
 */
export function lirePeriode(texte: string | null): ClePeriodeTableau {
  const trouvee = PERIODES.find((periode) => periode.cle === texte)
  if (trouvee !== undefined) return trouvee.cle
  return PERIODES_ANCIENNES.find((p) => p.cle === texte)?.devient ?? PERIODE_PAR_DEFAUT
}

/** Le lundi de la semaine d'un jour (semaine du lundi au dimanche). */
function lundiDe(jour: string): string {
  return ajouterJours(jour, 1 - jourDeSemaine(jour))
}

/**
 * Les bornes d'une période, comprises, jusqu'à aujourd'hui : du lundi de la semaine ; du lundi
 * d'il y a onze semaines (douze semaines, celle-ci comprise) ; du 1er janvier. Les anciennes
 * périodes : du lendemain du même jour il y a 3, 6 ou 12 mois.
 */
export function bornesPeriode(cle: ClePeriode, aujourdhui: string): Periode {
  const libelle =
    PERIODES.find((periode) => periode.cle === cle)?.long ??
    PERIODES_ANCIENNES.find((periode) => periode.cle === cle)?.long ??
    ''
  const lundi = lundiDe(aujourdhui)
  switch (cle) {
    case 'semaine':
      return { cle, debut: lundi, fin: aujourdhui, libelle }
    case '12s':
      return { cle, debut: ajouterJours(lundi, -7 * 11), fin: aujourdhui, libelle }
    case 'annee':
      return { cle, debut: `${aujourdhui.slice(0, 4)}-01-01`, fin: aujourdhui, libelle }
    default: {
      const mois = cle === '3m' ? 3 : cle === '6m' ? 6 : 12
      // « Les 3 derniers mois » au 12 décembre : du 13 septembre au 12 décembre.
      const debut = ajouterJours(ajouterMois(aujourdhui, -mois), 1)
      return { cle, debut, fin: aujourdhui, libelle }
    }
  }
}

/** Vrai si la date tombe dans la période (bornes comprises). */
export function dansPeriode(date: string | null, periode: Pick<Periode, 'debut' | 'fin'>): boolean {
  return date !== null && date >= periode.debut && date <= periode.fin
}

// ---------------------------------------------------------------------------
// Taux qui ont un sens
// ---------------------------------------------------------------------------

/**
 * En dessous de ce nombre de dossiers tranchés, un taux ne veut rien dire : « 1 sur 1 » n'est
 * pas « 100 % ». L'écran donne alors les nombres, sans pourcentage.
 */
export const DOSSIERS_MINIMUM = 5

/** Un taux : calculé, ou pas assez de dossiers pour qu'il ait un sens. */
export type Taux =
  | { genre: 'taux'; valeur: number; gagnes: number; decides: number }
  | { genre: 'insuffisant'; gagnes: number; decides: number }

/** Le taux de réussite (en pour cent, une décimale) sur les dossiers tranchés. */
export function calculerTaux(
  gagnes: number,
  decides: number,
  minimum: number = DOSSIERS_MINIMUM,
): Taux {
  if (decides < minimum || decides <= 0) return { genre: 'insuffisant', gagnes, decides }
  return { genre: 'taux', valeur: Math.round((gagnes / decides) * 1000) / 10, gagnes, decides }
}

/** Ce qu'il manque pour qu'un taux se calcule : « encore 3 dossiers tranchés ». */
export function phraseManque(decides: number, minimum: number = DOSSIERS_MINIMUM): string {
  const manque = Math.max(0, minimum - decides)
  return `encore ${manque} ${manque > 1 ? 'dossiers tranchés' : 'dossier tranché'}`
}

// ---------------------------------------------------------------------------
// Liens vers les fiches
// ---------------------------------------------------------------------------

/** L'adresse de la fiche d'un dossier : projet, mandat, vente, ou bien (offres et visites). */
export function lienDossier(dossier: Pick<Dossier, 'genre' | 'id' | 'bienId'>): string | null {
  if (dossier.genre === 'projet_vendeur' && dossier.id !== null) {
    return `/projets/vendeurs/${dossier.id}`
  }
  if (dossier.genre === 'mandat' && dossier.id !== null) return `/mandats/${dossier.id}`
  if (dossier.genre === 'vente' && dossier.id !== null) {
    return `/ventes/${dossier.id}`
  }
  return dossier.bienId === null ? null : `/biens/${dossier.bienId}`
}

/** Le titre d'un dossier dans une liste : l'adresse du bien, sinon « Bien sans adresse ». */
export function titreDossier(dossier: Pick<Dossier, 'titre'>): string {
  const titre = dossier.titre?.trim() ?? ''
  return titre === '' ? 'Bien sans adresse' : titre
}

/** Le montant qui revient au mandataire sur une vente : sa part, sinon les honoraires. */
export function montantVente(vente: Pick<Dossier, 'part' | 'honoraires'>): number | null {
  return vente.part ?? vente.honoraires
}

/**
 * Le montant encaissé sur une vente dont l'encaissement est noté : le montant réellement
 * encaissé quand il est saisi (étape 4.4), sinon le montant prévu (`montantVente`).
 */
export function montantEncaisse(
  vente: Pick<Dossier, 'part' | 'honoraires' | 'encaisse'>,
): number | null {
  return vente.encaisse ?? montantVente(vente)
}
