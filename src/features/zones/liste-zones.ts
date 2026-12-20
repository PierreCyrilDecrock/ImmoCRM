import { ecartJours } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { libelleTypeActivite } from '../activites/activites'
import { STATUTS_BIEN } from '../biens/biens'
import { CATEGORIES_CARTE, compterParCategorie, type CategorieCarte } from '../carte/carte'
import {
  comptesStatuts,
  deduireImbrication,
  ordonnerImbrication,
  SYNTHESE_VIDE,
  zoneCorrespond,
  type SyntheseZone,
  type Zone,
} from './zones'

/**
 * La liste des zones (étape I.4, maquette « Prospection par zones dessinées ») : une seule
 * liste, sans onglets ; une ligne par zone dessinée avec son sous-titre, ses chiffres et sa
 * dernière action, « à reprendre » au-delà de 30 jours. Une zone dont tous les biens placés sont
 * dans une autre, plus grande, s'indente dessous : l'imbrication est déduite de `zone_biens`.
 * Fonctions pures, testées ; l'écran est `src/pages/Zones.tsx`.
 */

/** Sans action depuis autant de jours, une zone est « à reprendre » (maquette r02). */
export const JOURS_A_REPRENDRE = 30

/**
 * La dernière action d'une zone, en court : « Il y a 2 j · porte-à-porte », « Hier · appel »,
 * « Aujourd'hui · visite » ; `aReprendre` au-delà de 30 jours. `null` si rien n'a été noté.
 */
export function derniereActionCourte(
  synthese: Pick<SyntheseZone, 'derniereActionLe' | 'derniereActionType'>,
  aujourdhui: string,
): { texte: string; jours: number; aReprendre: boolean } | null {
  if (synthese.derniereActionLe === null) return null
  const jours = Math.max(0, ecartJours(synthese.derniereActionLe, aujourdhui))
  const quand = jours === 0 ? 'Aujourd’hui' : jours === 1 ? 'Hier' : `Il y a ${jours} j`
  const type =
    synthese.derniereActionType === null
      ? ''
      : ` · ${minuscule(libelleTypeActivite(synthese.derniereActionType))}`
  return { texte: `${quand}${type}`, jours, aReprendre: jours > JOURS_A_REPRENDRE }
}

function minuscule(texte: string): string {
  return texte.charAt(0).toLocaleLowerCase('fr') + texte.slice(1)
}

/**
 * Sous le nom d'une rue traversée : « 8 biens · dernière action il y a 2 j » (les biens de la rue
 * qui sont dans la zone), « 1 bien · aucune action notée ».
 */
export function detailRueTraversee(
  biensDansLaZone: number,
  synthese: Pick<SyntheseZone, 'derniereActionLe' | 'derniereActionType'>,
  aujourdhui: string,
): string {
  const action = derniereActionCourte(synthese, aujourdhui)
  const biens = accorder(biensDansLaZone, 'bien')
  if (action === null) return `${biens} · aucune action notée`
  return `${biens} · dernière action ${minuscule(action.texte.split(' · ')[0] ?? '')}`
}

/**
 * Les biens d'une zone par statut, pour la carte « Biens par statut » de la fiche : le libellé
 * du statut (« Repéré », « En mandat ») et son nombre, dans l'ordre des statuts, ceux qui
 * comptent au moins un bien ; `part` de 0 à 1 pour la barre.
 */
export function biensParStatut(
  parStatut: Readonly<Record<string, number>>,
): { statut: string; libelle: string; nombre: number; part: number }[] {
  const total = Object.values(parStatut).reduce((somme, n) => somme + n, 0)
  return comptesStatuts(parStatut).map(({ statut }) => {
    const nombre = parStatut[statut] ?? 0
    return {
      statut,
      libelle:
        STATUTS_BIEN.find((s) => s.valeur === statut)?.libelle ?? statut.replaceAll('_', ' '),
      nombre,
      part: total > 0 ? nombre / total : 0,
    }
  })
}

// ---------------------------------------------------------------------------
// La liste unique
// ---------------------------------------------------------------------------

/** Un bien placé de la carte : de quoi retrouver sa rue (`carte_biens`). */
export type BienDeLaCarte = { id: string; zoneId: string | null }

/** Les rues de chaque zone : celles où au moins un bien de la zone est rangé (`zone_rues`). */
export function ruesParZone(
  biensParZone: ReadonlyMap<string, ReadonlySet<string>>,
  points: readonly BienDeLaCarte[],
): Map<string, Set<string>> {
  const rueDuBien = new Map<string, string>()
  for (const point of points) if (point.zoneId !== null) rueDuBien.set(point.id, point.zoneId)
  const resultat = new Map<string, Set<string>>()
  for (const [zoneId, biens] of biensParZone) {
    const rues = new Set<string>()
    for (const bien of biens) {
      const rue = rueDuBien.get(bien)
      if (rue !== undefined) rues.add(rue)
    }
    resultat.set(zoneId, rues)
  }
  return resultat
}

export type LigneListeZone = {
  /** L'identifiant de la zone (pour le tableau). */
  id: string
  zone: Zone
  synthese: SyntheseZone
  /** Niveau d'indentation : 0 pour une zone qui n'est dans aucune autre. */
  profondeur: number
  /** La zone qui la contient, déduite des biens ; `null` si aucune. */
  parent: Zone | null
  /** Nombre de rues traversées. */
  rues: number
  /** Les noms de ces rues, pour la recherche. */
  ruesNoms: string[]
}

/**
 * Les lignes de la liste : les zones dessinées actives, leur synthèse, leurs rues et leur place
 * dans l'imbrication déduite. Les secteurs et quartiers d'avant la reprise n'y figurent pas (ils
 * se convertissent sur « Zones à convertir »), ni les rues (cachées).
 */
export function construireListeZones(entree: {
  zones: readonly Zone[]
  syntheses: ReadonlyMap<string, SyntheseZone>
  biensParZone: ReadonlyMap<string, ReadonlySet<string>>
  points: readonly BienDeLaCarte[]
}): { lignes: LigneListeZone[]; parents: Map<string, string | null> } {
  const dessinees = entree.zones.filter((z) => z.type === 'zone' && z.archived_at === null)
  const parents = deduireImbrication(dessinees, entree.biensParZone)
  const rues = ruesParZone(entree.biensParZone, entree.points)
  const parId = new Map(entree.zones.map((z) => [z.id, z]))
  const lignes = ordonnerImbrication(dessinees, parents).map(({ zone, profondeur }) => {
    const ruesIds = [...(rues.get(zone.id) ?? [])]
    const parentId = parents.get(zone.id) ?? null
    return {
      id: zone.id,
      zone,
      synthese: entree.syntheses.get(zone.id) ?? SYNTHESE_VIDE,
      profondeur,
      parent: parentId === null ? null : (parId.get(parentId) ?? null),
      rues: ruesIds.length,
      ruesNoms: ruesIds.map((id) => parId.get(id)?.nom ?? '').filter((nom) => nom !== ''),
    }
  })
  return { lignes, parents }
}

/**
 * La recherche : les zones dont le nom ou la commune, ou le nom d'une rue traversée, contient
 * le texte. Une recherche remet la liste à plat (une zone trouvée sans sa zone parente ne reste
 * pas indentée dans le vide).
 */
export function chercherDansLesZones(
  lignes: readonly LigneListeZone[],
  texte: string,
): LigneListeZone[] {
  if (texte.trim() === '') return [...lignes]
  return lignes
    .filter(
      (l) =>
        zoneCorrespond(l.zone, texte) ||
        l.ruesNoms.some((nom) => zoneCorrespond({ nom, commune: '' }, texte)),
    )
    .map((l) => ({ ...l, profondeur: 0 }))
}

/**
 * Sous le nom d'une zone : « Tracé à la main · 18 rues · dans Rennes centre ». Sans zone qui la
 * contient, la commune de la zone, si elle en a une. Le nombre de rues est omis tant qu'il est
 * inconnu (`null`).
 */
export function sousTitreZone(zone: {
  rues: number | null
  parentNom: string | null
  commune: string
}): string {
  const morceaux = ['Tracé à la main']
  if (zone.rues !== null) morceaux.push(zone.rues === 0 ? 'aucune rue' : accorder(zone.rues, 'rue'))
  if (zone.parentNom !== null) morceaux.push(`dans ${zone.parentNom}`)
  else if (zone.commune !== '') morceaux.push(zone.commune)
  return morceaux.join(' · ')
}

/** « 3 biens sans position ne sont dans aucune zone » (bandeau de la liste). */
export function phraseBiensSansPosition(nombre: number): string {
  return nombre === 1
    ? '1 bien sans position n’est dans aucune zone'
    : `${nombre.toLocaleString('fr-FR')} biens sans position ne sont dans aucune zone`
}

/**
 * Les biens d'une zone par situation (« Jamais contacté », « Déjà contacté », « En mandat »…),
 * les mêmes que la légende de la carte, dans son ordre ; seulement celles qui comptent au moins
 * un bien. `part` de 0 à 1 pour la barre. Les biens sont ceux de `zone_biens` ; un bien absent
 * de la carte (sans position) n'y est pas.
 */
export function biensParSituation(
  points: readonly { id: string; categorie: CategorieCarte }[],
  biensDeLaZone: ReadonlySet<string>,
): { categorie: CategorieCarte; libelle: string; nombre: number; part: number }[] {
  const dedans = points.filter((p) => biensDeLaZone.has(p.id))
  const comptes = compterParCategorie(dedans)
  return CATEGORIES_CARTE.filter((c) => comptes[c.valeur] > 0).map((c) => ({
    categorie: c.valeur,
    libelle: c.libelle,
    nombre: comptes[c.valeur],
    part: dedans.length > 0 ? comptes[c.valeur] / dedans.length : 0,
  }))
}

/** L'ordre dans lequel la fiche d'une zone présente ses biens : ce qui avance d'abord. */
const ORDRE_SITUATIONS: readonly CategorieCarte[] = [
  'mandat',
  'estimation',
  'veille',
  'contacte',
  'jamais',
  'vendu',
  'retire',
]

/**
 * Les `nombre` premiers biens connus d'une zone pour la fiche : en mandat, puis en estimation,
 * en veille, déjà contactés, jamais contactés, vendus, retirés ; à situation égale, par
 * identifiant (l'ordre est stable d'une lecture à l'autre).
 */
export function biensConnusEnTete(
  points: readonly { id: string; categorie: CategorieCarte }[],
  biensDeLaZone: ReadonlySet<string>,
  nombre: number,
): string[] {
  return points
    .filter((p) => biensDeLaZone.has(p.id))
    .sort(
      (a, b) =>
        ORDRE_SITUATIONS.indexOf(a.categorie) - ORDRE_SITUATIONS.indexOf(b.categorie) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, nombre)
    .map((p) => p.id)
}

/**
 * Les zones dessinées qui contiennent une rue : celles où au moins un bien de la rue est dans le
 * contour (la règle de `zone_rues`, lue dans l'autre sens).
 */
export function zonesDeLaRue(
  rueId: string,
  points: readonly BienDeLaCarte[],
  biensParZone: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  const biensDeLaRue = new Set(points.filter((p) => p.zoneId === rueId).map((p) => p.id))
  const zones: string[] = []
  for (const [zoneId, biens] of biensParZone) {
    for (const bien of biensDeLaRue) {
      if (biens.has(bien)) {
        zones.push(zoneId)
        break
      }
    }
  }
  return zones
}

/** Un bien dessiné sur la carte de la fiche d'une zone. */
export type PointDeLaFiche = {
  latitude: number
  longitude: number
  categorie: CategorieCarte
  /** Dans la zone (en plein) ou seulement autour (estompé). */
  dedans: boolean
}

/**
 * Les biens à dessiner sur la carte d'une fiche : tous ceux de la zone, puis ceux qui sont
 * seulement autour (dans le rectangle du contour agrandi d'une demi-largeur), au plus `autresMax`.
 * Les biens en position approximative (au centre de la commune) ne sont jamais dessinés autour.
 */
export function pointsDeLaFiche(
  points: readonly {
    id: string
    latitude: number
    longitude: number
    categorie: CategorieCarte
    approximative: boolean
  }[],
  biensDeLaZone: ReadonlySet<string>,
  rectangle: { minLat: number; maxLat: number; minLon: number; maxLon: number } | null,
  autresMax = 300,
): PointDeLaFiche[] {
  const resultat: PointDeLaFiche[] = []
  let autres = 0
  const margeLat = rectangle === null ? 0 : (rectangle.maxLat - rectangle.minLat) / 2
  const margeLon = rectangle === null ? 0 : (rectangle.maxLon - rectangle.minLon) / 2
  for (const p of points) {
    const dedans = biensDeLaZone.has(p.id)
    if (!dedans) {
      if (rectangle === null || p.approximative || autres >= autresMax) continue
      if (
        p.latitude < rectangle.minLat - margeLat ||
        p.latitude > rectangle.maxLat + margeLat ||
        p.longitude < rectangle.minLon - margeLon ||
        p.longitude > rectangle.maxLon + margeLon
      )
        continue
      autres += 1
    }
    resultat.push({
      latitude: p.latitude,
      longitude: p.longitude,
      categorie: p.categorie,
      dedans,
    })
  }
  return resultat
}
