import { depuisQuand, ecartJours, formaterDateCourte } from '../../lib/dates'
import { minusculeInitiale } from '../../lib/etapes'
import { ongletDemande } from '../../lib/fiche'
import { libelleTypeActivite, type Activite } from '../activites/activites'
import { libelleTemperature, type Contact, type Temperature } from './contacts'
import { ilYaCourt } from './jamais-contactes'

/**
 * Fiche Contact (étape D.5) : les onglets et les petites phrases du profil. Règles pures, testées ; l'affichage est dans `src/pages/FicheContact.tsx`.
 */

export type OngletContact = 'vue' | 'activite' | 'projets' | 'taches' | 'biens'

export const LIBELLES_ONGLETS: Record<OngletContact, string> = {
  vue: 'Vue d’ensemble',
  activite: 'Activité',
  projets: 'Projets',
  taches: 'Tâches',
  biens: 'Biens',
}

/**
 * Les onglets, dans l'ordre, les mêmes sur tous les écrans (étape H.8, maquette c02) : la
 * Vue d'ensemble d'abord, qui porte ce que montraient le profil (ordinateur) et l'onglet
 * Infos (téléphone, tablette), puis Activité, Projets, Tâches, Biens (touches 1 à 5).
 */
export const ONGLETS_CONTACT: readonly OngletContact[] = [
  'vue',
  'activite',
  'projets',
  'taches',
  'biens',
]

/**
 * L'onglet à montrer d'après l'adresse (`?onglet=projets`). Une valeur inconnue mène à la
 * Vue d'ensemble, de même que l'ancien onglet « Infos » (un lien gardé avant l'étape H.8),
 * dont le contenu y est passé.
 */
export function ongletAffiche(demande: string | null): OngletContact {
  return ongletDemande(demande, ONGLETS_CONTACT)
}

/** Les températures de la commande segmentée : un contact « en veille » n'en a aucune d'allumée. */
export const TEMPERATURES_FICHE = [
  { valeur: 'froid', libelle: 'Froid' },
  { valeur: 'tiede', libelle: 'Tiède' },
  { valeur: 'chaud', libelle: 'Chaud' },
] as const

/**
 * La jauge d'une température (revue de design n° 3, proposition 10, règle 16) : trois barres
 * en encre, jamais une couleur d'alerte. Trois barres et le mot en gras pour Chaud, deux pour
 * Tiède, une pour Froid ; En veille, aucune barre et le mot seul, en gris (`attenue`). Le rouge
 * et l'ambre restent aux retards et aux échéances.
 */
export type Jauge = {
  /** Barres pleines, sur trois : 0 (veille) à 3 (chaud). */
  barres: 0 | 1 | 2 | 3
  /** Le mot en gras : Chaud. */
  gras: boolean
  /** Le mot seul, en gris, sans jauge : En veille. */
  attenue: boolean
}

const JAUGES: Record<Temperature, Jauge> = {
  chaud: { barres: 3, gras: true, attenue: false },
  tiede: { barres: 2, gras: false, attenue: false },
  froid: { barres: 1, gras: false, attenue: false },
  veille: { barres: 0, gras: false, attenue: true },
}

export function jaugeTemperature(temperature: Temperature): Jauge {
  return JAUGES[temperature]
}

/**
 * La puce de température de l'en-tête de la fiche, sur téléphone et tablette (étape E.6) :
 * la jauge et « Chaud », « En veille », ou « Température » quand rien n'est renseigné
 * (`jauge` à `null` : trois barres vides). Le mot est toujours écrit.
 */
export function puceTemperatureFiche(temperature: Temperature | null): {
  texte: string
  jauge: Jauge | null
  /** Ce que lit un lecteur d'écran sur le bouton. */
  annonce: string
} {
  if (temperature === null) {
    return { texte: 'Température', jauge: null, annonce: 'Température non renseignée, choisir' }
  }
  const texte = temperature === 'veille' ? 'En veille' : (libelleTemperature(temperature) ?? '')
  return {
    texte,
    jauge: jaugeTemperature(temperature),
    annonce: `Température : ${texte.toLowerCase()}, changer`,
  }
}

// ---------------------------------------------------------------------------
// En-tête : le dernier échange (revue de design n° 2, proposition 14)
// ---------------------------------------------------------------------------

/** Ce qu'a été le dernier échange, en deux ou trois mots : « Appel joint », « Visite ». */
const APPELS: Record<string, string> = {
  joint: 'Appel joint',
  messagerie: 'Appel en messagerie',
  pas_de_reponse: 'Appel sans réponse',
  rappeler: 'Appel, à rappeler',
}

function quoiDernierEchange(activite: Pick<Activite, 'type' | 'resultat'>): string {
  if (activite.type === 'appel') return APPELS[activite.resultat ?? ''] ?? 'Appel'
  if (activite.type === 'autre') return 'Échange'
  return libelleTypeActivite(activite.type)
}

const INSECABLE = '\u00a0'

/**
 * Le dernier échange, en une ligne courte sous le nom : « Appel joint · il y a 7 j »,
 * « Visite · hier » ; « Jamais contacté » sans aucun échange (à n'appeler qu'avec une lecture
 * réussie). Le point reste collé à ce qui le précède et l'ancienneté ne se coupe pas : si la
 * ligne doit se couper, aucune ne commence par un point. `annonce` est la phrase entière, pour
 * les lecteurs d'écran (« Dernier échange : appel joint, il y a 7 jours »).
 */
export function dernierEchangeCourt(
  activite: Pick<Activite, 'type' | 'resultat' | 'date_activite'> | null,
  aujourdhui: string,
): { texte: string; annonce: string } {
  if (activite === null) return { texte: 'Jamais contacté', annonce: 'Jamais contacté' }
  const jours = Math.max(0, ecartJours(activite.date_activite, aujourdhui))
  const quoi = quoiDernierEchange(activite)
  const quand = ilYaCourt(jours).replaceAll(' ', INSECABLE)
  return {
    texte: `${quoi}${INSECABLE}· ${quand}`,
    annonce: `Dernier échange : ${quoi.toLocaleLowerCase('fr')}, ${depuisQuand(jours)}`,
  }
}

// ---------------------------------------------------------------------------
// Étape H.8 : l'en-tête et la Vue d'ensemble (maquette c02)
// ---------------------------------------------------------------------------

/**
 * Sous le nom, dans l'en-tête : « Dernier échange il y a 8 jours », « … hier »,
 * « … aujourd'hui » ; « Jamais contacté » sans aucun échange (à n'appeler qu'avec une lecture
 * réussie). Les notes ne comptent pas (`lireDernierEchange`).
 */
export function dernierEchangeEnTete(
  activite: Pick<Activite, 'date_activite'> | null,
  aujourdhui: string,
): string {
  if (activite === null) return 'Jamais contacté'
  const jours = Math.max(0, ecartJours(activite.date_activite, aujourdhui))
  return `Dernier échange ${depuisQuand(jours)}`
}

/** L'accord pour être appelé, en une ligne : verte si l'appel est permis, ambre sinon. */
export type LigneAccordFiche = { permis: boolean; texte: string }

/**
 * La ligne de l'accord pour être appelé, dans « À savoir » (Vue d'ensemble) : « Accord pour
 * être appelé · noté le 2 oct. » ; sinon ce qui bloque l'appel (« S'oppose au démarchage
 * · noté le … », « Refuse d'être appelé · noté le … », « Accord pour être appelé : pas
 * demandé »). Le détail (preuve, client existant, appels passés outre) se déplie dessous.
 */
export function ligneAccordFiche(
  contact: Pick<
    Contact,
    'accord_appel' | 'accord_appel_date' | 'opposition_demarchage' | 'opposition_demarchage_date'
  >,
  aujourdhui: string,
): LigneAccordFiche {
  const note = (date: string | null) =>
    date === null || date === '' ? '' : ` · noté le ${formaterDateCourte(date, aujourdhui)}`
  if (contact.opposition_demarchage) {
    return {
      permis: false,
      texte: `S’oppose au démarchage${note(contact.opposition_demarchage_date)}`,
    }
  }
  if (contact.accord_appel === 'oui') {
    return { permis: true, texte: `Accord pour être appelé${note(contact.accord_appel_date)}` }
  }
  if (contact.accord_appel === 'non') {
    return { permis: false, texte: `Refuse d’être appelé${note(contact.accord_appel_date)}` }
  }
  return { permis: false, texte: 'Accord pour être appelé : pas demandé' }
}

/**
 * La ligne sous la frise d'un projet en cours, dans « Projets en cours » : l'étape, son
 * ancienneté et ce qu'il faut pour passer à la suivante, les critères acquis cochés, les
 * autres après « manque » : « Estimation · 12 j · pour passer à Suivi : avis de valeur
 * remis ✓ ». Sans étape suivante (dernière étape), l'étape et l'ancienneté seules.
 */
export function ligneProjetEnCours(projet: {
  etape: string
  anciennete: string
  passage: { suivante: string; criteres: readonly { libelle: string; acquis: boolean }[] } | null
}): string {
  const debut = [projet.etape, projet.anciennete].filter((morceau) => morceau !== '')
  if (projet.passage === null || projet.passage.criteres.length === 0) return debut.join(' · ')
  const acquis = projet.passage.criteres
    .filter((critere) => critere.acquis)
    .map((critere) => `${minusculeInitiale(critere.libelle)}${INSECABLE}✓`)
  const manquants = projet.passage.criteres
    .filter((critere) => !critere.acquis)
    .map((critere) => minusculeInitiale(critere.libelle))
  const criteres = [
    acquis.join(', '),
    manquants.length === 0 ? '' : `manque : ${manquants.join(', ')}`,
  ].filter((morceau) => morceau !== '')
  return [...debut, `pour passer à ${projet.passage.suivante} : ${criteres.join(' · ')}`].join(
    ' · ',
  )
}
