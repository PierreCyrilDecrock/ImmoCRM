import { depuisQuand, ecartJours, formaterDateCourte } from '../../lib/dates'
import { texteRaisonRefus } from '../../lib/propositions'
import { formaterPrix, formaterSurface } from '../../lib/nombres'
import { libelleTypeActivite } from '../activites/activites'
import type { Contact } from '../contacts/contacts'
import { libelleTypeMandat } from '../mandats/regles-mandat'
import { champUtilise, libelleType, statutAffiche, type Bien } from './biens'

/**
 * Fiche Bien (étape D.7, refaite à l'étape H.10 d'après les maquettes b03 à b05) : ses
 * onglets et les petites phrases de l'en-tête et de la vue d'ensemble. Règles pures, testées ;
 * l'affichage est dans `src/pages/FicheBien.tsx` et `src/features/biens/`.
 */

export type OngletBien = 'vue' | 'activite' | 'acquereurs' | 'taches' | 'details'

/** Les mêmes onglets sur tous les écrans (touches 1 à 5), gardés dans l'adresse. */
export const ONGLETS_BIEN: readonly OngletBien[] = [
  'vue',
  'activite',
  'acquereurs',
  'taches',
  'details',
]

export const LIBELLES_ONGLETS_BIEN: Record<OngletBien, string> = {
  vue: 'Vue d’ensemble',
  activite: 'Activité',
  acquereurs: 'Acquéreurs',
  taches: 'Tâches',
  details: 'Détails et photos',
}

/**
 * Les noms d'onglets d'avant l'étape H.10, gardés dans des favoris : « Projets et
 * acquéreurs » s'appelait `projets` ; `details` garde son nom.
 */
export const ANCIENS_ONGLETS_BIEN: Readonly<Record<string, OngletBien>> = {
  projets: 'acquereurs',
}

/**
 * « 245 000 € · 82 m² » : le prix et la surface (celle du terrain pour un terrain), ce qui
 * est connu. Vide si rien ne l'est.
 */
export function prixEtSurface(
  bien: Pick<Bien, 'type' | 'categorie' | 'prix' | 'surface' | 'surface_terrain'>,
): string {
  const surface = surfaceDuBien(bien)
  return [
    bien.prix === null ? null : formaterPrix(bien.prix),
    surface === null ? null : formaterSurface(surface),
  ]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}

/** La surface qui décrit le bien : habitable, ou celle du terrain pour un terrain. */
function surfaceDuBien(
  bien: Pick<Bien, 'type' | 'categorie' | 'surface' | 'surface_terrain'>,
): number | null {
  if (champUtilise(bien, 'surface') && bien.surface !== null) return bien.surface
  if (champUtilise(bien, 'surface_terrain') && bien.surface_terrain !== null) {
    return bien.surface_terrain
  }
  return null
}

/**
 * Le bien en un mot : « T4 » pour un appartement dont on connaît les pièces, « Maison
 * 5 pièces » pour une maison, sinon son type (« Terrain », « Commerce ou local »).
 */
export function typologie(bien: Pick<Bien, 'type' | 'categorie' | 'pieces'>): string {
  const pieces = champUtilise(bien, 'pieces') ? bien.pieces : null
  if (bien.type === 'appartement' && pieces !== null && pieces > 0) return `T${pieces}`
  if (bien.type === 'maison' && pieces !== null && pieces > 0) {
    return `Maison ${pieces} pièce${pieces > 1 ? 's' : ''}`
  }
  return libelleType(bien.type)
}

/**
 * La ligne de l'en-tête de la fiche (maquette b03) : « T4 · 86 m² · 289 000 € ». Le prix
 * manquant n'est pas écrit (l'en-tête ne dit pas ce qui manque).
 */
export function resumeEnTete(
  bien: Pick<Bien, 'type' | 'categorie' | 'pieces' | 'prix' | 'surface' | 'surface_terrain'>,
): string {
  const surface = surfaceDuBien(bien)
  return [
    typologie(bien),
    surface === null ? null : formaterSurface(surface),
    bien.prix === null ? null : formaterPrix(bien.prix),
  ]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}

/**
 * Le statut dans l'en-tête : « En mandat exclusif » quand le bien est en mandat et que son
 * mandat en cours est connu ; sinon le statut seul (« En estimation », « Sous offre »).
 */
export function statutEnTete(statut: string, typeMandat: string | null): string {
  const libelle = statutAffiche(statut).libelle
  if (statut !== 'en_mandat' || typeMandat === null) return libelle
  const type = libelleTypeMandat(typeMandat)
  return type === undefined || type === '' ? libelle : `${libelle} ${type.toLowerCase()}`
}

/**
 * L'accord pour être appelé d'un propriétaire, en quelques mots, à côté de son nom (carte
 * « Propriétaires », maquette b03) : « Accord d'appel », « Pas demandé », « Refuse d'être
 * appelé », « S'oppose au démarchage ». `permis` : Appeler compose le numéro.
 */
export function accordAppelCourt(
  contact: Pick<Contact, 'accord_appel' | 'opposition_demarchage'>,
): { permis: boolean; texte: string } {
  if (contact.opposition_demarchage) return { permis: false, texte: 'S’oppose au démarchage' }
  if (contact.accord_appel === 'oui') return { permis: true, texte: 'Accord d’appel' }
  if (contact.accord_appel === 'non') return { permis: false, texte: 'Refuse d’être appelé' }
  return { permis: false, texte: 'Pas demandé' }
}

/**
 * La dernière ligne de la vue d'ensemble : « Dernier échange : appel avec Camille Martin,
 * aujourd'hui. » ; sans contact, « Dernier échange : note, il y a 3 jours. ».
 */
export function phraseDernierEchange(
  echange: { type: string; date: string; avec: string | null },
  aujourdhui: string,
): string {
  const type = libelleTypeActivite(echange.type)
  const quoi = type === 'SMS' ? type : type.charAt(0).toLocaleLowerCase('fr') + type.slice(1)
  const quand = depuisQuand(ecartJours(echange.date, aujourdhui))
  return `Dernier échange : ${quoi}${echange.avec === null ? '' : ` avec ${echange.avec}`}, ${quand}.`
}

/** Une mention obligatoire de l'annonce, et si la fiche la porte. */
export type MentionObligatoire = { cle: string; libelle: string; presente: boolean }

/**
 * Les mentions obligatoires d'une annonce, vérifiées sous la description (maquette b05) :
 * DPE et GES (sauf pour un terrain), les honoraires (sur le mandat en cours) et le statut
 * d'agent commercial (Réglages). Les mêmes contrôles que la ligne « Annonce rédigée » de la
 * checklist (`manquesAnnonce`) ; sans mandat en cours, les honoraires manquent.
 */
export function mentionsObligatoires({
  bien,
  mandat,
  mention,
}: {
  bien: Pick<Bien, 'type' | 'dpe_classe' | 'ges_classe'>
  mandat: { honoraires_montant: number | null; honoraires_pourcentage: number | null } | null
  mention: string
}): MentionObligatoire[] {
  const terrain = bien.type === 'terrain'
  return [
    ...(terrain
      ? []
      : [
          { cle: 'dpe', libelle: 'DPE', presente: bien.dpe_classe !== null },
          { cle: 'ges', libelle: 'GES', presente: bien.ges_classe !== null },
        ]),
    {
      cle: 'honoraires',
      libelle: 'honoraires',
      presente:
        mandat !== null &&
        (mandat.honoraires_montant !== null || mandat.honoraires_pourcentage !== null),
    },
    { cle: 'statut', libelle: 'statut', presente: mention.trim() !== '' },
  ]
}

/**
 * La ligne d'un acquéreur à qui le bien a été proposé (onglet Acquéreurs, maquette b04) :
 * « Proposé le 2 déc. · visité le 14 déc. · pas de stationnement » (la raison d'un refus).
 */
export function ligneDejaPropose(
  propose: { propose_le: string; raison_refus_choix: string[]; raison_refus: string },
  visiteLe: string | null,
  aujourdhui: string,
): string {
  return [
    `Proposé le ${formaterDateCourte(propose.propose_le, aujourdhui)}`,
    visiteLe === null ? null : `visité le ${formaterDateCourte(visiteLe, aujourdhui)}`,
    texteRaisonRefus(propose) || null,
  ]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}

/** Une visite du bien, lue au journal : à quel projet d'achat et avec qui. */
export type VisiteDuBien = {
  date_activite: string
  projet_acquereur_id: string | null
  contact_id: string | null
}

/**
 * La dernière visite du bien par un acquéreur : celle liée à son projet, ou à défaut une
 * visite avec le même contact (une visite consignée sans lier le projet). `null` sinon.
 */
export function derniereVisite(
  visites: readonly VisiteDuBien[],
  acquereur: { projetId: string; contactId: string | null },
): string | null {
  let derniere: string | null = null
  for (const visite of visites) {
    const sienne =
      visite.projet_acquereur_id === acquereur.projetId ||
      (visite.projet_acquereur_id === null &&
        acquereur.contactId !== null &&
        visite.contact_id === acquereur.contactId)
    if (sienne && (derniere === null || visite.date_activite > derniere)) {
      derniere = visite.date_activite
    }
  }
  return derniere
}

/**
 * Le nombre d'acquéreurs correspondants montrés dans la vue d'ensemble (maquette b03) ; les
 * autres sont dans l'onglet Acquéreurs (« Voir les 5 › »).
 */
export const CORRESPONDANTS_DANS_LA_VUE = 2

/** Le nombre de prix montrés dans la vue d'ensemble avant « Afficher les … autres ». */
export const PRIX_DANS_LA_VUE = 3

/**
 * « À venir » de l'onglet Activité, quand la prochaine tâche (montrée dans la vue
 * d'ensemble) était la seule : la liste ne la répète pas (revue n° 2, proposition 11).
 */
export const RIEN_D_AUTRE_BIEN = 'Rien d’autre de prévu.'

/**
 * Le haut de la fiche : la photo principale s'il y en a une ; sinon rien à sa place (plus de
 * carré gris). Tant que les photos ne sont pas lues (`null`), rien non plus : un bien sans
 * photo ne voit pas de carré apparaître puis disparaître.
 */
export function avecPhoto(nombrePhotos: number | null): boolean {
  return nombrePhotos !== null && nombrePhotos > 0
}
