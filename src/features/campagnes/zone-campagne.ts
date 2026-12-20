import { accorder } from '../../lib/nombres'
import {
  brouillonCampagneVide,
  estTypeCampagne,
  nomPropose,
  type BrouillonCampagne,
  type TypeCampagne,
} from './campagnes'

/**
 * La zone d'une campagne vue de la campagne (étape I.5) : ce qu'on en dit dans la liste, la
 * fiche et la fenêtre « Nouvelle campagne ». Fonctions pures, sans lecture de données.
 */

/** Ce dont on a besoin d'une zone pour en parler. */
export type ZoneDeCampagne = {
  id: string
  nom: string
  type: string
  archived_at: string | null
  contour_a_valider: boolean
}

/**
 * - `aucune` : la campagne n'a pas de zone (une pige, par exemple) ;
 * - `rue` : encore rattachée à une rue (reprise I.3, moins de 3 biens placés) : « Rue X », utilisable ;
 * - `active` : une zone dessinée ;
 * - `archivee` : la zone est retirée ;
 * - `a_reprendre` : un secteur ou un quartier d'avant, ou une zone dont le contour reste à valider.
 */
export type EtatZoneCampagne = 'aucune' | 'rue' | 'active' | 'archivee' | 'a_reprendre'

export function etatZoneCampagne(zone: ZoneDeCampagne | undefined | null): EtatZoneCampagne {
  if (zone === undefined || zone === null) return 'aucune'
  if (zone.archived_at !== null) return 'archivee'
  if (zone.type === 'rue') return 'rue'
  if (zone.type === 'secteur' || zone.type === 'quartier' || zone.contour_a_valider) {
    return 'a_reprendre'
  }
  return 'active'
}

/** Le texte d'avertissement sous la zone d'une campagne ; `null` quand tout va bien. */
export function avertissementZone(zone: ZoneDeCampagne | undefined | null): string | null {
  const etat = etatZoneCampagne(zone)
  if (zone === undefined || zone === null) return null
  if (etat === 'archivee') {
    return `La zone « ${zone.nom} » est archivée : le bilan de la campagne reste consultable, mais la zone n’est plus à jour.`
  }
  if (etat === 'a_reprendre') {
    return `La zone « ${zone.nom} » est encore à reprendre : son contour n’est pas validé, donc ses rues ne sont pas calculées. Le bilan reste consultable ; reprenez la zone depuis Zones.`
  }
  return null
}

/** La mention courte de la liste : « Archivée », « À reprendre » ; `null` sinon. */
export function mentionZone(zone: ZoneDeCampagne | undefined | null): string | null {
  const etat = etatZoneCampagne(zone)
  if (etat === 'archivee') return 'Archivée'
  if (etat === 'a_reprendre') return 'À reprendre'
  return null
}

/** Les chiffres d'une zone dessinée : « 18 rues · 41 biens ». */
export function resumeZoneCampagne(rues: number | null, biens: number): string {
  return [rues === null ? '' : accorder(rues, 'rue'), accorder(biens, 'bien')]
    .filter((m) => m !== '')
    .join(' · ')
}

/**
 * Ce que vise la campagne, dit sous la zone choisie : les rues à parcourir pour un
 * porte-à-porte, les biens et les contacts pour un boitage ou des appels. Une pige ne vise
 * pas de zone : rien à dire.
 */
export function phraseVisee(
  type: TypeCampagne,
  chiffres: { rues: number | null; biens: number; contacts: number },
): string | null {
  if (type === 'pige') return null
  if (type === 'porte_a_porte') {
    if (chiffres.rues === null) return null
    return `${accorder(chiffres.rues, 'rue')} à parcourir`
  }
  return `${accorder(chiffres.biens, 'bien')} et ${accorder(chiffres.contacts, 'contact')}`
}

// ---------------------------------------------------------------------------
// Le brouillon gardé pendant le détour par la carte
// ---------------------------------------------------------------------------

export type BrouillonGarde = { brouillon: BrouillonCampagne; nomLibre: boolean }

/** Ce qu'on garde dans l'appareil le temps du détour par la carte. */
export function serialiserBrouillon(garde: BrouillonGarde): string {
  return JSON.stringify(garde)
}

/** Relit un brouillon gardé ; `null` si le texte est absent ou n'a pas la bonne forme. */
export function lireBrouillonGarde(texte: string | null): BrouillonGarde | null {
  if (texte === null) return null
  let valeur: unknown
  try {
    valeur = JSON.parse(texte)
  } catch {
    return null
  }
  if (typeof valeur !== 'object' || valeur === null) return null
  const { brouillon, nomLibre } = valeur as { brouillon?: unknown; nomLibre?: unknown }
  if (typeof brouillon !== 'object' || brouillon === null || typeof nomLibre !== 'boolean') {
    return null
  }
  const champs = Object.keys(brouillonCampagneVide('2000-01-01')) as (keyof BrouillonCampagne)[]
  const lu = brouillon as Record<string, unknown>
  if (!champs.every((c) => typeof lu[c] === 'string')) return null
  if (!estTypeCampagne(lu.type as string)) return null
  return { brouillon: brouillon as BrouillonCampagne, nomLibre }
}

/**
 * Le brouillon au retour de la carte : la zone enregistrée est choisie ; tant que le nom n'a pas
 * été touché, il suit le type et la zone.
 */
export function brouillonAuRetour(
  garde: BrouillonGarde,
  zoneInitiale: { id: string; nom: string } | undefined,
): BrouillonGarde {
  if (zoneInitiale === undefined) return garde
  const brouillon = { ...garde.brouillon, zone_id: zoneInitiale.id }
  if (!garde.nomLibre) brouillon.nom = nomPropose(brouillon.type, zoneInitiale.nom)
  return { brouillon, nomLibre: garde.nomLibre }
}
