import type { NomIcone } from '../components/Icone'

export type EntreeNavigation = {
  /** Adresse de la page (après le « # »). */
  chemin: string
  libelle: string
  icone: NomIcone
}

/**
 * Entrées de la navigation principale, dans l'ordre d'affichage.
 * Six au maximum : au-delà, elles ne tiennent plus au pouce sur un téléphone.
 */
export const ENTREES_NAVIGATION: readonly EntreeNavigation[] = [
  { chemin: '/', libelle: "Aujourd'hui", icone: 'aujourdhui' },
  { chemin: '/contacts', libelle: 'Contacts', icone: 'contacts' },
  { chemin: '/biens', libelle: 'Biens', icone: 'biens' },
  { chemin: '/pipelines', libelle: 'Pipelines', icone: 'pipelines' },
  { chemin: '/taches', libelle: 'Tâches', icone: 'taches' },
  { chemin: '/plus', libelle: 'Plus', icone: 'plus' },
]

/**
 * Entrée à mettre en avant pour une adresse donnée : une sous-page garde son entrée
 * allumée (« /plus/reglages » allume « Plus »). `null` si l'adresse n'est pas connue.
 */
export function entreeActive(
  chemin: string,
  entrees: readonly EntreeNavigation[] = ENTREES_NAVIGATION,
): EntreeNavigation | null {
  const propre = chemin.replace(/\/+$/, '') || '/'
  return (
    entrees.find((entree) =>
      entree.chemin === '/'
        ? propre === '/'
        : propre === entree.chemin || propre.startsWith(`${entree.chemin}/`),
    ) ?? null
  )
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
