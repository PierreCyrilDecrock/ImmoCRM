import type { Source, Temperature } from '../contacts/contacts'

/**
 * La page Projets (étape H.12, maquette p01) : cinq onglets sur une ligne. Vendeurs et
 * Acquéreurs montrent les projets en cours, en colonnes ou en liste ; À recontacter, Perdus
 * et Gagnés réunissent les projets sortis du pipeline, vendeurs puis acquéreurs.
 */
export type OngletProjets = 'vendeurs' | 'acquereurs' | 'a_recontacter' | 'perdus' | 'gagnes'

/** Les deux onglets qui montrent un pipeline (colonnes par étape). */
export type OngletPipeline = 'vendeurs' | 'acquereurs'

/** L'état d'un projet sorti du pipeline. */
export type EtatHorsPipeline = 'a_recontacter' | 'perdu' | 'gagne'

export const ONGLETS_PROJETS: readonly OngletProjets[] = [
  'vendeurs',
  'acquereurs',
  'a_recontacter',
  'perdus',
  'gagnes',
]

/** L'onglet nommé par une valeur (`?onglet=`, mémoire de session), ou `null` s'il n'en nomme aucun. */
export function ongletProjets(valeur: unknown): OngletProjets | null {
  return ONGLETS_PROJETS.find((onglet) => onglet === valeur) ?? null
}

/** Vendeurs et Acquéreurs montrent un pipeline ; les trois autres, une liste. */
export function estOngletPipeline(onglet: OngletProjets): onglet is OngletPipeline {
  return onglet === 'vendeurs' || onglet === 'acquereurs'
}

/** L'état des projets que montre un onglet hors pipeline. */
export function etatDeLOnglet(onglet: Exclude<OngletProjets, OngletPipeline>): EtatHorsPipeline {
  return onglet === 'a_recontacter' ? 'a_recontacter' : onglet === 'perdus' ? 'perdu' : 'gagne'
}

/** Colonnes (une par étape) ou Liste (un tableau par étape), sur tablette et ordinateur. */
export type VuePipeline = 'colonnes' | 'liste'

/** Les filtres du pipeline, sur les projets déjà lus (aucune lecture de plus). */
export type FiltresProjets = {
  temperature: Temperature | ''
  source: Source | ''
  /** Seulement les projets sans aucune action prévue (les cartes « ! »). */
  sansAction: boolean
}

export const FILTRES_PROJETS_VIDES: FiltresProjets = {
  temperature: '',
  source: '',
  sansAction: false,
}

/** Combien de filtres sont choisis (« Retirer les filtres » n'apparaît qu'à partir d'un). */
export function nombreFiltres(filtres: FiltresProjets): number {
  return (
    (filtres.temperature === '' ? 0 : 1) +
    (filtres.source === '' ? 0 : 1) +
    (filtres.sansAction ? 1 : 0)
  )
}

/** Ce qu'il faut savoir d'un projet pour le filtrer. */
type ProjetFiltrable = {
  projet: { etat: string }
  contact: {
    temperature: string | null
    source: string | null
    prochaine_action_le: string | null
  } | null
  prochaine: unknown
}

/**
 * Un projet sans aucune action prévue : ni tâche liée au projet, ni prochaine action de son
 * contact. Sa carte porte « ! » et dit « Aucune action prévue » (`actionPipeline`). Un projet
 * gagné n'attend plus d'action.
 */
export function sansAction(affiche: ProjetFiltrable): boolean {
  if (affiche.projet.etat === 'gagne') return false
  return affiche.prochaine === null && (affiche.contact?.prochaine_action_le ?? null) === null
}

/**
 * Les projets qui passent les filtres. La température et la source sont celles du contact
 * (le vendeur, l'acquéreur) : un projet dont le contact est introuvable ne passe pas un filtre
 * choisi.
 */
export function filtrerProjets<P extends ProjetFiltrable>(
  projets: readonly P[],
  filtres: FiltresProjets,
): P[] {
  return projets.filter((affiche) => {
    if (filtres.temperature !== '' && affiche.contact?.temperature !== filtres.temperature) {
      return false
    }
    if (filtres.source !== '' && affiche.contact?.source !== filtres.source) return false
    if (filtres.sansAction && !sansAction(affiche)) return false
    return true
  })
}

/** Ce que la page garde pendant la session : l'onglet, la vue et les filtres. */
export type MemoireProjets = {
  onglet: OngletProjets
  vue: VuePipeline
  filtres: FiltresProjets
}

/** Relit la mémoire de la session ; ce qui est illisible reprend sa valeur par défaut. */
export function memoireProjets(
  lu: Record<string, unknown>,
  temperatures: readonly string[],
  sources: readonly string[],
): MemoireProjets {
  const filtres =
    typeof lu.filtres === 'object' && lu.filtres !== null
      ? (lu.filtres as Record<string, unknown>)
      : {}
  const parmi = <V extends string>(valeurs: readonly string[], valeur: unknown): V | '' =>
    typeof valeur === 'string' && valeurs.includes(valeur) ? (valeur as V) : ''
  return {
    onglet: ongletProjets(lu.onglet) ?? 'vendeurs',
    vue: lu.vue === 'liste' ? 'liste' : 'colonnes',
    filtres: {
      temperature: parmi<Temperature>(temperatures, filtres.temperature),
      source: parmi<Source>(sources, filtres.source),
      sansAction: filtres.sansAction === true,
    },
  }
}

/**
 * Lit un objet gardé pendant la session (`sessionStorage`) ; un objet vide s'il est absent,
 * illisible ou si la mémoire de l'onglet n'est pas disponible (navigation privée).
 */
export function lireSession(cle: string): Record<string, unknown> {
  try {
    const lu: unknown = JSON.parse(sessionStorage.getItem(cle) ?? '{}')
    return typeof lu === 'object' && lu !== null ? (lu as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
