import { ecartJours } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { libelleTypeActivite } from '../activites/activites'
import { STATUTS_BIEN } from '../biens/biens'
import { comptesStatuts, type NoeudZone, type SyntheseZone, type Zone } from './zones'

/**
 * La liste des zones de la nouvelle interface (étape H.14, maquettes r02 et r03) : trois
 * onglets (Secteurs, Quartiers, Rues seules), une ligne par zone avec son type et ce qu'elle
 * contient, et la dernière action, « à reprendre » au-delà de 30 jours. Fonctions pures,
 * testées ; l'écran est `src/pages/Zones.tsx`.
 */

export type OngletZones = 'secteurs' | 'quartiers' | 'rues'

export const ONGLETS_ZONES: readonly { valeur: OngletZones; libelle: string }[] = [
  { valeur: 'secteurs', libelle: 'Secteurs' },
  { valeur: 'quartiers', libelle: 'Quartiers' },
  { valeur: 'rues', libelle: 'Rues seules' },
]

/**
 * La zone a-t-elle sa place dans l'onglet ? Les secteurs, les quartiers (rangés ou non), et
 * les rues qui ne sont dans aucun quartier ni secteur (« Rues seules ») : une rue rangée se
 * trouve sur la fiche de sa zone.
 */
export function zoneDansOnglet(zone: Pick<Zone, 'type' | 'parent_id'>, onglet: OngletZones) {
  if (onglet === 'secteurs') return zone.type === 'secteur'
  if (onglet === 'quartiers') return zone.type === 'quartier'
  return zone.type === 'rue' && zone.parent_id === null
}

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
 * Sous le nom d'une zone : son type et ce qu'elle contient. « Secteur · 3 quartiers »,
 * « Secteur · 2 quartiers, 1 rue », « Quartier · 6 rues », « Rue · Rennes ».
 */
export function detailZone(noeud: Pick<NoeudZone, 'zone' | 'enfants'>): string {
  const { zone, enfants } = noeud
  if (zone.type === 'rue') return zone.commune === '' ? 'Rue' : `Rue · ${zone.commune}`
  const quartiers = enfants.filter((e) => e.zone.type === 'quartier').length
  const rues = enfants.filter((e) => e.zone.type === 'rue').length
  const type = zone.type === 'secteur' ? 'Secteur' : 'Quartier'
  const contenu = [
    quartiers > 0 ? accorder(quartiers, 'quartier') : '',
    rues > 0 ? accorder(rues, 'rue') : '',
  ].filter((m) => m !== '')
  return contenu.length === 0 ? `${type} · vide` : `${type} · ${contenu.join(', ')}`
}

/**
 * Sous le nom d'une rue, sur la fiche de sa zone : « 8 biens · dernière action il y a 2 j »,
 * « Aucun bien connu · aucune action notée ».
 */
export function detailRueDeZone(synthese: SyntheseZone, aujourdhui: string): string {
  const action = derniereActionCourte(synthese, aujourdhui)
  const biens = synthese.biens === 0 ? 'Aucun bien connu' : accorder(synthese.biens, 'bien')
  if (action === null) return `${biens} · aucune action notée`
  return `${biens} · dernière action ${minuscule(action.texte.split(' · ')[0] ?? '')}`
}

/**
 * Les rues (et quartiers) d'une zone, en profondeur : un secteur montre ses quartiers et les
 * rues de ses quartiers ; une rue n'en a pas.
 */
export function ruesDeLaFiche(noeud: Pick<NoeudZone, 'enfants'>): NoeudZone[] {
  return noeud.enfants.flatMap((enfant) =>
    enfant.zone.type === 'rue' ? [enfant] : [enfant, ...ruesDeLaFiche(enfant)],
  )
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
