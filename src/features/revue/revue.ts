import type { SupabaseClient } from '@supabase/supabase-js'
import { libelleEtapeAcquereur } from '../acquereurs/pipeline-acquereur'
import {
  ajouterJours,
  depuisQuand,
  ecartJours,
  estDateValide,
  estHeureValide,
  formaterDateCourte,
  formaterDuree,
  formaterHeure,
  formaterJourCourt,
  jourDeSemaine,
  minutesDuJour,
  numeroSemaine,
} from '../../lib/dates'
import {
  appeler,
  creer,
  enregistrerUnique,
  listerPage,
  type Ligne,
  type PageLignes,
  type Resultat,
} from '../../lib/donnees'
import { accorder } from '../../lib/nombres'
import { libelleEtape } from '../projets/pipeline-vendeur'
import type { CleIndicateur, ObjectifsEffort, SemaineEffort } from '../tableau-de-bord/effort'
import { nombresHygiene, type CleHygiene, type CompteurHygiene } from '../tableau-de-bord/hygiene'
import type { Tache, ValeursTache } from '../taches/taches'
import { libelleEtapeTransaction } from '../transactions/regles-transaction'

/**
 * La revue du vendredi (étape 3.4) : un parcours guidé de vingt minutes, en cinq étapes. Les
 * règles sont ici, en fonctions pures testées ; l'écran est `src/pages/Revue.tsx`.
 */

// ---------------------------------------------------------------------------
// Étapes et semaines
// ---------------------------------------------------------------------------

export type EtapeRevue = 'chiffres' | 'pipelines' | 'retards' | 'hygiene' | 'plan'

export const ETAPES_REVUE: readonly {
  valeur: EtapeRevue
  libelle: string
  /** Temps conseillé, en minutes : vingt en tout. */
  minutes: number
  /** Ce que l'étape demande, en une phrase. */
  consigne: string
}[] = [
  {
    valeur: 'chiffres',
    libelle: 'Chiffres',
    minutes: 3,
    consigne: 'Votre semaine face à vos objectifs : où en êtes-vous ?',
  },
  {
    valeur: 'pipelines',
    libelle: 'Pipelines',
    minutes: 8,
    consigne: 'Chaque dossier en cours, un par un : a-t-il sa prochaine action ?',
  },
  {
    valeur: 'retards',
    libelle: 'Retards',
    minutes: 4,
    consigne: 'Chaque tâche en retard : faites-la, reportez-la ou annulez-la.',
  },
  {
    valeur: 'hygiene',
    libelle: 'Hygiène',
    minutes: 2,
    consigne: 'Trois compteurs qui doivent tendre vers zéro.',
  },
  {
    valeur: 'plan',
    libelle: 'Prospection',
    minutes: 3,
    consigne: 'Bloquez dans l’agenda vos créneaux de prospection de la semaine prochaine.',
  },
]

export function rangEtape(etape: EtapeRevue): number {
  return ETAPES_REVUE.findIndex((e) => e.valeur === etape)
}

function estEtape(valeur: unknown): valeur is EtapeRevue {
  return ETAPES_REVUE.some((e) => e.valeur === valeur)
}

/** Le lundi de la semaine de ce jour : la semaine passée en revue. */
export function lundiDeLaSemaine(jour: string): string {
  return ajouterJours(jour, 1 - jourDeSemaine(jour))
}

/** La semaine suivante, du lundi au dimanche : celle que la revue prépare. */
export function semaineSuivante(jour: string): { debut: string; fin: string } {
  const debut = ajouterJours(lundiDeLaSemaine(jour), 7)
  return { debut, fin: ajouterJours(debut, 6) }
}

/**
 * Le vendredi de la prochaine revue, une fois celle-ci faite : le vendredi de la semaine
 * suivante. Avant toute revue (`inclus`), le vendredi de cette semaine s'il n'est pas passé.
 */
export function prochainVendredi(jour: string, inclus = false): string {
  const vendredi = ajouterJours(lundiDeLaSemaine(jour), 4)
  if (inclus && vendredi >= jour) return vendredi
  return ajouterJours(vendredi, 7)
}

// ---------------------------------------------------------------------------
// Pipelines, dossier par dossier
// ---------------------------------------------------------------------------

export type GenreDossierRevue = 'vendeur' | 'acquereur' | 'vente'

export const PIPELINES_REVUE: readonly { valeur: GenreDossierRevue; libelle: string }[] = [
  { valeur: 'vendeur', libelle: 'Vendeurs' },
  { valeur: 'acquereur', libelle: 'Acquéreurs' },
  { valeur: 'vente', libelle: 'Ventes' },
]

export type DossierRevue = {
  genre: GenreDossierRevue
  id: string
  /** Adresse du bien (vendeur, vente) ; vide pour un acquéreur. */
  titre: string | null
  personne: string | null
  contactId: string | null
  etape: string
  etapeLe: string
  derniereActivite: string | null
  prochaineAction: string | null
}

/** Au-delà, un dossier sans échange est signalé (même seuil que l'écran Aujourd'hui). */
export const JOURS_SANS_NOUVELLES = 15

/** Ce que la revue relève sur un dossier, du plus grave au plus léger. */
export type ConstatDossier = 'sans_action' | 'en_retard' | 'sans_nouvelles' | 'a_jour'

export function constatDossier(dossier: DossierRevue, aujourdhui: string): ConstatDossier {
  if (dossier.prochaineAction === null) return 'sans_action'
  if (dossier.prochaineAction < aujourdhui) return 'en_retard'
  const reference = dossier.derniereActivite ?? dossier.etapeLe
  if (ecartJours(reference, aujourdhui) >= JOURS_SANS_NOUVELLES) return 'sans_nouvelles'
  return 'a_jour'
}

const GRAVITE: Record<ConstatDossier, number> = {
  sans_action: 0,
  en_retard: 1,
  sans_nouvelles: 2,
  a_jour: 3,
}

export function libelleConstat(constat: ConstatDossier): string {
  switch (constat) {
    case 'sans_action':
      return 'Rien de prévu'
    case 'en_retard':
      return 'Action en retard'
    case 'sans_nouvelles':
      return `Sans échange depuis ${JOURS_SANS_NOUVELLES} jours`
    case 'a_jour':
      return 'À jour'
  }
}

/** Le libellé de l'étape d'un dossier, selon son pipeline. */
export function libelleEtapeDossier(dossier: Pick<DossierRevue, 'genre' | 'etape'>): string {
  const libelle =
    dossier.genre === 'vendeur'
      ? libelleEtape(dossier.etape)
      : dossier.genre === 'acquereur'
        ? libelleEtapeAcquereur(dossier.etape)
        : libelleEtapeTransaction(dossier.etape)
  return libelle ?? dossier.etape
}

/** L'adresse de la fiche d'un dossier. */
export function lienDossier(dossier: Pick<DossierRevue, 'genre' | 'id'>): string {
  if (dossier.genre === 'vendeur') return `/projets/vendeurs/${dossier.id}`
  if (dossier.genre === 'acquereur') return `/projets/acquereurs/${dossier.id}`
  return `/ventes/${dossier.id}`
}

/**
 * Les dossiers d'un pipeline dans l'ordre de la revue : ceux qui demandent un geste d'abord
 * (rien de prévu, en retard, sans nouvelles), puis les plus anciens dans leur étape.
 */
export function ordreRevue(
  dossiers: readonly DossierRevue[],
  genre: GenreDossierRevue,
  aujourdhui: string,
): DossierRevue[] {
  return dossiers
    .filter((d) => d.genre === genre)
    .sort(
      (a, b) =>
        GRAVITE[constatDossier(a, aujourdhui)] - GRAVITE[constatDossier(b, aujourdhui)] ||
        a.etapeLe.localeCompare(b.etapeLe) ||
        a.id.localeCompare(b.id),
    )
}

/** Combien de dossiers demandent un geste (tout sauf « à jour »). */
export function dossiersAReprendre(dossiers: readonly DossierRevue[], aujourdhui: string): number {
  return dossiers.filter((d) => constatDossier(d, aujourdhui) !== 'a_jour').length
}

/**
 * Les dossiers d'un pipeline, rangés comme l'étape Pipelines de la revue (étape H.15, maquette
 * t03) : ceux qui demandent un geste d'abord, puis ceux qui sont à jour, puis ceux déjà revus.
 */
export function groupesRevue(
  dossiers: readonly DossierRevue[],
  genre: GenreDossierRevue,
  vus: readonly string[],
  aujourdhui: string,
): { aGeste: DossierRevue[]; aJour: DossierRevue[]; revus: DossierRevue[] } {
  const ordre = ordreRevue(dossiers, genre, aujourdhui)
  const nonVus = ordre.filter((d) => !vus.includes(d.id))
  return {
    aGeste: nonVus.filter((d) => constatDossier(d, aujourdhui) !== 'a_jour'),
    aJour: nonVus.filter((d) => constatDossier(d, aujourdhui) === 'a_jour'),
    revus: ordre.filter((d) => vus.includes(d.id)),
  }
}

/**
 * Ce qui explique le constat, en quelques mots (maquette t03) : « dernier échange il y a 3
 * semaines », « prévue le 12 déc. », « prochaine action jeu. 17 déc. ».
 */
export function detailConstat(dossier: DossierRevue, aujourdhui: string): string {
  const echange =
    dossier.derniereActivite === null
      ? 'aucun échange noté'
      : `dernier échange ${depuisQuand(ecartJours(dossier.derniereActivite, aujourdhui))}`
  switch (constatDossier(dossier, aujourdhui)) {
    case 'sans_action':
    case 'sans_nouvelles':
      return echange
    case 'en_retard':
      return `prévue le ${formaterDateCourte(dossier.prochaineAction ?? aujourdhui, aujourdhui)}`
    case 'a_jour':
      return `prochaine action ${formaterJourCourt(dossier.prochaineAction ?? aujourdhui, aujourdhui)}`
  }
}

/** « 11 dossiers sur 19 passés en revue », « 1 dossier sur 4 passé en revue ». */
export function libelleAvancementRevue(vus: number, total: number): string {
  return `${vus} ${vus > 1 ? 'dossiers' : 'dossier'} sur ${total} ${vus > 1 ? 'passés' : 'passé'} en revue`
}

function estGenre(valeur: string | null): valeur is GenreDossierRevue {
  return PIPELINES_REVUE.some((p) => p.valeur === valeur)
}

/** Met en forme les lignes de `revue_dossiers` ; une ligne illisible est écartée. */
export function lireDossiersRevue(
  lignes: readonly {
    genre: string | null
    id: string | null
    titre: string | null
    personne: string | null
    contact_id: string | null
    etape: string | null
    etape_le: string | null
    derniere_activite: string | null
    prochaine_action: string | null
  }[],
): DossierRevue[] {
  return lignes.flatMap((l) =>
    !estGenre(l.genre) || l.id === null || l.etape === null || l.etape_le === null
      ? []
      : [
          {
            genre: l.genre,
            id: l.id,
            titre: l.titre === '' ? null : l.titre,
            personne: l.personne === '' ? null : l.personne,
            contactId: l.contact_id,
            etape: l.etape,
            etapeLe: l.etape_le,
            derniereActivite: l.derniere_activite,
            prochaineAction: l.prochaine_action,
          },
        ],
  )
}

// ---------------------------------------------------------------------------
// Créneaux de prospection
// ---------------------------------------------------------------------------

export type TypeCreneau = 'pige' | 'porte_a_porte' | 'boitage' | 'appels' | 'reseaux'

export const TYPES_CRENEAU: readonly { valeur: TypeCreneau; libelle: string }[] = [
  { valeur: 'pige', libelle: 'Pige' },
  { valeur: 'porte_a_porte', libelle: 'Porte-à-porte' },
  { valeur: 'boitage', libelle: 'Boitage' },
  { valeur: 'appels', libelle: 'Appels (sphère, anciens clients)' },
  { valeur: 'reseaux', libelle: 'Réseaux sociaux' },
]

export const DUREES_CRENEAU = [30, 60, 90, 120, 180] as const

export type Creneau = {
  /** Identifiant local, le temps de la saisie. */
  cle: string
  type: TypeCreneau
  /** Jour, dans la semaine suivante. */
  jour: string
  /** `HH:MM`. */
  heure: string
  /** Minutes. */
  duree: number
}

export function libelleTypeCreneau(type: TypeCreneau): string {
  return TYPES_CRENEAU.find((t) => t.valeur === type)?.libelle ?? type
}

/** Un nouveau créneau proposé : le lundi suivant (ou le jour après le dernier saisi), à 9 h 30, 2 h de pige. */
export function nouveauCreneau(creneaux: readonly Creneau[], jour: string, cle: string): Creneau {
  const { debut, fin } = semaineSuivante(jour)
  const dernier = creneaux[creneaux.length - 1]
  const lendemain = dernier === undefined ? debut : ajouterJours(dernier.jour, 1)
  // Le samedi et le dimanche ne sont pas proposés d'office : on revient au lundi.
  const propose = lendemain > fin || jourDeSemaine(lendemain) > 5 ? debut : lendemain
  return {
    cle,
    type: dernier?.type ?? 'pige',
    jour: propose,
    heure: dernier?.heure ?? '09:30',
    duree: dernier?.duree ?? 120,
  }
}

export type ErreurCreneau = { cle: string; message: string }

/**
 * Vérifie les créneaux saisis : un jour de la semaine suivante, une heure lisible, une fin le
 * jour même, et pas deux créneaux qui se chevauchent.
 */
export function verifierCreneaux(creneaux: readonly Creneau[], jour: string): ErreurCreneau[] {
  const { debut, fin } = semaineSuivante(jour)
  const erreurs: ErreurCreneau[] = []
  for (const c of creneaux) {
    if (!estDateValide(c.jour) || c.jour < debut || c.jour > fin) {
      erreurs.push({ cle: c.cle, message: 'Choisissez un jour de la semaine prochaine.' })
    } else if (!estHeureValide(c.heure)) {
      erreurs.push({ cle: c.cle, message: 'Heure illisible. Exemple : 09:30.' })
    } else if ((minutesDuJour(c.heure) ?? 0) + c.duree > 24 * 60) {
      erreurs.push({ cle: c.cle, message: 'Le créneau doit finir le jour même.' })
    }
  }
  if (erreurs.length > 0) return erreurs
  const tries = [...creneaux].sort(
    (a, b) => a.jour.localeCompare(b.jour) || a.heure.localeCompare(b.heure),
  )
  for (let i = 1; i < tries.length; i += 1) {
    const avant = tries[i - 1]
    const apres = tries[i]
    if (avant === undefined || apres === undefined || avant.jour !== apres.jour) continue
    const finAvant = (minutesDuJour(avant.heure) ?? 0) + avant.duree
    if ((minutesDuJour(apres.heure) ?? 0) < finAvant) {
      erreurs.push({ cle: apres.cle, message: 'Ce créneau chevauche le précédent.' })
    }
  }
  return erreurs
}

/** La tâche « Prospection » d'un créneau : un rendez-vous avec soi-même, dans l'agenda. */
export function tacheDeCreneau(creneau: Creneau, lundiRevue: string): ValeursTache {
  return {
    titre: `Prospection : ${libelleTypeCreneau(creneau.type)}`,
    motif: `Créneau bloqué pendant la revue de la semaine du ${lundiRevue.split('-').reverse().join('/')}.`,
    categorie: 'prospection',
    echeance: creneau.jour,
    heure: creneau.heure,
    duree: creneau.duree,
    lieu: '',
    priorite: 2,
    recurrence: null,
    recurrence_ancre: null,
    recurrence_rang: 0,
    contact_id: null,
    bien_id: null,
    projet_vendeur_id: null,
    projet_acquereur_id: null,
  }
}

/** Minutes de prospection bloquées par ces créneaux. */
export function minutesBloquees(creneaux: readonly Pick<Creneau, 'duree'>[]): number {
  return creneaux.reduce((total, c) => total + c.duree, 0)
}

// ---------------------------------------------------------------------------
// Tâche récurrente « Revue de la semaine »
// ---------------------------------------------------------------------------

export const TITRE_TACHE_REVUE = 'Revue de la semaine'

/** La tâche hebdomadaire qui ouvre la revue, le vendredi donné. */
export function tacheRevue(vendredi: string): ValeursTache & { revue_semaine: true } {
  return {
    titre: TITRE_TACHE_REVUE,
    motif:
      'Vingt minutes : chiffres de la semaine, pipelines, retards, hygiène, plan de prospection.',
    categorie: 'administratif',
    echeance: vendredi,
    heure: null,
    duree: null,
    lieu: '',
    priorite: 2,
    recurrence: 'semaine',
    recurrence_ancre: vendredi,
    recurrence_rang: 0,
    contact_id: null,
    bien_id: null,
    projet_vendeur_id: null,
    projet_acquereur_id: null,
    revue_semaine: true,
  }
}

// ---------------------------------------------------------------------------
// Brouillon de la revue, gardé dans le navigateur
// ---------------------------------------------------------------------------

/** La revue en cours : on peut la quitter (ouvrir une fiche) et la reprendre où on l'a laissée. */
export type BrouillonRevue = {
  semaine: string
  etape: EtapeRevue
  /** Dossiers passés en revue (identifiants). */
  vus: string[]
  plan: string
  note: string
  creneaux: Creneau[]
}

export const LONGUEURS_REVUE = { note: 5000, plan: 2000 } as const

export function brouillonRevueVide(semaine: string): BrouillonRevue {
  return { semaine, etape: 'chiffres', vus: [], plan: '', note: '', creneaux: [] }
}

function lireCreneau(valeur: unknown): Creneau | null {
  if (typeof valeur !== 'object' || valeur === null) return null
  const c = valeur as Record<string, unknown>
  const type = TYPES_CRENEAU.find((t) => t.valeur === c.type)?.valeur
  if (
    typeof c.cle !== 'string' ||
    type === undefined ||
    typeof c.jour !== 'string' ||
    typeof c.heure !== 'string' ||
    typeof c.duree !== 'number' ||
    !Number.isInteger(c.duree) ||
    c.duree < 1 ||
    c.duree > 1440
  ) {
    return null
  }
  return { cle: c.cle, type, jour: c.jour, heure: c.heure, duree: c.duree }
}

/**
 * Relit un brouillon mis en mémoire. Celui d'une autre semaine est oublié : chaque revue
 * repart de zéro. Tout ce qui est illisible est ignoré.
 */
export function lireBrouillonRevue(memoire: string | null, semaine: string): BrouillonRevue {
  const vide = brouillonRevueVide(semaine)
  if (memoire === null) return vide
  let lu: unknown
  try {
    lu = JSON.parse(memoire)
  } catch {
    return vide
  }
  if (typeof lu !== 'object' || lu === null) return vide
  const b = lu as Record<string, unknown>
  if (b.semaine !== semaine) return vide
  return {
    semaine,
    etape: estEtape(b.etape) ? b.etape : 'chiffres',
    vus: Array.isArray(b.vus) ? b.vus.filter((v): v is string => typeof v === 'string') : [],
    plan: typeof b.plan === 'string' ? b.plan.slice(0, LONGUEURS_REVUE.plan) : '',
    note: typeof b.note === 'string' ? b.note.slice(0, LONGUEURS_REVUE.note) : '',
    creneaux: Array.isArray(b.creneaux)
      ? b.creneaux.map(lireCreneau).filter((c): c is Creneau => c !== null)
      : [],
  }
}

const CLE_MEMOIRE = 'immocrm.revue'

export function brouillonRevueMemorise(semaine: string): BrouillonRevue {
  try {
    return lireBrouillonRevue(window.localStorage.getItem(CLE_MEMOIRE), semaine)
  } catch {
    // Mémoire du navigateur indisponible : la revue se fait d'une traite.
    return brouillonRevueVide(semaine)
  }
}

export function memoriserBrouillonRevue(brouillon: BrouillonRevue | null): void {
  try {
    if (brouillon === null) window.localStorage.removeItem(CLE_MEMOIRE)
    else window.localStorage.setItem(CLE_MEMOIRE, JSON.stringify(brouillon))
  } catch {
    // Sans mémoire, la revue n'est simplement pas reprise.
  }
}

// ---------------------------------------------------------------------------
// Revues passées
// ---------------------------------------------------------------------------

/** « Semaine 50 » et « 7 déc. – 13 déc. » : le titre et la période d'une revue (son lundi). */
export function periodeRevue(
  semaine: string,
  aujourdhui: string,
): { titre: string; periode: string } {
  if (!estDateValide(semaine)) return { titre: 'Semaine inconnue', periode: '' }
  const dimanche = ajouterJours(semaine, 6)
  return {
    titre: `Semaine ${numeroSemaine(semaine)}`,
    periode: `${formaterDateCourte(semaine, aujourdhui)} – ${formaterDateCourte(dimanche, aujourdhui)}`,
  }
}

/** « Aucun créneau bloqué », « 1 créneau de prospection bloqué », « 3 créneaux… bloqués ». */
export function libelleCreneauxRevue(creneaux: number): string {
  if (creneaux <= 0) return 'Aucun créneau de prospection bloqué'
  return `${accorder(creneaux, 'créneau', 'créneaux')} de prospection ${creneaux > 1 ? 'bloqués' : 'bloqué'}`
}

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

export type Revue = Ligne<'revues'>

export async function lireDossiersDeRevue(
  client: SupabaseClient,
): Promise<Resultat<DossierRevue[]>> {
  const resultat = await appeler(client, 'revue_dossiers')
  if (!resultat.ok) return resultat
  // Les types générés disent chaque colonne remplie ; la base en laisse vides.
  const lignes: {
    genre: string | null
    id: string | null
    titre: string | null
    personne: string | null
    contact_id: string | null
    etape: string | null
    etape_le: string | null
    derniere_activite: string | null
    prochaine_action: string | null
  }[] = resultat.donnees
  return { ok: true, donnees: lireDossiersRevue(lignes) }
}

/** Les dernières revues terminées, la plus récente d'abord. */
export async function lireDernieresRevues(
  client: SupabaseClient,
  nombre = 4,
): Promise<Resultat<Revue[]>> {
  const page = await listerPage(client, 'revues', {
    tri: [{ colonne: 'semaine', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: nombre,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Nombre de revues passées lues à la fois. */
export const TAILLE_PAGE_REVUES = 20

/** Une page des revues passées, la plus récente d'abord. */
export function lirePageRevues(
  client: SupabaseClient,
  debut: number,
  compter: boolean,
  taille = TAILLE_PAGE_REVUES,
): Promise<Resultat<PageLignes<Revue>>> {
  return listerPage(client, 'revues', {
    tri: [{ colonne: 'semaine', croissant: false }, { colonne: 'id' }],
    debut,
    taille,
    compter,
  })
}

/** La tâche « Revue de la semaine » à faire, s'il y en a une. */
export async function lireTacheRevue(client: SupabaseClient): Promise<Resultat<Tache | null>> {
  const page = await listerPage(client, 'taches', {
    filtres: [
      { colonne: 'revue_semaine', genre: 'egal', valeur: 'true' },
      { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
    ],
    tri: [{ colonne: 'echeance' }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes[0] ?? null } : page
}

/** Les créneaux de prospection déjà bloqués sur une semaine (tâches à faire, avec une heure). */
export async function lireCreneauxBloques(
  client: SupabaseClient,
  semaine: { debut: string; fin: string },
): Promise<Resultat<Tache[]>> {
  const page = await listerPage(client, 'taches', {
    filtres: [
      { colonne: 'categorie', genre: 'egal', valeur: 'prospection' },
      { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
      { colonne: 'heure', genre: 'nonVide' },
      { colonne: 'echeance', genre: 'min', valeur: semaine.debut },
      { colonne: 'echeance', genre: 'max', valeur: semaine.fin },
    ],
    tri: [{ colonne: 'echeance' }, { colonne: 'heure' }, { colonne: 'id' }],
    debut: 0,
    taille: 50,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Les jours de la semaine, en abrégé, pour les créneaux d'une revue passée (« Lun. »). */
const JOURS_ABREGES = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'] as const

/**
 * La semaine de la revue qui a bloqué un créneau, lue dans le motif de sa tâche (« Créneau
 * bloqué pendant la revue de la semaine du 07/12/2026. ») ; `null` si le motif ne le dit pas.
 */
export function semaineDuCreneau(motif: string): string | null {
  const lu = /revue de la semaine du (\d{2})\/(\d{2})\/(\d{4})/.exec(motif)
  if (lu === null) return null
  const [, jour, mois, annee] = lu
  const date = `${annee}-${mois}-${jour}`
  return estDateValide(date) ? date : null
}

/** « Lun. 9 h · Pige 1 h » : un créneau bloqué, tel que le montre une revue passée (t04). */
export function libelleCreneauBloque(
  tache: Pick<Tache, 'titre' | 'echeance' | 'heure' | 'duree'>,
): string {
  const jour = JOURS_ABREGES[jourDeSemaine(tache.echeance) - 1] ?? ''
  const type = tache.titre
    .replace(/^Prospection : /, '')
    .replace(/ \(.*\)$/, '')
    .trim()
  const duree = tache.duree === null ? '' : ` ${formaterDuree(tache.duree)}`
  return `${jour} ${formaterHeure(tache.heure)} · ${type}${duree}`
}

/**
 * Les créneaux bloqués par chaque revue (étape H.15, maquette t04), rangés par semaine de
 * revue et dans l'ordre de l'agenda. Seules les tâches dont le motif nomme la revue comptent.
 */
export function creneauxParRevue(
  taches: readonly Pick<Tache, 'titre' | 'motif' | 'echeance' | 'heure' | 'duree'>[],
): Map<string, string[]> {
  const parSemaine = new Map<string, string[]>()
  const triees = [...taches].sort(
    (a, b) => a.echeance.localeCompare(b.echeance) || (a.heure ?? '').localeCompare(b.heure ?? ''),
  )
  for (const tache of triees) {
    const semaine = semaineDuCreneau(tache.motif)
    if (semaine === null) continue
    parSemaine.set(semaine, [...(parSemaine.get(semaine) ?? []), libelleCreneauBloque(tache)])
  }
  return parSemaine
}

/**
 * Les créneaux de prospection (faits ou à faire, pas les annulés) des semaines qui suivent ces
 * revues : une lecture pour toute une page de revues passées.
 */
export async function lireCreneauxDesRevues(
  client: SupabaseClient,
  semaines: readonly string[],
): Promise<Resultat<Tache[]>> {
  const triees = [...semaines].sort()
  const premiere = triees[0]
  const derniere = triees.at(-1)
  if (premiere === undefined || derniere === undefined) return { ok: true, donnees: [] }
  const page = await listerPage(client, 'taches', {
    filtres: [
      { colonne: 'categorie', genre: 'egal', valeur: 'prospection' },
      { colonne: 'etat', genre: 'parmi', valeur: ['a_faire', 'faite'] },
      { colonne: 'heure', genre: 'nonVide' },
      { colonne: 'echeance', genre: 'min', valeur: premiere },
      { colonne: 'echeance', genre: 'max', valeur: ajouterJours(derniere, 13) },
    ],
    tri: [{ colonne: 'echeance' }, { colonne: 'heure' }, { colonne: 'id' }],
    debut: 0,
    taille: 500,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Crée la tâche hebdomadaire « Revue de la semaine », au vendredi donné. */
export function creerTacheRevue(client: SupabaseClient, vendredi: string) {
  return creer(client, 'taches', tacheRevue(vendredi))
}

/** Les chiffres figés avec une revue (`revues.chiffres`, étape J.6) : des nombres, aucun texte. */
export type ChiffresRevue = {
  effort: Record<CleIndicateur, number>
  /** L'objectif de la semaine à ce moment-là ; `null` : aucun objectif fixé. */
  objectifs: ObjectifsEffort
  hygiene: Record<CleHygiene, number>
}

/**
 * Les chiffres affichés pendant la revue de la semaine du `lundi`, prêts à être figés avec
 * elle. `null` si une partie n'a pas pu être lue ou date d'une autre semaine : on ne fige pas
 * un relevé incomplet. `objectifs` : `null` si leur lecture a échoué, `SANS_OBJECTIF` si aucun
 * n'est fixé.
 */
export function chiffresDeRevue(
  lundi: string,
  semaine: SemaineEffort | null,
  objectifs: ObjectifsEffort | null,
  compteurs: readonly CompteurHygiene[] | null,
): ChiffresRevue | null {
  if (semaine === null || semaine.semaine !== lundi || objectifs === null) return null
  const hygiene = compteurs === null ? null : nombresHygiene(compteurs)
  if (hygiene === null) return null
  return {
    effort: {
      appels: semaine.appels,
      portes: semaine.portes,
      contacts: semaine.contacts,
      estimations: semaine.estimations,
    },
    objectifs,
    hygiene,
  }
}

/**
 * Enregistre la revue terminée de la semaine (la refaire la même semaine la met à jour, ses
 * chiffres compris). Sans chiffres (`null`), ceux déjà figés restent.
 */
export function enregistrerRevue(
  client: SupabaseClient,
  valeurs: {
    semaine: string
    note: string
    plan: string
    creneaux: number
    chiffres: ChiffresRevue | null
  },
): Promise<Resultat<Revue>> {
  return enregistrerUnique(
    client,
    'revues',
    {
      semaine: valeurs.semaine,
      note: valeurs.note.trim().slice(0, LONGUEURS_REVUE.note),
      plan_prospection: valeurs.plan.trim().slice(0, LONGUEURS_REVUE.plan),
      creneaux: Math.min(100, Math.max(0, valeurs.creneaux)),
      terminee_le: new Date().toISOString(),
      ...(valeurs.chiffres === null ? {} : { chiffres: valeurs.chiffres }),
    },
    ['user_id', 'semaine'],
  )
}
