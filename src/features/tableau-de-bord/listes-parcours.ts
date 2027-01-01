import { formaterDateCourte } from '../../lib/dates'
import { accorder, formaterDecimal } from '../../lib/nombres'
import { nomEtape, nomMotifPerte } from '../historique/phrases'
import { moisDe, moisLong } from './mois'
import type { DureeProjet, Parcours, Perte, ProjetParcours } from './parcours-projets'

/**
 * Les listes derrière les cartes « Durée de chaque étape » et « Projets perdus » de l'onglet
 * Transformation (étape J.10). Chaque liste redit le chiffre de sa carte. Fonctions pures ;
 * les noms, lus à part pour les seules lignes montrées, n'y sont pas.
 */

export const CLES_PARCOURS = [
  'durees-vendeurs',
  'durees-acquereurs',
  'pertes-vendeurs',
  'pertes-acquereurs',
  'reprises-vendeurs',
  'reprises-acquereurs',
] as const

export type CleListeParcours = (typeof CLES_PARCOURS)[number]

export function estListeParcours(cle: string): cle is CleListeParcours {
  return (CLES_PARCOURS as readonly string[]).includes(cle)
}

/** Ce que l'adresse précise : une étape, un mois (`AAAA-MM`). */
export type Precision = { etape?: string | null; mois?: string | null }

export function lienParcours(
  cle: CleListeParcours,
  periode: string,
  { etape, mois }: Precision = {},
): string {
  return `/tableau-de-bord/${cle}?periode=${periode}${etape ? `&etape=${etape}` : ''}${mois ? `&mois=${mois}` : ''}`
}

export type LigneParcoursListe = {
  cle: string
  projet: ProjetParcours
  detail: string
  fin: string | null
}

export type ListeParcours = {
  titre: string
  nombre: string | number
  resume: string
  explication: string
  groupes: { titre: string; lignes: LigneParcoursListe[] }[]
}

export const texteJours = (jours: number) => `${formaterDecimal(jours)} j`

/** « Perdu le 8 juin à l'étape Suivi · Mandat signé ailleurs · Repris le 20 juin ». */
export function detailPerte(
  { jour, etape, motif, repriseLe }: Omit<Perte, 'projet'>,
  aujourdhui: string,
): string {
  return [
    `Perdu le ${formaterDateCourte(jour, aujourdhui)}${etape === null ? '' : ` à l’étape ${nomEtape(etape)}`}`,
    motif === null ? null : nomMotifPerte(motif),
    repriseLe === null ? null : `Repris le ${formaterDateCourte(repriseLe, aujourdhui)}`,
  ]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}

const INCONNUE: ListeParcours = {
  titre: 'Liste inconnue',
  nombre: 0,
  resume: 'Cette étape n’existe pas.',
  explication: '',
  groupes: [],
}

export function listeParcours(
  cle: CleListeParcours,
  parcours: Parcours,
  { etape = null, mois = null }: Precision,
  aujourdhui: string,
): ListeParcours {
  const depuis = `Depuis ${moisLong(moisDe(parcours.depuis))}.`

  if (cle === 'durees-vendeurs' || cle === 'durees-acquereurs') {
    const duree = parcours.durees.find((d) => d.etape === etape)
    if (duree === undefined) return INCONNUE
    const { libelle, passages, mediane, enCours, debutsInconnus } = duree
    const ligneEnCours = ({ projet, jours }: DureeProjet): LigneParcoursListe => ({
      cle: projet.id,
      projet,
      detail: projet.etat === 'a_recontacter' ? 'Mis de côté' : 'Encore dans l’étape',
      fin: jours === null ? null : `déjà ${texteJours(jours)}`,
    })
    return {
      titre: `Durée de l’étape ${libelle}`,
      nombre: mediane === null ? passages.length : texteJours(mediane),
      resume:
        mediane === null
          ? `${accorder(passages.length, 'projet')} : trop peu pour une médiane.`
          : `Médiane de ${texteJours(mediane)} sur ${accorder(passages.length, 'projet')} : la moitié a pris moins de temps, l’autre moitié plus.`,
      explication: `${depuis} L’étape est finie quand le projet est passé à la suite, ou s’est perdu.${
        debutsInconnus === 0
          ? ''
          : ` ${accorder(debutsInconnus, 'projet')} de plus, ${debutsInconnus > 1 ? 'entrés' : 'entré'} dans l’étape avant le suivi : durée inconnue.`
      }`,
      groupes: [
        {
          titre: 'Étape finie, de la plus courte à la plus longue',
          lignes: passages.map(({ projet, jours, finLe }) => ({
            cle: projet.id,
            projet,
            detail: `Finie le ${formaterDateCourte(finLe, aujourdhui)}`,
            fin: texteJours(jours),
          })),
        },
        { titre: 'Encore dans l’étape : pas comptés', lignes: enCours.map(ligneEnCours) },
      ],
    }
  }

  const repris = cle === 'reprises-vendeurs' || cle === 'reprises-acquereurs'
  const pertes = (repris ? parcours.reprises : parcours.pertes).filter(
    (perte) =>
      (etape === null || perte.etape === etape) && (mois === null || moisDe(perte.jour) === mois),
  )
  const titre = repris ? 'Projets perdus, puis repris' : 'Projets perdus'
  return {
    titre: `${titre}${etape === null ? '' : ` à l’étape ${nomEtape(etape)}`}${mois === null ? '' : ` en ${moisLong(mois)}`}`,
    nombre: pertes.length,
    resume: accorder(pertes.length, 'perte') + '.',
    explication: `${mois === null ? `${depuis} ` : ''}Un projet perdu deux fois compte deux fois.`,
    groupes: [
      {
        titre: 'De la plus récente à la plus ancienne',
        lignes: pertes.map((perte) => ({
          cle: `${perte.projet.id}-${perte.jour}`,
          projet: perte.projet,
          detail: detailPerte(perte, aujourdhui),
          fin: null,
        })),
      },
    ],
  }
}
