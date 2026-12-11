import type { GenreEtiquette } from '../../components/Etiquette'
import { depuisQuand, ecartJours, estDateValide, formaterJourLong } from '../../lib/dates'
import { estTypeActivite, TYPES_ACTIVITE, type Activite, type TypeActivite } from './activites'

/**
 * L'historique d'une fiche (étape D.6) : les activités groupées par jour, chacune en carte,
 * avec son résultat en pastille.
 */

/**
 * Le titre d'une journée : « Aujourd'hui », « Hier », sinon « Jeudi 13 novembre · il y a
 * 8 jours » (l'année s'ajoute quand elle n'est pas celle d'aujourd'hui).
 */
export function titreJourHistorique(date: string, aujourdhui: string): string {
  if (!estDateValide(date)) return date
  const ecart = ecartJours(date, aujourdhui)
  if (ecart === 0) return "Aujourd'hui"
  if (ecart === 1) return 'Hier'
  const annee = date.slice(0, 4) === aujourdhui.slice(0, 4) ? '' : ` ${date.slice(0, 4)}`
  const jour = `${formaterJourLong(date)}${annee}`
  // Une date à venir (activité mal datée) n'a pas de « il y a ».
  return ecart < 0 ? jour : `${jour} · ${depuisQuand(ecart)}`
}

export type PastilleResultat = { libelle: string; genre: GenreEtiquette }

const RESULTATS: Record<string, PastilleResultat> = {
  joint: { libelle: 'Joint', genre: 'succes' },
  messagerie: { libelle: 'Messagerie', genre: 'neutre' },
  pas_de_reponse: { libelle: 'Pas de réponse', genre: 'alerte' },
  rappeler: { libelle: 'À rappeler', genre: 'info' },
}

const INTERETS: Record<string, PastilleResultat> = {
  fort: { libelle: 'Intéressé', genre: 'succes' },
  moyen: { libelle: 'Intérêt moyen', genre: 'info' },
  faible: { libelle: 'Peu intéressé', genre: 'alerte' },
  aucun: { libelle: 'Pas intéressé', genre: 'neutre' },
}

/**
 * Le résultat d'une activité en pastille : celui d'un appel (« Pas de réponse »), l'intérêt
 * après une visite (« Intéressé »). `null` quand il n'y a rien à dire.
 */
export function pastilleResultat(
  activite: Pick<Activite, 'type' | 'resultat' | 'visite_interet'>,
): PastilleResultat | null {
  if (activite.type === 'appel' && activite.resultat !== null) {
    return RESULTATS[activite.resultat] ?? null
  }
  if (activite.type === 'visite' && activite.visite_interet !== null) {
    return INTERETS[activite.visite_interet] ?? null
  }
  return null
}

// ---------------------------------------------------------------------------
// Filtre par type, en pastilles (revue de design n° 2, proposition 13)
// ---------------------------------------------------------------------------

/** Sous ce nombre d'échanges, l'historique se lit d'un coup d'œil : pas de filtre. */
export const SEUIL_FILTRE_TYPES = 4

/**
 * Combien d'activités de chaque type. `complet` : tous les types ont été lus ; faux quand la
 * lecture a atteint sa borne (les plus anciennes n'ont pas été vues : les nombres seraient
 * faux, et un type ancien manquerait).
 */
export type ComptesTypes = {
  parType: Partial<Record<TypeActivite, number>>
  total: number
  complet: boolean
}

/** Les comptes d'une liste de types (lue en entier si `complet`). Un type inconnu est ignoré. */
export function compterTypes(types: readonly string[], complet: boolean): ComptesTypes {
  const parType: Partial<Record<TypeActivite, number>> = {}
  let total = 0
  for (const type of types) {
    if (!estTypeActivite(type)) continue
    parType[type] = (parType[type] ?? 0) + 1
    total += 1
  }
  return { parType, total, complet }
}

/** Le nom d'un type au pluriel, court, pour une pastille (« Appels », « Documents »). */
const PLURIELS: Record<TypeActivite, string> = {
  appel: 'Appels',
  sms: 'SMS',
  courriel: 'Courriels',
  note: 'Notes',
  rendez_vous: 'Rendez-vous',
  visite: 'Visites',
  estimation: 'Estimations',
  porte_a_porte: 'Porte-à-porte',
  document: 'Documents',
  autre: 'Autres',
}

/** Le nom d'un type au singulier, court : celui d'une pastille qui compte « 1 ». */
const SINGULIERS: Record<TypeActivite, string> = {
  ...PLURIELS,
  appel: 'Appel',
  courriel: 'Courriel',
  note: 'Note',
  visite: 'Visite',
  estimation: 'Estimation',
  document: 'Document',
  autre: 'Autre',
}

export type PastilleType = {
  /** Vide : tous les types. */
  valeur: TypeActivite | ''
  /** « Appels », « Tout ». */
  libelle: string
  /** « 3 », ou `null` quand le nombre n'est pas sûr. */
  nombre: string | null
  /** Ce qu'entend un lecteur d'écran : « Appels, 3 », « Tous les types, 12 ». */
  annonce: string
}

function pastille(valeur: TypeActivite | '', nombre: number | null): PastilleType {
  const libelle = valeur === '' ? 'Tout' : nombre === 1 ? SINGULIERS[valeur] : PLURIELS[valeur]
  const texte = nombre === null ? null : nombre.toLocaleString('fr-FR')
  const nom = valeur === '' ? 'Tous les types' : libelle
  return { valeur, libelle, nombre: texte, annonce: texte === null ? nom : `${nom}, ${texte}` }
}

/**
 * Les pastilles du filtre : « Tout », puis seulement les types présents, avec leur nombre
 * (« Appels 3 »), dans l'ordre habituel des types (les plus fréquents d'abord). Le type
 * choisi reste, même s'il n'en reste plus (« Visites 0 ») : on peut toujours revenir à
 * « Tout ». Comptes incomplets (lecture bornée atteinte) ou illisibles : tous les types,
 * sans nombre.
 */
export function pastillesTypes(
  comptes: ComptesTypes | null,
  choisi: TypeActivite | '',
): PastilleType[] {
  if (comptes === null || !comptes.complet) {
    return [pastille('', null), ...TYPES_ACTIVITE.map((option) => pastille(option.valeur, null))]
  }
  const presents = TYPES_ACTIVITE.map((option) => option.valeur).filter(
    (type) => (comptes.parType[type] ?? 0) > 0 || type === choisi,
  )
  return [
    pastille('', comptes.total),
    ...presents.map((type) => pastille(type, comptes.parType[type] ?? 0)),
  ]
}

/**
 * La rangée de pastilles s'affiche-t-elle ? Pas sous `SEUIL_FILTRE_TYPES` échanges, ni tant
 * que les comptes ne sont pas connus ; toujours quand un type est choisi (pour revenir à
 * « Tout »).
 */
export function filtreTypesVisible(
  comptes: ComptesTypes | null,
  choisi: TypeActivite | '',
): boolean {
  if (choisi !== '') return true
  if (comptes === null) return false
  return !comptes.complet || comptes.total >= SEUIL_FILTRE_TYPES
}

/** Les pastilles à montrer, ou `null` quand la rangée est masquée (`filtreTypesVisible`). */
export function filtreTypes(
  comptes: ComptesTypes | null,
  choisi: TypeActivite | '',
): PastilleType[] | null {
  return filtreTypesVisible(comptes, choisi) ? pastillesTypes(comptes, choisi) : null
}

// ---------------------------------------------------------------------------
// Ce qu'une carte montre (revue de design n° 3, proposition 11, règle 4)
// ---------------------------------------------------------------------------

/** Une personne ou un bien d'une fiche : son identifiant et ce qu'on en écrit. */
export type RepereLien = { id: string; libelle: string }

/**
 * Ce que la fiche ouverte est, et ce qu'elle a : `propre`, le lien qu'elle est elle-même
 * (jamais écrit sur une carte) ; `contacts` et `biens`, ses personnes et ses biens (les biens
 * d'un vendeur, les propriétaires d'un bien, le contact et le bien d'un projet), `null` s'ils
 * ne sont pas connus.
 */
export type LiensFiche = {
  propre?: 'contact' | 'bien'
  contacts: readonly RepereLien[] | null
  biens: readonly RepereLien[] | null
}

/** Ce qu'il faut savoir d'une activité : à qui et à quel bien elle est liée. */
export type LiensActivite = { contactId: string | null; bienId: string | null }

/**
 * Ce que montrent les cartes de l'historique : pour chaque genre de lien, l'identifiant qui
 * ne s'écrit pas sur les cartes (celui de la fiche), et la phrase dite une fois sous le titre
 * « Historique » (« Liés à 80 avenue du Test, sauf mention. »), ou `null`.
 */
export type LiensHistorique = {
  taire: { contact: string | null; bien: string | null }
  phrase: string | null
}

/**
 * Le lien qu'une carte n'a pas à répéter, pour un genre : celui de la fiche quand elle n'en a
 * qu'un (le seul bien d'un vendeur) et qu'au moins une carte le porte. Une fiche qui en a
 * plusieurs les écrit sur chaque carte, comme une fiche dont les liens ne sont pas connus.
 */
function lienATaire(
  reperes: readonly RepereLien[] | null,
  ids: readonly (string | null)[],
): RepereLien | null {
  const seul = reperes?.length === 1 ? reperes[0] : undefined
  return seul !== undefined && ids.includes(seul.id) ? seul : null
}

/**
 * Ce qu'une carte de l'historique montre selon la fiche ouverte (étape G.6) : une carte ne
 * dit le bien (ou la personne) que s'il diffère de celui de la fiche, ou si la fiche en a
 * plusieurs. Quand des cartes le taisent, une ligne grise le dit une fois sous le titre ;
 * « sauf mention » couvre les échanges sur un autre bien, qui le montrent. Le lien que la
 * fiche est elle-même n'est jamais écrit, ni dans la phrase. Le Journal (Plus) n'appelle pas
 * cette fonction : il garde toutes ses lignes.
 */
export function liensHistorique(
  activites: readonly LiensActivite[],
  fiche: LiensFiche,
): LiensHistorique {
  const contact =
    fiche.propre === 'contact'
      ? null
      : lienATaire(
          fiche.contacts,
          activites.map((activite) => activite.contactId),
        )
  const bien =
    fiche.propre === 'bien'
      ? null
      : lienATaire(
          fiche.biens,
          activites.map((activite) => activite.bienId),
        )
  const lies = [contact?.libelle, bien?.libelle].filter(
    (libelle): libelle is string => libelle !== undefined && libelle !== '',
  )
  return {
    taire: { contact: contact?.id ?? null, bien: bien?.id ?? null },
    phrase: lies.length === 0 ? null : `Liés à ${lies.join(' et ')}, sauf mention.`,
  }
}

/**
 * Les liens qu'une carte écrit, dans l'ordre : la personne, puis le bien. Rien du lien que la
 * fiche est elle-même, ni de celui que dit la phrase sous le titre (`taire`).
 */
export function liensDeCarte<C, B>(
  carte: { contact: (C & { id: string }) | null; bien: (B & { id: string }) | null },
  fiche: Pick<LiensFiche, 'propre'>,
  taire: LiensHistorique['taire'],
): { contact: C | null; bien: B | null } {
  const { contact, bien } = carte
  return {
    contact:
      contact === null || fiche.propre === 'contact' || contact.id === taire.contact
        ? null
        : contact,
    bien: bien === null || fiche.propre === 'bien' || bien.id === taire.bien ? null : bien,
  }
}
