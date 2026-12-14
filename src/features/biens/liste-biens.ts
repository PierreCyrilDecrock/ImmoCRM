import { formaterPrix, formaterSurface } from '../../lib/nombres'
import type { GenreEtiquette } from '../../components/Etiquette'
import { libelleTypeMandat } from '../mandats/regles-mandat'
import {
  champUtilise,
  communeBien,
  libelleType,
  statutAffiche,
  STATUTS_BIEN,
  type Bien,
  type StatutBien,
} from './biens'
import { prixIllisible, type FiltresBiens } from './filtres'

/**
 * Ce que dit une ligne de la liste des biens sur téléphone et tablette (étape F.3,
 * proposition 2 de la revue n° 2) : l'adresse en entier, puis le prix, qui sert à décider et
 * ne se coupe jamais, le type court et la surface, puis la commune. L'ordinateur garde sa
 * ligne d'un seul tenant (`resumeBien`).
 */

/** Le prix d'une ligne : « 285 000 € », ou « Prix à fixer » (en gris) s'il manque. */
export function prixDeListe(prix: number | null): { texte: string; aFixer: boolean } {
  if (prix === null) return { texte: 'Prix à fixer', aFixer: true }
  return { texte: formaterPrix(prix), aFixer: false }
}

/**
 * Le type en un mot : « T3 » pour un appartement dont on connaît les pièces (sinon
 * « Appartement »), « Maison », « Terrain », « Commerce ». Ancien, neuf ou viager restent
 * sur la fiche.
 */
export function typeCourt(bien: Pick<Bien, 'type' | 'pieces'>): string {
  switch (bien.type) {
    case 'appartement':
      return bien.pieces !== null && bien.pieces > 0 ? `T${bien.pieces}` : 'Appartement'
    case 'commerce':
      return 'Commerce'
    default:
      return libelleType(bien.type)
  }
}

/**
 * Le type court et la surface : « T3 · 64 m² », « Maison · 118 m² », « Terrain · 1 200 m² »
 * (la surface du terrain pour un terrain). Sans surface, le type seul.
 */
export function typeEtSurface(
  bien: Pick<Bien, 'type' | 'categorie' | 'pieces' | 'surface' | 'surface_terrain'>,
): string {
  const surface = champUtilise(bien, 'surface_terrain') ? bien.surface_terrain : bien.surface
  const type = typeCourt(bien)
  return surface === null ? type : `${type} · ${formaterSurface(surface)}`
}

/** Les trois lignes d'un bien dans la liste (téléphone et tablette). */
export type LigneBien = {
  /** Ligne 1 : l'adresse, en entier (sur deux lignes au plus). */
  adresse: string
  /** Ligne 2 : le prix, puis le type court et la surface ; la pastille du statut à droite. */
  prix: { texte: string; aFixer: boolean }
  typeEtSurface: string
  /** Ligne 3 : la commune, en gris ; `null` si elle n'est pas renseignée. */
  commune: string | null
}

export function ligneBien(bien: Bien): LigneBien {
  const commune = communeBien(bien)
  return {
    adresse: bien.adresse,
    prix: prixDeListe(bien.prix),
    typeEtSurface: typeEtSurface(bien),
    commune: commune === '' ? null : commune,
  }
}

/**
 * Les trois onglets de la page Biens et mandats (maquettes b01, b02, étape H.9) : les biens
 * en cours, les mandats, les biens archivés.
 */
export type VueBiens = 'biens' | 'mandats' | 'archives'

export const VUES_BIENS: readonly VueBiens[] = ['biens', 'mandats', 'archives']

/**
 * La vue demandée par l'adresse (`#/biens?vue=mandats`, `?vue=archives`) ; « Biens » sans
 * paramètre ou pour une valeur inconnue.
 */
export function vueBiensLue(valeur: string | null): VueBiens {
  return VUES_BIENS.find((vue) => vue === valeur) ?? 'biens'
}

/** L'adresse d'une vue de la page Biens. */
export function cheminVueBiens(vue: VueBiens): string {
  return vue === 'biens' ? '/biens' : `/biens?vue=${vue}`
}

// ---------------------------------------------------------------------------
// Vue Biens : statuts en pastilles, cartes ou tableau (étape H.9, maquette b01)
// ---------------------------------------------------------------------------

/** Les statuts proposés en pastilles au-dessus de la liste ; `''` : tous. */
export const PASTILLES_STATUT: readonly { valeur: StatutBien | ''; libelle: string }[] = [
  { valeur: '', libelle: 'Tous' },
  { valeur: 'en_mandat', libelle: 'En mandat' },
  { valeur: 'sous_offre', libelle: 'Sous offre' },
  { valeur: 'en_estimation', libelle: 'Estimation' },
  { valeur: 'vendu', libelle: 'Vendus' },
]

/** Les autres statuts, choisis dans le menu des filtres (Repéré, En veille, Retiré). */
export const AUTRES_STATUTS = STATUTS_BIEN.filter(
  (statut) => !PASTILLES_STATUT.some((pastille) => pastille.valeur === statut.valeur),
).map(({ valeur, libelle }) => ({ valeur, libelle }))

/** La pastille choisie pour un statut filtré ; `null` s'il est choisi dans le menu. */
export function pastilleDuStatut(statut: StatutBien | ''): StatutBien | '' | null {
  return PASTILLES_STATUT.find((pastille) => pastille.valeur === statut)?.valeur ?? null
}

/** Nombre de filtres choisis dans le menu (les pastilles de statut n'en font pas partie). */
export function filtresDuMenu(filtres: FiltresBiens): number {
  return [
    filtres.type !== '',
    filtres.categorie !== '',
    pastilleDuStatut(filtres.statut) === null,
    filtres.prixMin.trim() !== '' && !prixIllisible(filtres.prixMin),
    filtres.prixMax.trim() !== '' && !prixIllisible(filtres.prixMax),
  ].filter(Boolean).length
}

/** Nombre de biens montrés à la fois (« Afficher les 8 suivants ») ; la base en lit 50. */
export const TAILLE_AFFICHAGE_BIENS = 8

/** Deux façons de montrer les biens sur tablette et ordinateur. */
export type AffichageBiens = 'cartes' | 'tableau'

/** Relit l'affichage gardé sur l'appareil ; les cartes par défaut. */
export function lireAffichageBiens(memoire: string | null): AffichageBiens {
  return memoire === 'tableau' ? 'tableau' : 'cartes'
}

const CLE_AFFICHAGE = 'immocrm.affichage-biens'

/** L'affichage choisi la dernière fois sur cet appareil. */
export function affichageBiensMemorise(): AffichageBiens {
  try {
    return lireAffichageBiens(window.localStorage.getItem(CLE_AFFICHAGE))
  } catch {
    return 'cartes'
  }
}

/** Garde l'affichage sur l'appareil, d'une visite à l'autre. */
export function memoriserAffichageBiens(affichage: AffichageBiens): void {
  try {
    window.localStorage.setItem(CLE_AFFICHAGE, affichage)
  } catch {
    // Sans mémoire, l'affichage revient aux cartes.
  }
}

/** Ce qu'il faut savoir du mandat en cours d'un bien pour sa carte. */
export type MandatDeCarte = { type: string; date_fin: string | null }

/**
 * « T4 · 86 m² · exclusif » : le type court, la surface et, si le bien a un mandat en cours,
 * sa nature en minuscules (simple, exclusif, semi-exclusif).
 */
export function resumeCarteBien(
  bien: Pick<Bien, 'type' | 'categorie' | 'pieces' | 'surface' | 'surface_terrain'>,
  mandat: MandatDeCarte | undefined,
): string {
  const base = typeEtSurface(bien)
  const nature = mandat === undefined ? '' : libelleTypeMandat(mandat.type)
  return nature === '' ? base : `${base} · ${nature.toLocaleLowerCase('fr')}`
}

/**
 * Le statut montré sur la carte ou la ligne : celui du bien, sauf un bien en mandat dont le
 * mandat est échu (date de fin passée, pas encore clôturé ni prolongé) : « Mandat échu » en
 * rouge, un retard à traiter.
 */
export function statutDeCarte(
  bien: Pick<Bien, 'statut'>,
  mandat: MandatDeCarte | undefined,
  aujourdhui: string,
): { libelle: string; genre: GenreEtiquette } {
  if (
    bien.statut === 'en_mandat' &&
    mandat !== undefined &&
    mandat.date_fin !== null &&
    mandat.date_fin < aujourdhui
  ) {
    return { libelle: 'Mandat échu', genre: 'danger' }
  }
  return statutAffiche(bien.statut)
}

const CLE_ADRESSE = 'immocrm.adresse-biens'

/**
 * L'adresse de la page à laquelle ramène le lien « ‹ Biens » d'une fiche : l'onglet laissé
 * (`?vue=archives`), sinon `/biens`. La mémoire n'en garde que l'onglet.
 */
export function adresseBiens(recherche: string): string {
  return cheminVueBiens(vueBiensLue(new URLSearchParams(recherche).get('vue')))
}

/** Garde l'onglet de la page jusqu'à la fermeture de l'onglet du navigateur. */
export function memoriserAdresseBiens(recherche: string): void {
  try {
    window.sessionStorage.setItem(CLE_ADRESSE, adresseBiens(recherche))
  } catch {
    // Sans mémoire, le retour de la fiche mène à la vue Biens.
  }
}

/** L'adresse de la page Biens telle qu'on l'a laissée, ou `/biens`. */
export function adresseBiensMemorisee(): string {
  try {
    const gardee = window.sessionStorage.getItem(CLE_ADRESSE)
    return gardee === null ? '/biens' : adresseBiens(gardee.replace(/^\/biens/, ''))
  } catch {
    return '/biens'
  }
}
