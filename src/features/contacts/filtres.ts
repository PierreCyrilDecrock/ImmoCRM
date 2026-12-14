import type { Filtre } from '../../lib/donnees'
import { termesRecherche } from '../../lib/recherche'
import { ROLES, SOURCES, TEMPERATURES, type Role, type Source, type Temperature } from './contacts'

/**
 * L'ordre de la liste (étape H.7, maquette c01) : la prochaine action la plus proche d'abord
 * (les fiches sans prochaine action à la fin), le nom de A à Z, ou le dernier échange le plus
 * ancien d'abord (ceux qu'on n'a pas joints depuis longtemps). Le nom départage toujours.
 */
export type TriContacts = 'prochaine_action' | 'nom' | 'dernier_echange'

export const TRIS: readonly { valeur: TriContacts; libelle: string }[] = [
  { valeur: 'prochaine_action', libelle: 'prochaine action' },
  { valeur: 'nom', libelle: 'nom' },
  { valeur: 'dernier_echange', libelle: 'dernier échange' },
]

/**
 * Les trois onglets de la liste (étape H.7), gardés dans l'adresse (`?onglet=`) : toutes les
 * fiches actives, celles où rien n'est prévu, les archivées.
 */
export type VueContacts = 'tous' | 'sans_action' | 'archives'

export const VUES_CONTACTS: readonly VueContacts[] = ['tous', 'sans_action', 'archives']

/**
 * Recherche, filtres et tri de la liste des contacts. Les filtres se combinent (toutes les
 * conditions à la fois) ; le tout est gardé en mémoire tant que l'onglet reste ouvert.
 */
export type FiltresContacts = {
  /** Ce qui est tapé dans le champ de recherche. */
  recherche: string
  role: Role | ''
  etiquette: string
  source: Source | ''
  temperature: Temperature | ''
  /** L'ordre choisi sur ordinateur (le téléphone et la tablette gardent l'ordre A à Z). */
  tri: TriContacts
}

export const FILTRES_VIDES: FiltresContacts = {
  recherche: '',
  role: '',
  etiquette: '',
  source: '',
  temperature: '',
  tri: 'prochaine_action',
}

/**
 * L'ordre vraiment appliqué : de A à Z au téléphone et à la tablette (titres de lettre et
 * index), et dans l'onglet « Sans prochaine action » (aucune fiche n'y a de date : l'ordre
 * par prochaine action y serait celui du nom, sans l'index de la base qui le sert vite).
 */
export function triApplique(tri: TriContacts, vue: VueContacts, ordinateur: boolean): TriContacts {
  if (!ordinateur) return 'nom'
  if (vue === 'sans_action' && tri === 'prochaine_action') return 'nom'
  return tri
}

/** Nombre de filtres choisis (ni la recherche ni la vue ne comptent). */
export function nombreFiltres(filtres: FiltresContacts): number {
  return [filtres.role, filtres.etiquette, filtres.source, filtres.temperature].filter(
    (valeur) => valeur !== '',
  ).length
}

/** Vrai si la liste est restreinte par une recherche ou par un filtre. */
export function listeRestreinte(filtres: FiltresContacts): boolean {
  return termesRecherche(filtres.recherche).length > 0 || nombreFiltres(filtres) > 0
}

/** Traduit recherche, filtres et onglet en conditions pour la base. */
export function conditionsContacts(
  filtres: FiltresContacts,
  vue: VueContacts = 'tous',
): Filtre<'contacts'>[] {
  const conditions: Filtre<'contacts'>[] = termesRecherche(filtres.recherche).map((terme) => ({
    colonne: 'recherche',
    genre: 'contient',
    valeur: terme,
  }))
  if (filtres.role !== '') {
    conditions.push({ colonne: 'roles', genre: 'comprend', valeur: [filtres.role] })
  }
  if (filtres.etiquette !== '') {
    conditions.push({ colonne: 'etiquettes', genre: 'comprend', valeur: [filtres.etiquette] })
  }
  if (filtres.source !== '') {
    conditions.push({ colonne: 'source', genre: 'egal', valeur: filtres.source })
  }
  if (filtres.temperature !== '') {
    conditions.push({ colonne: 'temperature', genre: 'egal', valeur: filtres.temperature })
  }
  if (vue === 'sans_action') {
    conditions.push({ colonne: 'prochaine_action_le', genre: 'vide' })
  }
  return conditions
}

function parmi<V extends string>(options: readonly { valeur: V }[], valeur: unknown): V | '' {
  return options.find((option) => option.valeur === valeur)?.valeur ?? ''
}

function texte(valeur: unknown, longueurMax: number): string {
  return typeof valeur === 'string' ? valeur.slice(0, longueurMax) : ''
}

/** Relit des filtres mis en mémoire. Tout ce qui est illisible ou inconnu est ignoré. */
export function lireFiltres(memoire: string | null): FiltresContacts {
  if (memoire === null) return FILTRES_VIDES
  let lu: unknown
  try {
    lu = JSON.parse(memoire)
  } catch {
    return FILTRES_VIDES
  }
  if (typeof lu !== 'object' || lu === null) return FILTRES_VIDES
  const valeurs = lu as Record<string, unknown>
  return {
    recherche: texte(valeurs.recherche, 200),
    role: parmi(ROLES, valeurs.role),
    etiquette: texte(valeurs.etiquette, 30),
    source: parmi(SOURCES, valeurs.source),
    temperature: parmi(TEMPERATURES, valeurs.temperature),
    tri: parmi(TRIS, valeurs.tri) || FILTRES_VIDES.tri,
  }
}

const CLE_MEMOIRE = 'immocrm.filtres-contacts'

/** Filtres gardés depuis le dernier passage sur la liste (vides au premier). */
export function filtresMemorises(): FiltresContacts {
  try {
    return lireFiltres(window.sessionStorage.getItem(CLE_MEMOIRE))
  } catch {
    // Mémoire du navigateur indisponible (navigation privée stricte) : on fait sans.
    return FILTRES_VIDES
  }
}

/** Garde les filtres jusqu'à la fermeture de l'onglet. */
export function memoriserFiltres(filtres: FiltresContacts): void {
  try {
    window.sessionStorage.setItem(CLE_MEMOIRE, JSON.stringify(filtres))
  } catch {
    // Sans mémoire, les filtres ne sont simplement pas retenus.
  }
}

/** Le paramètre de l'adresse qui garde la page du tableau (`?page=3`, étape H.7). */
export const PARAMETRE_PAGE = 'page'

/** La page que dit l'adresse (1 pour la première) ; 1 si elle n'en dit rien de lisible. */
export function pageDeLAdresse(valeur: string | null): number {
  if (valeur === null || !/^\d{1,6}$/.test(valeur)) return 1
  return Math.max(1, Number(valeur))
}

/**
 * Les paramètres de l'adresse une fois la page choisie : la première n'y est pas écrite,
 * l'onglet et les autres paramètres sont gardés.
 */
export function parametresAvecPage(parametres: URLSearchParams, page: number): URLSearchParams {
  const suite = new URLSearchParams(parametres)
  if (page <= 1) suite.delete(PARAMETRE_PAGE)
  else suite.set(PARAMETRE_PAGE, String(page))
  return suite
}

/**
 * L'adresse de la liste telle qu'on l'a laissée (onglet et page, `?onglet=…&page=…`), pour le
 * lien « ‹ Contacts » de la fiche. Seuls ces deux paramètres sont repris ; le reste est ignoré.
 */
export function adresseListe(recherche: string): string {
  const lus = new URLSearchParams(recherche)
  const gardes = new URLSearchParams()
  const onglet = lus.get('onglet')
  if (onglet !== null && (VUES_CONTACTS as readonly string[]).includes(onglet)) {
    gardes.set('onglet', onglet)
  }
  const page = pageDeLAdresse(lus.get(PARAMETRE_PAGE))
  if (page > 1) gardes.set(PARAMETRE_PAGE, String(page))
  const texte = gardes.toString()
  return texte === '' ? '/contacts' : `/contacts?${texte}`
}

const CLE_ADRESSE = 'immocrm.adresse-contacts'

/** Garde l'adresse de la liste (onglet et page) jusqu'à la fermeture de l'onglet. */
export function memoriserAdresseListe(recherche: string): void {
  try {
    window.sessionStorage.setItem(CLE_ADRESSE, adresseListe(recherche))
  } catch {
    // Sans mémoire, le retour de la fiche mène au début de la liste.
  }
}

/** L'adresse de la liste telle qu'on l'a laissée, ou `/contacts`. */
export function adresseListeMemorisee(): string {
  try {
    const gardee = window.sessionStorage.getItem(CLE_ADRESSE)
    return gardee === null ? '/contacts' : adresseListe(gardee.replace(/^\/contacts/, ''))
  } catch {
    return '/contacts'
  }
}

/**
 * Ouvre la liste depuis une autre page sans filtre (ou avec seulement ceux donnés) : la
 * recherche et les filtres gardés sont retirés, l'ordre choisi reste.
 */
export function memoriserSansFiltre(valeurs: Partial<FiltresContacts> = {}): void {
  memoriserFiltres({ ...FILTRES_VIDES, tri: filtresMemorises().tri, ...valeurs })
}
