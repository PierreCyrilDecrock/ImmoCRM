import { dateDuJour } from '../../lib/dates'
import type { Json } from '../../lib/types-base'
import type { LigneHistorique } from '../historique/historique'
import { moisDe, moisJusqua } from '../tableau-de-bord/mois'
import { surfaceContour } from './contour'

/**
 * La progression d'une zone mois par mois (étape J.10, lignes 33 et 34) : un relevé par mois,
 * et un repère quand le contour a changé entre deux relevés. Fonctions pures.
 */

export type CompteurZone = 'biens' | 'contacts' | 'mandats' | 'ventes'

export const COMPTEURS_ZONE: readonly { cle: CompteurZone; libelle: string; singulier: string }[] =
  [
    { cle: 'biens', libelle: 'Biens', singulier: 'bien' },
    { cle: 'contacts', libelle: 'Contacts', singulier: 'contact' },
    { cle: 'mandats', libelle: 'Mandats', singulier: 'mandat' },
    { cle: 'ventes', libelle: 'Ventes', singulier: 'vente' },
  ]

export type ChangementContour = { jour: string; sens: 'agrandi' | 'réduit' | 'modifié' }

export type MoisZone = {
  mois: string
  /** Le jour du relevé ; `null` : pas de relevé ce mois-là. */
  releveLe: string | null
  valeurs: Record<CompteurZone, number> | null
  /** Les nouveaux tracés depuis le relevé d'avant : ce relevé est le premier à les compter. */
  contours: ChangementContour[]
}

export type ProgressionZone = {
  /** Du premier relevé à ce mois-ci, douze au plus. */
  mois: MoisZone[]
  releves: number
  /** Les tracés changés depuis le dernier relevé : le prochain les comptera. */
  contoursApres: ChangementContour[]
}

function lireValeurs(chiffres: Json): Record<CompteurZone, number> | null {
  if (chiffres === null || typeof chiffres !== 'object' || Array.isArray(chiffres)) return null
  const { biens, contacts, mandats, ventes } = chiffres
  return typeof biens === 'number' &&
    typeof contacts === 'number' &&
    typeof mandats === 'number' &&
    typeof ventes === 'number'
    ? { biens, contacts, mandats, ventes }
    : null
}

/** Sous cinq pour cent d'écart, le contour a surtout changé de forme. */
const ECART_DE_SURFACE = 0.05

export function sensDuChangement(avant: Json, apres: Json): ChangementContour['sens'] {
  const de = surfaceContour(avant)
  const vers = surfaceContour(apres)
  if (de === null || vers === null || de === 0) return 'modifié'
  const ecart = vers / de - 1
  if (Math.abs(ecart) <= ECART_DE_SURFACE) return 'modifié'
  return ecart > 0 ? 'agrandi' : 'réduit'
}

export function progressionZone(
  photos: readonly { periode: string; created_at: string; chiffres: Json }[],
  lignes: readonly Pick<
    LigneHistorique,
    'champ' | 'ancienne' | 'nouvelle' | 'change_le' | 'jour'
  >[],
  aujourdhui: string,
): ProgressionZone {
  const releves = photos
    .flatMap((photo) => {
      const valeurs = lireValeurs(photo.chiffres)
      return valeurs === null
        ? []
        : [{ mois: moisDe(photo.periode), moment: Date.parse(photo.created_at), valeurs }]
    })
    .sort((a, b) => (a.mois < b.mois ? -1 : 1))
  const contours = lignes
    // Le premier tracé crée la zone : ce n'est pas un changement.
    .filter((ligne) => ligne.champ === 'contour' && ligne.ancienne !== null)
    .map((ligne) => ({
      moment: Date.parse(ligne.change_le),
      changement: { jour: ligne.jour, sens: sensDuChangement(ligne.ancienne, ligne.nouvelle) },
    }))
    .sort((a, b) => a.moment - b.moment)
  const entre = (debut: number, fin: number) =>
    contours
      .filter(({ moment }) => moment > debut && moment <= fin)
      .map(({ changement }) => changement)

  const premier = releves[0]
  const montres = premier === undefined ? [] : moisJusqua(premier.mois, moisDe(aujourdhui))
  const mois = montres.map((cle): MoisZone => {
    const rang = releves.findIndex((releve) => releve.mois === cle)
    const releve = releves[rang]
    if (releve === undefined) return { mois: cle, releveLe: null, valeurs: null, contours: [] }
    const precedent = releves[rang - 1]
    return {
      mois: cle,
      releveLe: dateDuJour(new Date(releve.moment)),
      valeurs: releve.valeurs,
      contours: precedent === undefined ? [] : entre(precedent.moment, releve.moment),
    }
  })
  const dernier = releves.at(-1)
  return {
    mois,
    releves: mois.filter(({ valeurs }) => valeurs !== null).length,
    contoursApres: dernier === undefined ? [] : entre(dernier.moment, Infinity),
  }
}
