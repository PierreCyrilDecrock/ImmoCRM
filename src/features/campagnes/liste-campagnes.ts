import { formaterDateCourte } from '../../lib/dates'
import { accorder, formaterDecimal } from '../../lib/nombres'
import {
  campagneEnCours,
  dernierPassageParPorte,
  effortCampagne,
  RESULTATS_PORTE,
  type BilanCampagne,
  type Campagne,
  type Porte,
  type ResultatPorte,
} from './campagnes'

/**
 * Les campagnes de la nouvelle interface (étape H.14, maquettes r04 et r05) : onglets En
 * cours et Terminées, tableau type, effort, contacts, retour, estimations et mandats ; bilan
 * de la fiche en tuiles et résultat des portes. Fonctions pures, testées.
 */

export type OngletCampagnes = 'en_cours' | 'terminees'

export const ONGLETS_CAMPAGNES: readonly { valeur: OngletCampagnes; libelle: string }[] = [
  { valeur: 'en_cours', libelle: 'En cours' },
  { valeur: 'terminees', libelle: 'Terminées' },
]

export function ongletDeLaCampagne(
  campagne: Pick<Campagne, 'date_debut' | 'date_fin'>,
  aujourdhui: string,
): OngletCampagnes {
  return campagneEnCours(campagne, aujourdhui) ? 'en_cours' : 'terminees'
}

/**
 * Sous le nom d'une campagne : « Commencée le 7 déc. », « Commence le 20 déc. », « Le 2 déc. »
 * (un seul jour), « Terminée le 30 nov. ».
 */
export function ligneDatesCampagne(
  campagne: Pick<Campagne, 'date_debut' | 'date_fin'>,
  aujourdhui: string,
): string {
  const debut = formaterDateCourte(campagne.date_debut, aujourdhui)
  if (campagne.date_fin !== null && campagne.date_fin < aujourdhui) {
    return `Terminée le ${formaterDateCourte(campagne.date_fin, aujourdhui)}`
  }
  if (campagne.date_fin === campagne.date_debut) return `Le ${debut}`
  return campagne.date_debut > aujourdhui ? `Commence le ${debut}` : `Commencée le ${debut}`
}

/** L'effort, en mots : « 86 portes », « 400 exemplaires » ; « — » sans nombre d'exemplaires. */
export function texteEffort(
  campagne: Pick<Campagne, 'type' | 'exemplaires'>,
  bilan: BilanCampagne,
): string {
  const effort = effortCampagne(campagne, bilan)
  return effort.nombre === null ? '—' : accorder(effort.nombre, effort.singulier, effort.pluriel)
}

/**
 * Le taux de retour d'une campagne : contacts venus pour cent unités d'effort (exemplaires
 * d'un boitage, portes frappées, appels passés, annonces notées). `null` sans effort connu.
 */
export function tauxRetourCampagne(
  campagne: Pick<Campagne, 'type' | 'exemplaires'>,
  bilan: BilanCampagne,
): number | null {
  const effort = effortCampagne(campagne, bilan).nombre
  if (effort === null || effort <= 0) return null
  return (bilan.contacts / effort) * 100
}

/** « 4,7 % », « 0,8 % », « 0 % » : une décimale, comme le tableau des maquettes. */
export function formaterTauxCourt(taux: number): string {
  return `${formaterDecimal(Math.round(taux * 10) / 10)}\u00a0%`
}

/** « 1 · 0 » : les estimations puis les mandats ; les lecteurs d'écran entendent les mots. */
export function estimationsMandats(bilan: Pick<BilanCampagne, 'estimations' | 'mandats'>): {
  texte: string
  annonce: string
} {
  return {
    texte: `${bilan.estimations} · ${bilan.mandats}`,
    annonce: `${accorder(bilan.estimations, 'estimation')}, ${accorder(bilan.mandats, 'mandat')}`,
  }
}

/**
 * Le résultat des portes, pour les barres de la fiche : chaque résultat, son nombre et sa part
 * des portes frappées (de 0 à 1), dans l'ordre des quatre gestes du mode terrain.
 */
export function partsResultatsPortes(
  bilan: Pick<BilanCampagne, 'portes' | 'portesParResultat'>,
): { valeur: ResultatPorte; libelle: string; nombre: number; part: number }[] {
  return RESULTATS_PORTE.map((r) => {
    const nombre = bilan.portesParResultat[r.valeur]
    return {
      valeur: r.valeur,
      libelle: r.libelle,
      nombre,
      part: bilan.portes > 0 ? Math.min(1, nombre / bilan.portes) : 0,
    }
  })
}

export type RueCampagne = {
  id: string
  nom: string
  /** Portes frappées (chaque passage compte). */
  portes: number
  /** Numéros dont le dernier passage dit « à revoir ». */
  aRevoir: number
  derniereLe: string | null
  /** La rue est hors de la zone de la campagne. */
  horsZone: boolean
}

/**
 * Les rues d'un porte-à-porte, pour l'onglet Rues de la fiche : celles de la zone de la
 * campagne (même pas encore frappées) et celles où des portes ont été notées ; les plus
 * récemment parcourues d'abord, puis les autres par nom.
 */
export function ruesDeLaCampagne(
  portes: readonly Porte[],
  ruesZone: readonly { id: string; nom: string }[],
  toutesZones: readonly { id: string; nom: string }[],
): RueCampagne[] {
  const parRue = new Map<string, Porte[]>()
  for (const porte of portes) {
    if (porte.zone_id === null) continue
    parRue.set(porte.zone_id, [...(parRue.get(porte.zone_id) ?? []), porte])
  }
  const dansZone = new Set(ruesZone.map((r) => r.id))
  const ids = [
    ...ruesZone.map((r) => r.id),
    ...[...parRue.keys()].filter((id) => !dansZone.has(id)),
  ]
  return ids
    .map((id) => {
      const portesRue = parRue.get(id) ?? []
      const derniers = [...dernierPassageParPorte(portesRue).values()]
      return {
        id,
        nom: toutesZones.find((z) => z.id === id)?.nom ?? 'Rue retirée',
        portes: portesRue.length,
        aRevoir: derniers.filter((p) => p.porte_resultat === 'a_revoir').length,
        derniereLe: portesRue.reduce<string | null>(
          (max, p) => (max === null || p.date_activite > max ? p.date_activite : max),
          null,
        ),
        horsZone: !dansZone.has(id),
      }
    })
    .sort(
      (a, b) =>
        (b.derniereLe ?? '').localeCompare(a.derniereLe ?? '') ||
        a.nom.localeCompare(b.nom, 'fr', { numeric: true }),
    )
}
