import type { NomIcone } from '../components/Icone'

export type EntreeNavigation = {
  /** Adresse de la page (après le « # »). */
  chemin: string
  libelle: string
  icone: NomIcone
  /** Autres débuts d'adresse qui allument l'entrée (la fiche mandat allume Biens et mandats). */
  aussi?: readonly string[]
}

/** Une famille de la navigation : son nom (aucun pour le quotidien) et ses entrées. */
export type FamilleNavigation = {
  nom: string | null
  entrees: readonly EntreeNavigation[]
}

/**
 * La navigation en cinq familles (étape H.2, règle 5 des maquettes : plus de page « Plus »),
 * dans l'ordre de la colonne de l'ordinateur. Réglages est à part, en bas.
 */
export const FAMILLES_NAVIGATION: readonly FamilleNavigation[] = [
  {
    nom: null,
    entrees: [
      { chemin: '/', libelle: "Aujourd'hui", icone: 'aujourdhui' },
      { chemin: '/taches', libelle: 'Tâches et agenda', icone: 'taches' },
    ],
  },
  {
    nom: 'Portefeuille',
    entrees: [
      { chemin: '/contacts', libelle: 'Contacts', icone: 'contacts' },
      { chemin: '/biens', libelle: 'Biens et mandats', icone: 'biens', aussi: ['/mandats'] },
      { chemin: '/projets', libelle: 'Projets', icone: 'pipelines' },
      { chemin: '/ventes', libelle: 'Ventes', icone: 'cle' },
    ],
  },
  {
    nom: 'Prospection',
    entrees: [
      { chemin: '/carte', libelle: 'Carte du secteur', icone: 'carte' },
      { chemin: '/zones', libelle: 'Zones', icone: 'zones' },
      { chemin: '/campagnes', libelle: 'Campagnes', icone: 'drapeau' },
      { chemin: '/pige', libelle: 'Pige', icone: 'annonce' },
    ],
  },
  {
    nom: 'Pilotage',
    entrees: [
      { chemin: '/tableau-de-bord', libelle: 'Tableau de bord', icone: 'tableauDeBord' },
      { chemin: '/revue', libelle: 'Revue du vendredi', icone: 'calendrier' },
      { chemin: '/objectifs', libelle: 'Objectifs', icone: 'objectif' },
      { chemin: '/journal', libelle: 'Journal', icone: 'journal' },
    ],
  },
  {
    nom: 'Mon activité',
    entrees: [
      { chemin: '/finances', libelle: 'Commissions et frais', icone: 'euro' },
      { chemin: '/formation', libelle: 'Formation et échéances', icone: 'formation' },
      { chemin: '/fiches-inactives', libelle: 'Fiches inactives', icone: 'archiver' },
    ],
  },
]

/** Réglages, en bas de la colonne et de la feuille « Menu ». */
export const ENTREE_REGLAGES: EntreeNavigation = {
  chemin: '/reglages',
  libelle: 'Réglages',
  icone: 'reglages',
}

/** Toutes les entrées de la navigation, Réglages compris. */
export const ENTREES_NAVIGATION: readonly EntreeNavigation[] = [
  ...FAMILLES_NAVIGATION.flatMap((famille) => famille.entrees),
  ENTREE_REGLAGES,
]

/** Les quatre pages de la barre du bas (téléphone, tablette en hauteur), avant « Menu ». */
export const ENTREES_BARRE_DU_BAS: readonly EntreeNavigation[] = [
  { chemin: '/', libelle: "Aujourd'hui", icone: 'aujourdhui' },
  { chemin: '/taches', libelle: 'Tâches', icone: 'taches' },
  { chemin: '/contacts', libelle: 'Contacts', icone: 'contacts' },
  { chemin: '/biens', libelle: 'Biens', icone: 'biens', aussi: ['/mandats'] },
]

/**
 * Les familles de la feuille « Menu » : tout ce que la barre du bas ne porte pas, Projets et
 * Ventes en tête, puis Prospection, Pilotage, Mon activité. Réglages suit, à part.
 */
export const FAMILLES_MENU: readonly FamilleNavigation[] = FAMILLES_NAVIGATION.map((famille) => ({
  nom: famille.nom,
  entrees: famille.entrees.filter(
    (entree) => !ENTREES_BARRE_DU_BAS.some((barre) => barre.chemin === entree.chemin),
  ),
})).filter((famille) => famille.entrees.length > 0)

/** Le chemin sans « / » final (sauf la racine). */
function cheminPropre(chemin: string): string {
  return chemin.replace(/\/+$/, '') || '/'
}

/** Vrai si `chemin` est `debut` ou une de ses sous-pages (`/revue/passees` pour `/revue`). */
function commencePar(chemin: string, debut: string): boolean {
  return debut === '/' ? chemin === '/' : chemin === debut || chemin.startsWith(`${debut}/`)
}

/**
 * Entrée à mettre en avant pour une adresse donnée : une sous-page garde son entrée allumée
 * (« /reglages/apparence » allume Réglages, « /mandats/12 » Biens et mandats). `null` si
 * l'adresse n'appartient à aucune entrée (la page Composants).
 */
export function entreeActive(
  chemin: string,
  entrees: readonly EntreeNavigation[] = ENTREES_NAVIGATION,
): EntreeNavigation | null {
  const propre = cheminPropre(chemin)
  return (
    entrees.find((entree) =>
      [entree.chemin, ...(entree.aussi ?? [])].some((debut) => commencePar(propre, debut)),
    ) ?? null
  )
}

/**
 * Vrai quand la page ouverte vient de la feuille « Menu » (Projets, Pilotage, Réglages…) :
 * l'entrée « Menu » de la barre du bas s'allume alors.
 */
export function menuActif(chemin: string): boolean {
  return entreeActive(chemin) !== null && entreeActive(chemin, ENTREES_BARRE_DU_BAS) === null
}

/** Longueur au-delà de laquelle un titre transmis est ignoré (ce n'est plus un titre). */
const TITRE_TRANSMIS_MAX = 200

/**
 * Ce qu'un lien vers une fiche range dans l'historique du navigateur (`state`), avec le titre
 * de la ligne touchée (l'adresse d'un bien, le nom d'un contact) : la fiche l'affiche tout de
 * suite, pendant qu'elle lit le reste (proposition 16 de la revue n° 3). Ce que l'état portait
 * déjà (le parcours d'une liste) est gardé. Sans titre, l'état reste tel quel.
 */
export function etatAvecTitre(etat: unknown, titre: string | undefined): unknown {
  const propre = titre?.trim() ?? ''
  if (propre === '') return etat
  const base = typeof etat === 'object' && etat !== null ? etat : {}
  return { ...base, titre: propre }
}

/**
 * Le titre passé avec la navigation (`location.state`), ou `null` : fiche ouverte d'une
 * adresse collée, rechargée, ou d'un lien qui n'en transmet pas. Le titre générique reste alors.
 */
export function titreTransmis(etat: unknown): string | null {
  if (typeof etat !== 'object' || etat === null || !('titre' in etat)) return null
  const titre = (etat as { titre: unknown }).titre
  if (typeof titre !== 'string') return null
  const propre = titre.trim()
  return propre === '' || propre.length > TITRE_TRANSMIS_MAX ? null : propre
}
