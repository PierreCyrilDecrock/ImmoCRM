import type { SupabaseClient } from '@supabase/supabase-js'
import type { GenreEtiquette } from '../../components/Etiquette'
import { depuisQuand, ecartJours } from '../../lib/dates'
import {
  appeler,
  archiver,
  creer,
  lister,
  listerPage,
  modifier,
  restaurer,
  type Ligne,
  type Resultat,
} from '../../lib/donnees'
import { accorder } from '../../lib/nombres'
import type { ErreurDonnees } from '../../lib/erreurs-donnees'
import type { Json } from '../../lib/types-base'
import { libelleTypeActivite } from '../activites/activites'
import { STATUTS_BIEN } from '../biens/biens'
import { validerContour } from './contour'

/**
 * Les zones de prospection (étape 3.5) : secteurs, quartiers et rues, rangés en arbre. Une
 * rue naît toute seule avec le premier bien saisi à son adresse (la base s'en charge) ; les
 * quartiers et les secteurs se créent à la main, pour regrouper les rues. Aucune fiche de
 * personne ne naît d'une adresse : seulement des biens, les contacts venant au premier échange.
 * Les règles sont ici, en fonctions pures testées ; les écrans sont dans `src/pages`
 * (`Zones.tsx`, `FicheZone.tsx`).
 */

export type Zone = Ligne<'zones'>

/**
 * `zone` : une zone dessinée sur la carte, avec son contour (migration 0048, phase I). Elle
 * n'a pas de parent et se range comme une racine ; son imbrication dans une autre se déduit
 * des biens (`deduireImbrication`).
 */
export type TypeZone = 'secteur' | 'quartier' | 'rue' | 'zone'

/** Les libellés des types d'avant la reprise et de la rue (la zone dessinée se crée sur la carte). */
export const TYPES_ZONE: readonly { valeur: TypeZone; libelle: string; pluriel: string }[] = [
  { valeur: 'secteur', libelle: 'Secteur', pluriel: 'Secteurs' },
  { valeur: 'quartier', libelle: 'Quartier', pluriel: 'Quartiers' },
  { valeur: 'rue', libelle: 'Rue', pluriel: 'Rues' },
]

/** Rang d'un type dans l'arbre : le secteur en haut, la rue en bas. */
const RANG_TYPE: Record<TypeZone, number> = { zone: 0, secteur: 0, quartier: 1, rue: 2 }

export const LONGUEURS_MAX_ZONE = { nom: 160, commune: 80, notes: 5000 } as const

export function estTypeZone(valeur: string): valeur is TypeZone {
  return valeur === 'secteur' || valeur === 'quartier' || valeur === 'rue' || valeur === 'zone'
}

export function libelleTypeZone(type: string): string {
  if (type === 'zone') return 'Zone'
  return TYPES_ZONE.find((t) => t.valeur === type)?.libelle ?? type
}

// ---------------------------------------------------------------------------
// Synthèse d'une zone (fonction zones_synthese de la migration 0039)
// ---------------------------------------------------------------------------

export type SyntheseZone = {
  biens: number
  /** Nombre de biens par statut (repere, en_veille…). */
  parStatut: Readonly<Record<string, number>>
  contacts: number
  derniereActionLe: string | null
  derniereActionType: string | null
  mandats: number
  ventes: number
}

export const SYNTHESE_VIDE: SyntheseZone = {
  biens: 0,
  parStatut: {},
  contacts: 0,
  derniereActionLe: null,
  derniereActionType: null,
  mandats: 0,
  ventes: 0,
}

/** Lit le décompte par statut renvoyé par la base ; ce qui n'est pas un nombre est ignoré. */
export function lireParStatut(valeur: Json): Record<string, number> {
  const parStatut: Record<string, number> = {}
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) return parStatut
  for (const [statut, nombre] of Object.entries(valeur)) {
    if (typeof nombre === 'number' && Number.isFinite(nombre) && nombre > 0) {
      parStatut[statut] = nombre
    }
  }
  return parStatut
}

export type LigneSynthese = {
  zone_id: string
  biens: number
  par_statut: Json
  contacts: number
  derniere_action_le: string | null
  derniere_action_type: string | null
  mandats: number
  ventes: number
}

/** Range les lignes de la base par zone. */
export function rangerSyntheses(lignes: readonly LigneSynthese[]): Map<string, SyntheseZone> {
  const parZone = new Map<string, SyntheseZone>()
  for (const ligne of lignes) {
    parZone.set(ligne.zone_id, {
      biens: ligne.biens,
      parStatut: lireParStatut(ligne.par_statut),
      contacts: ligne.contacts,
      derniereActionLe: ligne.derniere_action_le,
      derniereActionType: ligne.derniere_action_type,
      mandats: ligne.mandats,
      ventes: ligne.ventes,
    })
  }
  return parZone
}

/** Le nom d'un statut accordé au nombre : « 4 repérés », « 2 en veille », « 1 vendu ». */
const ACCORDS_STATUT: Record<string, [string, string]> = {
  repere: ['repéré', 'repérés'],
  en_veille: ['en veille', 'en veille'],
  en_estimation: ['en estimation', 'en estimation'],
  en_mandat: ['en mandat', 'en mandat'],
  sous_offre: ['sous offre', 'sous offre'],
  vendu: ['vendu', 'vendus'],
  retire: ['retiré', 'retirés'],
}

export type CompteStatut = { statut: string; texte: string; genre: GenreEtiquette }

/**
 * Les biens d'une zone par statut, dans l'ordre des statuts (repéré d'abord, vendu et retiré
 * à la fin), seulement ceux qui comptent au moins un bien. Un statut inconnu vient en dernier.
 */
export function comptesStatuts(parStatut: Readonly<Record<string, number>>): CompteStatut[] {
  const connus = STATUTS_BIEN.map((s) => s.valeur as string)
  const statuts = Object.keys(parStatut)
    .filter((statut) => (parStatut[statut] ?? 0) > 0)
    .sort((a, b) => {
      const ra = connus.indexOf(a)
      const rb = connus.indexOf(b)
      return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.localeCompare(b)
    })
  return statuts.map((statut) => {
    const nombre = parStatut[statut] ?? 0
    const accord = ACCORDS_STATUT[statut] ?? [
      statut.replaceAll('_', ' '),
      statut.replaceAll('_', ' '),
    ]
    return {
      statut,
      texte: accorder(nombre, accord[0], accord[1]),
      genre: STATUTS_BIEN.find((s) => s.valeur === statut)?.genre ?? 'neutre',
    }
  })
}

/** Les compteurs d'une zone en une ligne : « 7 biens · 5 contacts · 1 mandat · 0 vente ». */
export function resumeCompteurs(synthese: SyntheseZone): string {
  if (synthese.biens === 0 && synthese.contacts === 0) return 'Aucun bien connu'
  return [
    accorder(synthese.biens, 'bien'),
    accorder(synthese.contacts, 'contact'),
    accorder(synthese.mandats, 'mandat'),
    accorder(synthese.ventes, 'vente'),
  ].join(' · ')
}

/** « Appel, il y a 3 jours » ; `null` si rien n'a été noté dans la zone. */
export function phraseDerniereAction(synthese: SyntheseZone, aujourdhui: string): string | null {
  if (synthese.derniereActionLe === null) return null
  const quand = depuisQuand(ecartJours(synthese.derniereActionLe, aujourdhui))
  const type = synthese.derniereActionType
  return type === null ? quand : `${libelleTypeActivite(type)}, ${quand}`
}

// ---------------------------------------------------------------------------
// Arbre
// ---------------------------------------------------------------------------

export type NoeudZone = { zone: Zone; synthese: SyntheseZone; enfants: NoeudZone[] }

function rangType(type: string): number {
  return estTypeZone(type) ? RANG_TYPE[type] : 3
}

/** Ordre de deux zones sœurs : le type d'abord (quartiers avant rues), puis le nom. */
export function comparerZones(a: Zone, b: Zone): number {
  return (
    rangType(a.type) - rangType(b.type) ||
    a.nom.localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' }) ||
    a.commune.localeCompare(b.commune, 'fr') ||
    a.id.localeCompare(b.id)
  )
}

/**
 * Range les zones actives en arbre : les secteurs, puis les quartiers sans secteur, puis les
 * rues qui ne sont dans aucune zone. Une zone dont la zone parente n'est pas dans la liste
 * (retirée) remonte au premier niveau. Chaque zone reçoit sa synthèse (vide si la base n'en
 * a pas donné).
 */
export function construireArbre(
  zones: readonly Zone[],
  syntheses: ReadonlyMap<string, SyntheseZone>,
): NoeudZone[] {
  const actives = zones.filter((zone) => zone.archived_at === null)
  const noeuds = new Map<string, NoeudZone>()
  for (const zone of actives) {
    noeuds.set(zone.id, { zone, synthese: syntheses.get(zone.id) ?? SYNTHESE_VIDE, enfants: [] })
  }
  const racines: NoeudZone[] = []
  for (const zone of [...actives].sort(comparerZones)) {
    const noeud = noeuds.get(zone.id)
    if (noeud === undefined) continue
    const parent = zone.parent_id === null ? undefined : noeuds.get(zone.parent_id)
    if (parent === undefined || parent === noeud) racines.push(noeud)
    else parent.enfants.push(noeud)
  }
  return racines
}

/** Toutes les zones d'un arbre, en profondeur (pour compter ou chercher). */
export function aplatirArbre(noeuds: readonly NoeudZone[]): NoeudZone[] {
  return noeuds.flatMap((noeud) => [noeud, ...aplatirArbre(noeud.enfants)])
}

/** Le nom ou la commune de la zone contient-il le texte cherché (sans accents ni casse) ? */
export function zoneCorrespond(zone: Pick<Zone, 'nom' | 'commune'>, texte: string): boolean {
  return normaliser(`${zone.nom} ${zone.commune}`).includes(normaliser(texte))
}

function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[-'’.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Le nom d'une zone précédé de son type, sauf s'il le dit déjà : « Secteur Centre », mais
 * « Quartier de la Gare » et non « Quartier Quartier de la Gare ».
 */
export function nomAvecType(zone: Pick<Zone, 'nom' | 'type'>): string {
  const type = libelleTypeZone(zone.type)
  return normaliser(zone.nom).startsWith(normaliser(type)) ? zone.nom : `${type} ${zone.nom}`
}

/** Les sous-zones directes d'une zone, dans l'ordre de l'arbre. */
export function enfantsZone(zoneId: string, zones: readonly Zone[]): Zone[] {
  return zones.filter((z) => z.parent_id === zoneId && z.archived_at === null).sort(comparerZones)
}

// ---------------------------------------------------------------------------
// Imbrication déduite (étape I.4)
// ---------------------------------------------------------------------------

/**
 * L'adresse de la page d'une zone, d'une zone dessinée comme d'une rue : `/zones/:id`. C'est
 * la seule fonction qui fabrique ce lien (mode terrain, pige, biens, campagnes, recherche) ;
 * les anciennes adresses restent donc valides (testé).
 */
export function cheminZone(id: string): string {
  return `/zones/${id}`
}

/** Une zone vue par l'imbrication : de quoi la nommer et la trier. */
type ZoneImbriquee = Pick<Zone, 'id' | 'nom' | 'commune'>

/**
 * Où s'indente chaque zone : sous quelle zone, ou `null`. La zone A s'indente sous B quand
 * **tous** les biens placés de A sont dans B et que B en a **strictement plus** (donc deux zones
 * qui ont les mêmes biens ne s'indentent pas l'une sous l'autre). Le parent est la plus petite
 * zone qui convient (à égalité de taille, la première par nom, puis par identifiant). Calculé
 * d'après `zone_biens`, jamais d'après les contours. Une zone sans bien n'est sous aucune autre.
 */
export function deduireImbrication(
  zones: readonly ZoneImbriquee[],
  biensParZone: ReadonlyMap<string, ReadonlySet<string>>,
): Map<string, string | null> {
  const taille = (id: string) => biensParZone.get(id)?.size ?? 0
  const ordre = [...zones].sort(
    (a, b) =>
      taille(a.id) - taille(b.id) ||
      a.nom.localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' }) ||
      a.id.localeCompare(b.id),
  )
  const parents = new Map<string, string | null>()
  for (const zone of zones) {
    const biens = biensParZone.get(zone.id)
    let parent: string | null = null
    if (biens !== undefined && biens.size > 0) {
      // Les candidates sont triées de la plus petite à la plus grande : la première qui convient.
      for (const candidate of ordre) {
        if (candidate.id === zone.id || taille(candidate.id) <= biens.size) continue
        const dans = biensParZone.get(candidate.id)
        if (dans === undefined) continue
        let toutDedans = true
        for (const bien of biens) {
          if (!dans.has(bien)) {
            toutDedans = false
            break
          }
        }
        if (toutDedans) {
          parent = candidate.id
          break
        }
      }
    }
    parents.set(zone.id, parent)
  }
  return parents
}

/** Une ligne de la liste, avec sa profondeur d'indentation. */
export type ZoneIndentee<Z extends ZoneImbriquee> = { zone: Z; profondeur: number }

/**
 * Les zones dans l'ordre d'affichage : les zones sans parent par nom, chacune suivie de celles
 * qui s'indentent sous elle (par nom), en profondeur. Une zone dont le parent n'est pas dans la
 * liste (retiré, hors recherche) remonte au premier niveau.
 */
export function ordonnerImbrication<Z extends ZoneImbriquee>(
  zones: readonly Z[],
  parents: ReadonlyMap<string, string | null>,
): ZoneIndentee<Z>[] {
  const comparer = (a: Z, b: Z) =>
    a.nom.localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' }) ||
    a.commune.localeCompare(b.commune, 'fr') ||
    a.id.localeCompare(b.id)
  const presentes = new Set(zones.map((z) => z.id))
  const enfants = new Map<string, Z[]>()
  const racines: Z[] = []
  for (const zone of [...zones].sort(comparer)) {
    const parent = parents.get(zone.id) ?? null
    if (parent === null || !presentes.has(parent)) racines.push(zone)
    else enfants.set(parent, [...(enfants.get(parent) ?? []), zone])
  }
  const lignes: ZoneIndentee<Z>[] = []
  const vues = new Set<string>()
  const parcourir = (zone: Z, profondeur: number) => {
    if (vues.has(zone.id)) return
    vues.add(zone.id)
    lignes.push({ zone, profondeur })
    for (const enfant of enfants.get(zone.id) ?? []) parcourir(enfant, profondeur + 1)
  }
  for (const racine of racines) parcourir(racine, 0)
  return lignes
}

/** Les zones qui contiennent une zone, de la plus proche à la plus haute (« Dans : … »). */
export function zonesQuiContiennent(
  id: string,
  parents: ReadonlyMap<string, string | null>,
): string[] {
  const chemin: string[] = []
  const vues = new Set<string>([id])
  let courant = parents.get(id) ?? null
  while (courant !== null && !vues.has(courant)) {
    chemin.push(courant)
    vues.add(courant)
    courant = parents.get(courant) ?? null
  }
  return chemin
}

/** Au plus autant de lignes de `zone_biens` lues d'un coup (la limite de Supabase). */
const LIGNES_PAR_PAGE = 1000
/** Garde-fou : 200 000 appartenances au plus (30 000 biens dans quelques zones). */
const PAGES_MAX = 200

/**
 * Les biens de chaque zone, lus dans `zone_biens` page par page (table en lecture seule,
 * calculée par la base). Une zone sans bien n'a pas d'entrée.
 */
export async function lireBiensDesZones(
  client: SupabaseClient,
): Promise<Resultat<Map<string, Set<string>>>> {
  const parZone = new Map<string, Set<string>>()
  for (let page = 0; page < PAGES_MAX; page++) {
    const resultat = await listerPage(client, 'zone_biens', {
      tri: [{ colonne: 'zone_id' }, { colonne: 'bien_id' }],
      debut: page * LIGNES_PAR_PAGE,
      taille: LIGNES_PAR_PAGE,
    })
    if (!resultat.ok) return resultat
    for (const ligne of resultat.donnees.lignes) {
      const biens = parZone.get(ligne.zone_id) ?? new Set<string>()
      biens.add(ligne.bien_id)
      parZone.set(ligne.zone_id, biens)
    }
    if (resultat.donnees.lignes.length < LIGNES_PAR_PAGE) break
  }
  return { ok: true, donnees: parZone }
}

// ---------------------------------------------------------------------------
// Les biens d'une rue (fonction zone_rue_biens de la migration 0039)
// ---------------------------------------------------------------------------

export type BienRue = {
  bien_id: string
  adresse: string
  complement: string
  etage: number | null
  ville: string
  type: string
  statut: string
  adresse_numero: number | null
  adresse_suffixe: string
  dernier_echange_le: string | null
  dernier_echange_type: string | null
  dernier_echange_texte: string | null
}

const RANG_SUFFIXE: Record<string, number> = { '': 0, bis: 1, ter: 2, quater: 3, quinquies: 4 }

/** Rang d'un suffixe : sans suffixe, puis bis, ter, quater, quinquies, puis les lettres. */
export function rangSuffixe(suffixe: string): number {
  const propre = suffixe.trim().toLowerCase()
  const rang = RANG_SUFFIXE[propre]
  if (rang !== undefined) return rang
  return /^[a-z]$/.test(propre) ? 10 + propre.charCodeAt(0) - 97 : 50
}

/**
 * Les biens d'une rue dans l'ordre des numéros : 1, 3, 3 bis, 3 ter, 4, 12… ; au même numéro,
 * par complément puis par étage ; les biens sans numéro à la fin.
 */
export function ordonnerBiensRue<B extends BienRue>(biens: readonly B[]): B[] {
  return [...biens].sort(
    (a, b) =>
      (a.adresse_numero ?? Number.MAX_SAFE_INTEGER) -
        (b.adresse_numero ?? Number.MAX_SAFE_INTEGER) ||
      rangSuffixe(a.adresse_suffixe) - rangSuffixe(b.adresse_suffixe) ||
      a.complement.localeCompare(b.complement, 'fr', { numeric: true }) ||
      (a.etage ?? -99) - (b.etage ?? -99) ||
      a.adresse.localeCompare(b.adresse, 'fr', { numeric: true }) ||
      a.bien_id.localeCompare(b.bien_id),
  )
}

// ---------------------------------------------------------------------------
// Saisie d'une zone
// ---------------------------------------------------------------------------

export type BrouillonZone = {
  nom: string
  type: TypeZone
  commune: string
  notes: string
}

export type ValeursZone = {
  nom: string
  type: TypeZone
  parent_id: string | null
  commune: string
  notes: string
  /** Le contour GeoJSON d'une zone dessinée (étape I.2) ; absent pour une rue ou un quartier. */
  contour?: Json | null
}

export type ErreursZone = Partial<Record<'nom' | 'commune' | 'notes', string>>

export function brouillonZoneVide(type: TypeZone = 'rue'): BrouillonZone {
  return { nom: '', type, commune: '', notes: '' }
}

export function brouillonZoneDepuis(zone: Zone): BrouillonZone {
  return {
    nom: zone.nom,
    type: estTypeZone(zone.type) ? zone.type : 'rue',
    commune: zone.commune,
    notes: zone.notes,
  }
}

/** Vérifie la saisie : un nom, des longueurs raisonnables. Plus aucune zone n'est rangée dans une autre (l'imbrication se déduit). */
export function validerZone(
  brouillon: BrouillonZone,
): { ok: true; valeurs: ValeursZone } | { ok: false; erreurs: ErreursZone } {
  const erreurs: ErreursZone = {}
  const nom = brouillon.nom.trim().replace(/\s+/g, ' ')
  const commune = brouillon.commune.trim().replace(/\s+/g, ' ')
  const notes = brouillon.notes.trim()
  if (nom === '') erreurs.nom = 'Donnez un nom à la zone.'
  else if (nom.length > LONGUEURS_MAX_ZONE.nom)
    erreurs.nom = `${LONGUEURS_MAX_ZONE.nom} caractères au plus.`
  if (commune.length > LONGUEURS_MAX_ZONE.commune)
    erreurs.commune = `${LONGUEURS_MAX_ZONE.commune} caractères au plus.`
  if (notes.length > LONGUEURS_MAX_ZONE.notes)
    erreurs.notes = `${LONGUEURS_MAX_ZONE.notes} caractères au plus.`
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: {
      nom,
      type: brouillon.type,
      parent_id: null,
      commune,
      notes,
    },
  }
}

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

/** Au plus autant de zones lues d'un coup : une ville entière tient largement dedans. */
export const ZONES_MAX = 5000

export function lireZones(client: SupabaseClient): Promise<Resultat<Zone[]>> {
  return lister(client, 'zones', { tri: { colonne: 'nom', croissant: true }, limite: ZONES_MAX })
}

/** Toutes les zones, archivées comprises : pour nommer la zone d'une campagne dont la zone est retirée. */
export function lireToutesZones(client: SupabaseClient): Promise<Resultat<Zone[]>> {
  return lister(client, 'zones', {
    archives: 'avec',
    tri: { colonne: 'nom', croissant: true },
    limite: ZONES_MAX,
  })
}

export async function lireSyntheses(
  client: SupabaseClient,
): Promise<Resultat<Map<string, SyntheseZone>>> {
  const resultat = await appeler(client, 'zones_synthese')
  if (!resultat.ok) return resultat
  return { ok: true, donnees: rangerSyntheses(resultat.donnees) }
}

export async function lireBiensRue(
  client: SupabaseClient,
  zoneId: string,
): Promise<Resultat<BienRue[]>> {
  const resultat = await appeler(client, 'zone_rue_biens', { p_zone: zoneId })
  if (!resultat.ok) return resultat
  return { ok: true, donnees: ordonnerBiensRue(resultat.donnees) }
}

/**
 * Les rues d'une zone dessinée : celles dont au moins un bien placé est dans le contour
 * (`zone_rues`). Sert au mode terrain et à l'onglet Rues d'une campagne.
 */
export async function lireRuesDeZone(
  client: SupabaseClient,
  zoneId: string,
): Promise<Resultat<string[]>> {
  const resultat = await appeler(client, 'zone_rues', { p_zone: zoneId })
  if (!resultat.ok) return resultat
  return { ok: true, donnees: resultat.donnees.map((ligne) => ligne.rue_id) }
}

/** Une rue traversée par une zone dessinée (`zone_rues`). */
export type RueTraversee = {
  id: string
  nom: string
  commune: string
  /** Biens de la rue qui sont dans la zone. */
  biensDansLaZone: number
  biensDeLaRue: number
}

/** Les rues traversées par une zone dessinée, les plus fournies d'abord puis par nom. */
export async function lireRuesTraversees(
  client: SupabaseClient,
  zoneId: string,
): Promise<Resultat<RueTraversee[]>> {
  const resultat = await appeler(client, 'zone_rues', { p_zone: zoneId })
  if (!resultat.ok) return resultat
  return {
    ok: true,
    donnees: ordonnerRuesTraversees(
      resultat.donnees.map((ligne) => ({
        id: ligne.rue_id,
        nom: ligne.nom,
        commune: ligne.commune,
        biensDansLaZone: ligne.biens_dans_la_zone,
        biensDeLaRue: ligne.biens_de_la_rue,
      })),
    ),
  }
}

/** Les rues traversées : celles qui ont le plus de biens dans la zone d'abord, puis par nom. */
export function ordonnerRuesTraversees(rues: readonly RueTraversee[]): RueTraversee[] {
  return [...rues].sort(
    (a, b) =>
      b.biensDansLaZone - a.biensDansLaZone ||
      a.nom.localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' }) ||
      a.id.localeCompare(b.id),
  )
}

export function creerZone(client: SupabaseClient, valeurs: ValeursZone): Promise<Resultat<Zone>> {
  return creer(client, 'zones', valeurs)
}

/**
 * Crée une zone dessinée sur la carte (type « zone », sans parent, avec son contour). La base
 * contrôle le contour et calcule les biens dedans (`zone_biens`).
 */
export function creerZoneDessinee(
  client: SupabaseClient,
  valeurs: { nom: string; contour: Json },
): Promise<Resultat<Zone>> {
  return creerZone(client, {
    nom: valeurs.nom,
    type: 'zone',
    parent_id: null,
    commune: '',
    notes: '',
    contour: valeurs.contour,
  })
}

/** Ce que la base compte dans un contour pas encore enregistré (`zone_apercu`). */
export type ApercuContour = {
  biens: number
  rues: number
  contacts: number
  mandats: number
}

/** Les contacts d'un contour, que la carte ne connaît pas : un appel par tracé retouché. */
export async function lireApercuContour(
  client: SupabaseClient,
  contour: Json,
): Promise<Resultat<ApercuContour>> {
  const resultat = await appeler(client, 'zone_apercu', { p_contour: contour })
  if (!resultat.ok) return resultat
  const ligne = resultat.donnees[0]
  return {
    ok: true,
    donnees: {
      biens: ligne?.biens ?? 0,
      rues: ligne?.rues ?? 0,
      contacts: ligne?.contacts ?? 0,
      mandats: ligne?.mandats ?? 0,
    },
  }
}

export function modifierZone(
  client: SupabaseClient,
  id: string,
  valeurs: Partial<ValeursZone>,
): Promise<Resultat<Zone>> {
  return modifier(client, 'zones', id, valeurs)
}

/**
 * La fonction de la reprise (étape I.3) : un secteur ou un quartier devient une zone dessinée,
 * **en place** : même identifiant, même nom (sauf si `nom` est donné), mêmes notes, donc les
 * campagnes, les annonces de pige et les portes frappées gardent leur lien. Une seule écriture
 * change le type et écrit le contour ; la base la contrôle (contour valide, une zone dessinée
 * n'a pas de parent) et détache d'elle-même les sous-zones. Tout réussit ou rien ne change.
 * Le contour est vérifié ici d'abord, pour dire pourquoi en français sans attendre la base.
 */
export async function convertirEnZone(
  client: SupabaseClient,
  zone: Pick<Zone, 'id' | 'type'>,
  valeurs: { contour: Json; nom?: string },
): Promise<Resultat<Zone>> {
  if (zone.type !== 'secteur' && zone.type !== 'quartier') {
    return refus('Seuls un secteur et un quartier se convertissent en zone dessinée.')
  }
  const controle = validerContour(valeurs.contour)
  if (!controle.ok) return refus(controle.message)
  const changements: Partial<ValeursZone> & { contour_a_valider: boolean } = {
    type: 'zone',
    parent_id: null,
    contour: valeurs.contour,
    contour_a_valider: false,
  }
  if (valeurs.nom !== undefined) {
    const saisie = validerZone({
      nom: valeurs.nom,
      type: 'zone',
      commune: '',
      notes: '',
    })
    if (!saisie.ok) return refus(saisie.erreurs.nom ?? 'Donnez un nom à la zone.')
    changements.nom = saisie.valeurs.nom
  }
  const resultat = await modifier(client, 'zones', zone.id, changements)
  if (!resultat.ok) return resultat
  if (resultat.donnees.type !== 'zone') {
    return refus('La zone n’a pas pu être convertie. Rien n’a été changé : réessayez.')
  }
  return resultat
}

/** Un refus de la reprise, dans la forme des erreurs de la couche d'accès. */
function refus(message: string): { ok: false; erreur: ErreurDonnees } {
  return { ok: false, erreur: { genre: 'invalide', message } }
}

/**
 * La zone tirée d'une rue qui porte des campagnes (étape I.3) : une zone dessinée est créée
 * avec le contour validé, puis chaque campagne y est reportée (la rue garde ses biens, ses
 * annonces et ses portes). Si une étape échoue, ce qui a été fait est défait : les campagnes
 * déjà reportées retrouvent la rue, la zone créée est retirée. Le message d'erreur est en
 * français ; il dit si le retour en arrière a réussi.
 */
export async function creerZoneDepuisRue(
  client: SupabaseClient,
  rue: Pick<Zone, 'id' | 'nom' | 'commune'>,
  contour: Json,
  campagnesIds: readonly string[],
): Promise<Resultat<Zone>> {
  const controle = validerContour(contour)
  if (!controle.ok) return refus(controle.message)
  const creation = await creerZone(client, {
    nom: rue.nom,
    type: 'zone',
    parent_id: null,
    commune: rue.commune,
    notes: '',
    contour,
  })
  if (!creation.ok) return creation
  const zone = creation.donnees
  const reportees: string[] = []
  for (const campagneId of campagnesIds) {
    const report = await modifier(client, 'campagnes', campagneId, { zone_id: zone.id })
    if (report.ok) {
      reportees.push(campagneId)
      continue
    }
    let defait = true
    for (const id of reportees) {
      const retour = await modifier(client, 'campagnes', id, { zone_id: rue.id })
      if (!retour.ok) defait = false
    }
    const retrait = await retirerZone(client, zone.id)
    if (!retrait.ok) defait = false
    return refus(
      defait
        ? `Une campagne n’a pas pu être reportée sur la zone « ${rue.nom} » : rien n’a été changé. ${report.erreur.message}`
        : `Une campagne n’a pas pu être reportée sur la zone « ${rue.nom} » et le retour en arrière est incomplet : vérifiez les campagnes de cette rue. ${report.erreur.message}`,
    )
  }
  return creation
}

export function retirerZone(client: SupabaseClient, id: string): Promise<Resultat<Zone>> {
  return archiver(client, 'zones', id)
}

/**
 * Les secteurs et quartiers d'avant écartés de la reprise (« Ne pas reprendre ») ou retirés :
 * archivés, jamais supprimés. Ils se réintègrent depuis la page « Zones à convertir ».
 */
export function zonesEcartees(zones: readonly Zone[]): Zone[] {
  return zones
    .filter((z) => z.archived_at !== null && (z.type === 'secteur' || z.type === 'quartier'))
    .sort(comparerZones)
}

/**
 * Écarte un secteur ou un quartier de la reprise : il est archivé (réversible), rien n'est
 * supprimé. La base refuse d'archiver une zone qui contient encore des zones : ses sous-zones
 * directes en sont donc détachées d'abord (comme le fait la conversion) ; si l'archivage échoue,
 * elles sont remises. Les campagnes gardent leur lien avec la zone archivée.
 */
export async function ecarterZone(
  client: SupabaseClient,
  zone: Pick<Zone, 'id' | 'type'>,
  zones: readonly Zone[],
): Promise<Resultat<Zone>> {
  if (zone.type !== 'secteur' && zone.type !== 'quartier') {
    return refus('Seuls un secteur et un quartier peuvent être écartés.')
  }
  const enfants = enfantsZone(zone.id, zones)
  const detaches: Zone[] = []
  for (const enfant of enfants) {
    const retour = await modifier(client, 'zones', enfant.id, { parent_id: null })
    if (!retour.ok) {
      await remettreEnfants(client, zone.id, detaches)
      return retour
    }
    detaches.push(enfant)
  }
  const resultat = await archiver(client, 'zones', zone.id)
  if (!resultat.ok) await remettreEnfants(client, zone.id, detaches)
  return resultat
}

async function remettreEnfants(
  client: SupabaseClient,
  parentId: string,
  enfants: readonly Zone[],
): Promise<void> {
  for (const enfant of enfants) await modifier(client, 'zones', enfant.id, { parent_id: parentId })
}

/** Annule « Ne pas reprendre » : la zone revient dans la liste « à convertir ». */
export function reintegrerZone(client: SupabaseClient, id: string): Promise<Resultat<Zone>> {
  return restaurer(client, 'zones', id)
}
