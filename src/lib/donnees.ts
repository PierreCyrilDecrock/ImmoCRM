import type { SupabaseClient } from '@supabase/supabase-js'
import { erreurDonnees, traduireErreurDonnees, type ErreurDonnees } from './erreurs-donnees'
import type { Database } from './types-base'

/**
 * Couche d'accès aux données, commune à tous les domaines (contacts, biens, tâches…).
 *
 * Chaque fonction renvoie un `Resultat` : soit les données, soit une erreur dont le message
 * est déjà en français. Aucune ne lève d'erreur. Les conventions des tables sont décrites
 * dans docs/donnees.md.
 */

type TablesBase = Database['public']['Tables']

/** Nom d'une table de la base. */
export type NomTable = keyof TablesBase

/** Une ligne d'une table, telle qu'elle est lue. */
export type Ligne<T extends NomTable> = TablesBase[T]['Row']

/** Colonnes remplies par la base : l'application ne les envoie jamais. */
type ColonnesGerees = 'id' | 'user_id' | 'created_at' | 'updated_at' | 'archived_at'

/** Valeurs à fournir pour créer une ligne. */
export type Creation<T extends NomTable> = Omit<TablesBase[T]['Insert'], ColonnesGerees>

/** Valeurs modifiables d'une ligne (toutes facultatives). */
export type Modification<T extends NomTable> = Omit<TablesBase[T]['Update'], ColonnesGerees>

/** Tables qui possèdent la colonne `archived_at`, donc que l'on peut archiver. */
export type TableArchivable = {
  [T in NomTable]: 'archived_at' extends keyof Ligne<T> ? T : never
}[NomTable]

/**
 * Toutes les tables de la base. À compléter à chaque migration qui crée une table
 * (TypeScript signale un oubli). `archivable` : la table a une colonne `archived_at`.
 */
export const TABLES: Record<NomTable, { archivable: boolean }> = {
  activites: { archivable: true },
  alertes_reportees: { archivable: false },
  agenda_flux: { archivable: false },
  annonces_pige: { archivable: true },
  appels_sans_accord: { archivable: true },
  biens: { archivable: true },
  biens_photos: { archivable: false },
  biens_prix: { archivable: true },
  biens_proposes: { archivable: true },
  biens_proprietaires: { archivable: true },
  campagnes: { archivable: true },
  checklists_modeles: { archivable: true },
  contacts: { archivable: true },
  depenses: { archivable: true },
  echeances_pro: { archivable: true },
  formations: { archivable: true },
  // Écrite par la base seule (déclencheurs) : l'application la lit.
  historique: { archivable: false },
  mandats: { archivable: true },
  mandats_avenants: { archivable: true },
  mandats_checklist: { archivable: true },
  mandats_comptes_rendus: { archivable: true },
  modeles_messages: { archivable: true },
  objectifs: { archivable: false },
  offres: { archivable: true },
  // Un tour suit son offre : il ne s'archive pas seul.
  offres_tours: { archivable: false },
  // Une photo des chiffres ne se modifie ni ne s'archive : lecture et ajout seulement.
  photos_chiffres: { archivable: false },
  priorites_du_jour: { archivable: false },
  projets_acquereurs: { archivable: true },
  projets_vendeurs: { archivable: true },
  reglages: { archivable: false },
  revues: { archivable: true },
  taches: { archivable: true },
  transactions: { archivable: true },
  transactions_echeances: { archivable: true },
  transactions_pieces: { archivable: true },
  trajets: { archivable: true },
  // Appartenance calculée par la base (déclencheurs) : l'application ne l'écrit jamais.
  zone_biens: { archivable: false },
  zones: { archivable: true },
}

/** Résultat d'un accès aux données : les données, ou une erreur expliquée en français. */
export type Resultat<D> = { ok: true; donnees: D } | { ok: false; erreur: ErreurDonnees }

export type OptionsListe<T extends NomTable> = {
  /** `sans` (par défaut) : lignes actives ; `avec` : toutes ; `seulement` : les archivées. */
  archives?: 'sans' | 'avec' | 'seulement'
  /** Colonne de tri. Par défaut : les plus récentes d'abord. */
  tri?: { colonne: keyof Ligne<T> & string; croissant?: boolean }
  /** Nombre maximal de lignes. */
  limite?: number
}

/** Condition appliquée par la base lors d'une lecture par page. */
export type Filtre<T extends NomTable> = { colonne: keyof Ligne<T> & string } & (
  | { genre: 'egal'; valeur: string }
  /** Le texte de la colonne contient ce texte (sans caractère joker). */
  | { genre: 'contient'; valeur: string }
  /** La colonne, un tableau, comprend toutes ces valeurs. */
  | { genre: 'comprend'; valeur: string[] }
  /** La colonne vaut l'une de ces valeurs (liste d'identifiants, par exemple). */
  | { genre: 'parmi'; valeur: string[] }
  /** La colonne vaut au moins / au plus cette valeur : un nombre, ou une date `AAAA-MM-JJ`. */
  | { genre: 'min'; valeur: number | string }
  | { genre: 'max'; valeur: number | string }
  /** La colonne est vide (`null`). */
  | { genre: 'vide' }
  /** La colonne a une valeur (pas `null`). */
  | { genre: 'nonVide' }
)

export type OptionsPage<T extends NomTable> = {
  archives?: 'sans' | 'avec' | 'seulement'
  /** Conditions à remplir toutes à la fois. */
  filtres?: readonly Filtre<T>[]
  /** Colonnes de tri, dans l'ordre. La dernière doit départager toutes les lignes (`id`). */
  tri: readonly { colonne: keyof Ligne<T> & string; croissant?: boolean }[]
  /** Rang de la première ligne voulue (0 pour le début). */
  debut: number
  /** Nombre de lignes voulues. */
  taille: number
  /** Demande aussi le nombre total de lignes qui remplissent les conditions. */
  compter?: boolean
}

/** Une page de lignes ; `total` n'est connu que s'il a été demandé. */
export type PageLignes<L> = { lignes: L[]; total: number | null }

type FonctionsBase = Database['public']['Functions']

/** Nom d'une fonction de la base, appelable par l'application. */
export type NomFonction = keyof FonctionsBase

/**
 * Toutes les fonctions de la base. À compléter à chaque migration qui en crée une
 * (TypeScript signale un oubli). `ecrit` : la fonction modifie des lignes ; son appel compte
 * alors comme une écriture (voir « Écritures en cours » plus bas).
 */
export const FONCTIONS: Record<NomFonction, { ecrit: boolean }> = {
  accepter_offre: { ecrit: true },
  acquereurs_correspondants: { ecrit: false },
  anonymiser_contact: { ecrit: true },
  automatisation_active: { ecrit: false },
  automatisation_delai: { ecrit: false },
  automatisations_lisibles: { ecrit: false },
  contour_valide: { ecrit: false },
  automatiser_acte: { ecrit: true },
  automatiser_estimation: { ecrit: true },
  automatiser_visite: { ecrit: true },
  biens_correspondants: { ecrit: false },
  carte_biens: { ecrit: false },
  cle_voie: { ecrit: false },
  boucler_tache: { ecrit: true },
  campagnes_bilan: { ecrit: false },
  changer_prix_bien: { ecrit: true },
  changer_temperature_echange: { ecrit: true },
  creer_tache_automatique: { ecrit: true },
  cloturer_tache: { ecrit: true },
  contact_ventes: { ecrit: false },
  pige_noter_appel: { ecrit: true },
  couper_flux_agenda: { ecrit: true },
  decouper_adresse: { ecrit: false },
  demandes_entrantes_delais: { ecrit: false },
  dernieres_activites: { ecrit: false },
  dimanche_de_paques: { ecrit: false },
  doublons_contact: { ecrit: false },
  effacer_textes_contact: { ecrit: true },
  effort_hebdomadaire: { ecrit: false },
  envoyer_compte_rendu_vendeur: { ecrit: true },
  espace_photos: { ecrit: false },
  est_jour_non_ouvre: { ecrit: false },
  etiquettes_contacts: { ecrit: false },
  fiches_inactives: { ecrit: false },
  fin_retractation_mandat: { ecrit: false },
  // Réservée à la fonction Supabase « agenda » : l'application ne l'appelle jamais.
  flux_agenda: { ecrit: true },
  fusionner_contacts: { ecrit: true },
  generer_checklist_mandat: { ecrit: true },
  generer_echeancier_transaction: { ecrit: true },
  generer_pieces_transaction: { ecrit: true },
  initialiser_modeles_checklists: { ecrit: true },
  initialiser_modeles_messages: { ecrit: true },
  jour_ouvrable: { ecrit: false },
  mandats_a_echeance: { ecrit: false },
  mandats_checklist_en_retard: { ecrit: false },
  mandats_sans_nouvelles: { ecrit: false },
  manques_annonce: { ecrit: false },
  modeles_messages_conseilles: { ecrit: false },
  modele_checklist_conseille: { ecrit: false },
  modele_pieces_transaction: { ecrit: false },
  motif_echeance_transaction: { ecrit: false },
  normaliser_recherche: { ecrit: false },
  objectifs_donnees_reelles: { ecrit: false },
  ordonner_photos_bien: { ecrit: true },
  piece_concerne_vente: { ecrit: false },
  pilotage_dossiers: { ecrit: false },
  planifier_compte_rendu_vendeur: { ecrit: true },
  planifier_tache_checklist: { ecrit: true },
  planifier_tache_echeance: { ecrit: true },
  planifier_visite: { ecrit: true },
  point_dans_contour: { ecrit: false },
  projets_sans_activite: { ecrit: false },
  proposer_bien_correspondant: { ecrit: true },
  rapprochement_marge: { ecrit: false },
  rapprochement_score: { ecrit: false },
  rapprochements_nouveaux: { ecrit: false },
  recommandations: { ecrit: false },
  regenerer_jeton_agenda: { ecrit: true },
  regle_automatisation_connue: { ecrit: false },
  retablir_modele_checklist: { ecrit: true },
  retablir_modele_message: { ecrit: true },
  // Réservée aux déclencheurs (tâche « Qualifier la demande ») : l'application ne l'appelle pas.
  retirer_tache_qualification: { ecrit: true },
  revue_dossiers: { ecrit: false },
  // Réservée au rattachement d'un bien à sa rue (déclencheur) : l'application ne l'appelle pas.
  rue_de_l_adresse: { ecrit: true },
  // Réservées aux déclencheurs (appartenance des biens aux zones dessinées) : l'application ne les appelle pas.
  recalculer_bien: { ecrit: true },
  recalculer_zone: { ecrit: true },
  segments_se_touchent: { ecrit: false },
  sortir_projet_acquereur: { ecrit: true },
  signer_mandat: { ecrit: true },
  sortir_projet_vendeur: { ecrit: true },
  sources_prospection: { ecrit: false },
  supprimer_contact_definitivement: { ecrit: true },
  transactions_echeances_proches: { ecrit: false },
  usage_supabase: { ecrit: false },
  vendeurs_sans_compte_rendu: { ecrit: false },
  vider_donnees_test: { ecrit: true },
  zone_apercu: { ecrit: false },
  zone_rue_biens: { ecrit: false },
  zone_rues: { ecrit: false },
  zones_synthese: { ecrit: false },
}

// ---------------------------------------------------------------------------
// Écritures en cours
// ---------------------------------------------------------------------------

/**
 * Nombre d'écritures envoyées à la base et pas encore revenues. La colonne de navigation
 * s'en sert pour afficher « Enregistrement… » ; la pastille des tâches en retard se relit
 * quand il retombe à zéro.
 */
let ecrituresEnCours = 0
const suiveursEcritures = new Set<() => void>()

function prevenirSuiveurs() {
  suiveursEcritures.forEach((prevenir) => prevenir())
}

/** Nombre d'écritures en cours, à l'instant. */
export function nombreEcrituresEnCours(): number {
  return ecrituresEnCours
}

/**
 * Prévient à chaque écriture qui commence ou se termine (réussie ou non).
 * Renvoie la fonction qui arrête le suivi.
 */
export function suivreEcritures(prevenir: () => void): () => void {
  suiveursEcritures.add(prevenir)
  return () => {
    suiveursEcritures.delete(prevenir)
  }
}

/** Compte un travail d'écriture (base ou fichiers) le temps qu'il dure. */
export async function pendantEcriture<D>(travail: () => PromiseLike<D>): Promise<D> {
  ecrituresEnCours += 1
  prevenirSuiveurs()
  try {
    return await travail()
  } finally {
    ecrituresEnCours -= 1
    prevenirSuiveurs()
  }
}

type Reponse = {
  data: unknown
  error: { code?: string; message?: string } | null
  status?: number
  count?: number | null
}

// ---------------------------------------------------------------------------
// Lectures impossibles
// ---------------------------------------------------------------------------

// Une lecture a échoué faute de réseau : l'écran affiché est peut-être resté sur cette erreur.
let lectureImpossible = false

/** Vrai si une lecture a échoué faute de réseau depuis le dernier oubli. */
export function uneLectureAEchoue(): boolean {
  return lectureImpossible
}

/** À appeler quand l'écran est recréé ou quitté : ses erreurs n'y sont plus. */
export function oublierLectureImpossible(): void {
  lectureImpossible = false
}

/** L'erreur « pas de réseau », en retenant qu'il s'agissait d'une lecture. */
function erreurReseau() {
  // Une écriture ratée laisse la saisie à l'écran : la relire la ferait perdre.
  if (ecrituresEnCours === 0) lectureImpossible = true
  return erreurDonnees('reseau')
}

/** Attend une requête et range sa réponse dans un `Resultat`, sans jamais lever d'erreur. */
async function executer<D>(requete: PromiseLike<Reponse>, ligneAttendue: boolean) {
  let reponse: Reponse
  try {
    reponse = await requete
  } catch {
    return { ok: false, erreur: erreurReseau() } satisfies Resultat<D>
  }
  if (reponse.error !== null) {
    let erreur = traduireErreurDonnees({ ...reponse.error, status: reponse.status })
    if (erreur.genre === 'reseau') erreur = erreurReseau()
    return { ok: false, erreur } satisfies Resultat<D>
  }
  // Aucune ligne renvoyée : l'identifiant n'existe pas, ou appartient à un autre compte.
  if (ligneAttendue && reponse.data === null) {
    return { ok: false, erreur: erreurDonnees('introuvable') } satisfies Resultat<D>
  }
  // La forme des données est garantie par les types générés depuis le schéma.
  return { ok: true, donnees: reponse.data as D } satisfies Resultat<D>
}

/** Supabase ne renvoie jamais plus de lignes que cela par demande, quoi qu'on lui demande. */
export const LIGNES_PAR_LECTURE = 1000

/**
 * Lit les lignes `debut` à `debut + taille - 1` en autant de demandes qu'il le faut. Sans cela,
 * une liste de plus de 1 000 lignes serait coupée sans rien dire.
 */
async function lireParTranches<L>(
  debut: number,
  taille: number,
  lireTranche: (de: number, a: number) => Promise<Resultat<L[]>>,
): Promise<Resultat<L[]>> {
  const lignes: L[] = []
  while (lignes.length < taille) {
    const demande = Math.min(LIGNES_PAR_LECTURE, taille - lignes.length)
    const de = debut + lignes.length
    const tranche = await lireTranche(de, de + demande - 1)
    if (!tranche.ok) return tranche
    const lues: L[] = Array.isArray(tranche.donnees) ? tranche.donnees : []
    lignes.push(...lues)
    if (lues.length < demande) break
  }
  return { ok: true, donnees: lignes }
}

/** Lit les lignes d'une table. Les lignes archivées sont écartées, sauf demande contraire. */
export function lister<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  options: OptionsListe<T> = {},
): Promise<Resultat<Ligne<T>[]>> {
  const { archives = 'sans', tri, limite } = options
  const preparer = () => {
    let requete = client.from(table).select('*')
    if (TABLES[table].archivable) {
      if (archives === 'sans') requete = requete.is('archived_at', null)
      if (archives === 'seulement') requete = requete.not('archived_at', 'is', null)
    }
    return requete.order(tri?.colonne ?? 'created_at', { ascending: tri?.croissant ?? false })
  }
  if (limite === undefined) return executer<Ligne<T>[]>(preparer(), false)
  if (limite <= LIGNES_PAR_LECTURE) return executer<Ligne<T>[]>(preparer().limit(limite), false)
  // L'identifiant départage les ex aequo : aucune ligne n'est sautée d'une tranche à l'autre.
  return lireParTranches(0, limite, (de, a) =>
    executer<Ligne<T>[]>(preparer().order('id', { ascending: true }).range(de, a), false),
  )
}

/**
 * Prépare une lecture filtrée : les lignes actives (ou archivées, selon `archives`) qui
 * remplissent toutes les conditions. `compte` : la base compte aussi les lignes ;
 * `'seul'` : elle ne renvoie que ce nombre, sans aucune ligne (lecture légère).
 */
function requeteFiltree<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  archives: 'sans' | 'avec' | 'seulement',
  filtres: readonly Filtre<T>[],
  compte: 'non' | 'avec' | 'seul',
  colonnes = '*',
) {
  let requete =
    compte === 'seul'
      ? client.from(table).select('id', { count: 'exact', head: true })
      : compte === 'avec'
        ? client.from(table).select(colonnes, { count: 'exact' })
        : client.from(table).select(colonnes)
  if (TABLES[table].archivable) {
    if (archives === 'sans') requete = requete.is('archived_at', null)
    if (archives === 'seulement') requete = requete.not('archived_at', 'is', null)
  }
  for (const filtre of filtres) {
    // Le nom de colonne est déjà vérifié par le type `Filtre`.
    const colonne: string = filtre.colonne
    if (filtre.genre === 'egal') requete = requete.eq(colonne, filtre.valeur)
    if (filtre.genre === 'contient') requete = requete.like(colonne, `%${filtre.valeur}%`)
    if (filtre.genre === 'parmi') requete = requete.in(colonne, filtre.valeur)
    if (filtre.genre === 'min') requete = requete.gte(colonne, filtre.valeur)
    if (filtre.genre === 'max') requete = requete.lte(colonne, filtre.valeur)
    if (filtre.genre === 'vide') requete = requete.is(colonne, null)
    if (filtre.genre === 'nonVide') requete = requete.not(colonne, 'is', null)
    if (filtre.genre === 'comprend') {
      // Entre guillemets : une valeur peut contenir une espace ou une virgule (étiquette libre).
      const valeurs = filtre.valeur.map((valeur) => `"${valeur.replace(/(["\\])/g, '\\$1')}"`)
      requete = requete.contains(colonne, valeurs)
    }
  }
  return requete
}

/**
 * Lit une page de lignes, filtrées et triées par la base : jamais toute la table.
 * À utiliser pour toute liste qui peut grossir (contacts, biens…).
 */
export async function listerPage<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  options: OptionsPage<T>,
): Promise<Resultat<PageLignes<Ligne<T>>>> {
  const { archives = 'sans', filtres = [], tri, debut, taille, compter = false } = options
  let total: number | null = null
  const resultat = await lireParTranches(debut, taille, (de, a) => {
    let requete = requeteFiltree(client, table, archives, filtres, compter ? 'avec' : 'non')
    for (const { colonne, croissant = true } of tri) {
      requete = requete.order(colonne, { ascending: croissant })
    }
    const requetePage: PromiseLike<Reponse> = requete.range(de, a)
    return executer<Ligne<T>[]>(
      requetePage.then((reponse) => {
        total ??= reponse.count ?? null
        return reponse
      }),
      false,
    )
  })
  if (!resultat.ok) return resultat
  return { ok: true, donnees: { lignes: resultat.donnees, total } }
}

/**
 * Lit une seule colonne des lignes qui remplissent les conditions, au plus `limite` lignes
 * (1 000 au plus : la limite de Supabase). Une requête légère, pour compter des valeurs sans
 * lire des lignes entières (les types des activités d'une fiche, par exemple). Une valeur
 * vide (`null`) est écartée.
 */
export async function listerValeurs<T extends NomTable, C extends keyof Ligne<T> & string>(
  client: SupabaseClient,
  table: T,
  colonne: C,
  options: {
    filtres?: readonly Filtre<T>[]
    tri: readonly { colonne: keyof Ligne<T> & string; croissant?: boolean }[]
    limite: number
  },
): Promise<Resultat<NonNullable<Ligne<T>[C]>[]>> {
  const { filtres = [], tri, limite } = options
  let requete = requeteFiltree(client, table, 'sans', filtres, 'non', colonne)
  for (const { colonne: triee, croissant = true } of tri) {
    requete = requete.order(triee, { ascending: croissant })
  }
  const resultat = await executer<Partial<Ligne<T>>[]>(requete.limit(Math.min(limite, 1000)), false)
  if (!resultat.ok) return resultat
  const valeurs: NonNullable<Ligne<T>[C]>[] = []
  for (const ligne of resultat.donnees) {
    const valeur = ligne[colonne]
    if (valeur !== undefined && valeur !== null) valeurs.push(valeur)
  }
  return { ok: true, donnees: valeurs }
}

/**
 * Lit quelques colonnes de toutes les lignes qui remplissent les conditions. Pour un calcul qui
 * parcourt une table entière (les durées des projets) sans charger ses textes.
 */
export async function listerColonnes<T extends NomTable, C extends keyof Ligne<T> & string>(
  client: SupabaseClient,
  table: T,
  colonnes: readonly C[],
  options: {
    archives?: 'sans' | 'avec' | 'seulement'
    filtres?: readonly Filtre<T>[]
    tri: readonly { colonne: keyof Ligne<T> & string; croissant?: boolean }[]
  },
): Promise<Resultat<Pick<Ligne<T>, C>[]>> {
  const { archives = 'sans', filtres = [], tri } = options
  return lireParTranches(0, Number.MAX_SAFE_INTEGER, (de, a) => {
    let requete = requeteFiltree(client, table, archives, filtres, 'non', colonnes.join(','))
    for (const { colonne, croissant = true } of tri) {
      requete = requete.order(colonne, { ascending: croissant })
    }
    return executer<Pick<Ligne<T>, C>[]>(requete.range(de, a), false)
  })
}

/**
 * Compte les lignes qui remplissent les conditions, sans en lire aucune : une seule requête,
 * légère (le compteur des tâches en retard, par exemple).
 */
export function compter<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  options: { archives?: 'sans' | 'avec' | 'seulement'; filtres?: readonly Filtre<T>[] } = {},
): Promise<Resultat<number>> {
  const { archives = 'sans', filtres = [] } = options
  const requete: PromiseLike<Reponse> = requeteFiltree(client, table, archives, filtres, 'seul')
  return executer<number>(
    requete.then((reponse) => ({ ...reponse, data: reponse.count ?? 0 })),
    false,
  )
}

/**
 * Appelle une fonction de la base (recherche de doublons, fusion…). Elle s'exécute avec
 * les droits du compte connecté : les règles d'accès par ligne s'appliquent.
 */
export function appeler<F extends NomFonction>(
  client: SupabaseClient,
  fonction: F,
  parametres?: FonctionsBase[F]['Args'],
): Promise<Resultat<FonctionsBase[F]['Returns']>> {
  const appel = () =>
    executer<FonctionsBase[F]['Returns']>(client.rpc(fonction, parametres ?? {}), false)
  return FONCTIONS[fonction].ecrit ? pendantEcriture(appel) : appel()
}

/** Les fonctions de la base qui renvoient des lignes. */
type FonctionLignes = {
  [F in NomFonction]: FonctionsBase[F]['Returns'] extends readonly unknown[] ? F : never
}[NomFonction]

/**
 * Comme `appeler`, pour une fonction de lecture qui peut renvoyer plus de 1 000 lignes.
 * `ordre` : des colonnes du résultat qui fixent l'ordre d'une demande à l'autre.
 */
export function appelerTout<F extends FonctionLignes>(
  client: SupabaseClient,
  fonction: F,
  parametres: FonctionsBase[F]['Args'] | undefined,
  ordre: readonly string[],
): Promise<Resultat<FonctionsBase[F]['Returns']>> {
  type Ligne = Extract<FonctionsBase[F]['Returns'], readonly unknown[]>[number]
  return lireParTranches<Ligne>(0, Number.MAX_SAFE_INTEGER, (de, a) => {
    let requete = client.rpc(fonction, parametres ?? {})
    for (const colonne of ordre) requete = requete.order(colonne)
    return executer<Ligne[]>(requete.range(de, a), false)
  }) as Promise<Resultat<FonctionsBase[F]['Returns']>>
}

/**
 * Tables dont une ligne peut être supprimée pour de bon. Exception à la règle « rien ne se
 * supprime » : une photo libère ainsi la place qu'elle occupe (voir docs/donnees.md).
 */
export type TableSupprimable = 'biens_photos'

/** Supprime définitivement une ligne. Réservé aux tables de `TableSupprimable`. */
export function supprimer<T extends TableSupprimable>(
  client: SupabaseClient,
  table: T,
  id: string,
): Promise<Resultat<{ id: string }>> {
  return pendantEcriture(() =>
    executer<{ id: string }>(
      client.from(table).delete().eq('id', id).select('id').maybeSingle(),
      true,
    ),
  )
}

/** Lit une ligne par son identifiant (archivée ou non). */
export function lire<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  id: string,
): Promise<Resultat<Ligne<T>>> {
  return executer<Ligne<T>>(client.from(table).select('*').eq('id', id).maybeSingle(), true)
}

/** Crée une ligne et la renvoie complète (identifiant et dates compris). */
export function creer<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  valeurs: Creation<T>,
): Promise<Resultat<Ligne<T>>> {
  return pendantEcriture(() =>
    executer<Ligne<T>>(client.from(table).insert(valeurs).select().single(), true),
  )
}

/**
 * Crée plusieurs lignes d'une même table en une seule requête et les renvoie complètes.
 * Tout réussit ou rien n'est créé. Réservé aux données fictives (lots volumineux) : l'ordre
 * des lignes renvoyées n'est pas garanti, on les retrouve par une colonne propre à chacune.
 */
export function creerPlusieurs<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  lignes: readonly Creation<T>[],
): Promise<Resultat<Ligne<T>[]>> {
  if (lignes.length === 0) return Promise.resolve({ ok: true, donnees: [] })
  return pendantEcriture(() =>
    executer<Ligne<T>[]>(
      client
        .from(table)
        // Sans cette option, un champ absent d'une ligne mais présent dans une autre
        // serait envoyé vide au lieu de prendre sa valeur par défaut.
        .insert([...lignes], { defaultToNull: false })
        .select(),
      false,
    ),
  )
}

/** Modifie une ligne et la renvoie à jour. */
export function modifier<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  id: string,
  valeurs: Modification<T>,
): Promise<Resultat<Ligne<T>>> {
  return pendantEcriture(() =>
    executer<Ligne<T>>(
      client.from(table).update(valeurs).eq('id', id).select().maybeSingle(),
      true,
    ),
  )
}

/**
 * Donne les mêmes valeurs à plusieurs lignes en une demande, et les renvoie à jour. Les
 * identifiants voyagent dans l'adresse de la demande : une centaine au plus par appel.
 */
export function modifierPlusieurs<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  ids: readonly string[],
  valeurs: Modification<T>,
): Promise<Resultat<Ligne<T>[]>> {
  return pendantEcriture(() =>
    executer<Ligne<T>[]>(
      client
        .from(table)
        .update(valeurs)
        .in('id', [...ids])
        .select(),
      false,
    ),
  )
}

/**
 * Crée la ligne, ou la modifie si elle existe déjà pour la ou les colonnes uniques indiquées.
 * Sert aux tables qui n'ont qu'une ligne par utilisateur (`reglages`, colonne `user_id`) ou
 * par utilisateur et par jour (`priorites_du_jour`, colonnes `user_id` et `jour`).
 */
export function enregistrerUnique<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  valeurs: Creation<T>,
  colonneUnique: (keyof Ligne<T> & string) | readonly (keyof Ligne<T> & string)[],
): Promise<Resultat<Ligne<T>>> {
  const onConflict = typeof colonneUnique === 'string' ? colonneUnique : colonneUnique.join(',')
  return pendantEcriture(() =>
    executer<Ligne<T>>(client.from(table).upsert(valeurs, { onConflict }).select().single(), true),
  )
}

/**
 * Ajoute les lignes qui manquent, en une seule demande ; celles qui existent déjà pour les
 * colonnes uniques indiquées restent telles quelles. Réservé aux relevés pris en coulisse
 * (`photos_chiffres`) : contrairement aux autres écritures, l'ajout n'affiche pas
 * « Enregistrement… » et ne fait relire aucun compteur.
 */
export function ajouterSiAbsentes<T extends NomTable>(
  client: SupabaseClient,
  table: T,
  lignes: readonly Creation<T>[],
  colonnesUniques: readonly (keyof Ligne<T> & string)[],
): Promise<Resultat<null>> {
  if (lignes.length === 0) return Promise.resolve({ ok: true, donnees: null })
  return executer<null>(
    client.from(table).upsert([...lignes], {
      onConflict: colonnesUniques.join(','),
      ignoreDuplicates: true,
    }),
    false,
  )
}

function daterArchivage<T extends TableArchivable>(
  client: SupabaseClient,
  table: T,
  id: string,
  date: string | null,
): Promise<Resultat<Ligne<T>>> {
  return pendantEcriture(() =>
    executer<Ligne<T>>(
      client.from(table).update({ archived_at: date }).eq('id', id).select().maybeSingle(),
      true,
    ),
  )
}

/** Archive une ligne : elle disparaît des listes mais reste dans la base (suppression logique). */
export function archiver<T extends TableArchivable>(
  client: SupabaseClient,
  table: T,
  id: string,
): Promise<Resultat<Ligne<T>>> {
  return daterArchivage(client, table, id, new Date().toISOString())
}

/** Annule un archivage : la ligne revient dans les listes. */
export function restaurer<T extends TableArchivable>(
  client: SupabaseClient,
  table: T,
  id: string,
): Promise<Resultat<Ligne<T>>> {
  return daterArchivage(client, table, id, null)
}
