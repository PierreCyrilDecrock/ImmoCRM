import { FAMILLES_NAVIGATION, type EntreeNavigation } from './navigation'

/**
 * La colonne de navigation de l'ordinateur a trois états, qu'un seul bouton fait défiler :
 * ouverte (256 px), réduite (152 px) et minimale (68 px). Elle garde aussi les pages
 * épinglées en favoris. Tout est gardé sur l'appareil : chaque ordinateur garde sa colonne.
 */
export type TailleColonne = 'ouvert' | 'reduit' | 'minimum'

export const TAILLES_COLONNE: readonly TailleColonne[] = ['ouvert', 'reduit', 'minimum']

/** Ouvert, puis réduit, puis minimum, puis de nouveau ouvert. */
export function tailleSuivante(taille: TailleColonne): TailleColonne {
  const rang = TAILLES_COLONNE.indexOf(taille)
  return TAILLES_COLONNE[(rang + 1) % TAILLES_COLONNE.length] ?? 'ouvert'
}

/** Ce que le bouton fera au prochain toucher : le nom du bouton, lu et affiché en bulle. */
export function libelleCycle(taille: TailleColonne): string {
  if (taille === 'ouvert') return 'Réduire le menu'
  if (taille === 'reduit') return 'Réduire le menu au minimum'
  return 'Rouvrir le menu complet'
}

/** Les favoris d'un appareil qui n'a encore rien choisi. */
export const FAVORIS_PAR_DEFAUT: readonly string[] = ['/contacts', '/biens', '/carte']

/** Ce qui est gardé sur l'appareil. */
export type MemoireColonne = {
  taille: TailleColonne
  /** Adresses des pages épinglées, dans l'ordre où elles l'ont été. */
  favoris: readonly string[]
}

export const MEMOIRE_PAR_DEFAUT: MemoireColonne = {
  taille: 'ouvert',
  favoris: FAVORIS_PAR_DEFAUT,
}

/**
 * Les entrées qu'on peut épingler : celles des quatre familles. Aujourd'hui et Tâches et
 * agenda sont toujours là, Réglages a son propre bouton.
 */
export const ENTREES_EPINGLABLES: readonly EntreeNavigation[] = FAMILLES_NAVIGATION.filter(
  (famille) => famille.nom !== null,
).flatMap((famille) => famille.entrees)

function estEpinglable(chemin: unknown): chemin is string {
  return ENTREES_EPINGLABLES.some((entree) => entree.chemin === chemin)
}

function estTaille(valeur: unknown): valeur is TailleColonne {
  return TAILLES_COLONNE.some((taille) => taille === valeur)
}

/**
 * Relit ce qui est gardé (texte JSON). Rien de gardé ou un texte illisible : les valeurs par
 * défaut. Une taille inconnue revient à « ouvert » ; une adresse qui n'existe plus, ou en
 * double, est ignorée. Une liste de favoris vide est un choix : elle reste vide.
 */
export function lireMemoireColonne(texte: string | null): MemoireColonne {
  if (texte === null) return MEMOIRE_PAR_DEFAUT
  try {
    const valeur: unknown = JSON.parse(texte)
    if (typeof valeur !== 'object' || valeur === null) return MEMOIRE_PAR_DEFAUT
    const { taille, favoris } = valeur as Record<string, unknown>
    return {
      taille: estTaille(taille) ? taille : MEMOIRE_PAR_DEFAUT.taille,
      favoris: Array.isArray(favoris)
        ? favoris.filter(
            (chemin, rang): chemin is string =>
              estEpinglable(chemin) && favoris.indexOf(chemin) === rang,
          )
        : MEMOIRE_PAR_DEFAUT.favoris,
    }
  } catch {
    return MEMOIRE_PAR_DEFAUT
  }
}

/** Épingle la page si elle ne l'est pas, la retire sinon. Une adresse inconnue ne change rien. */
export function basculerFavori(favoris: readonly string[], chemin: string): readonly string[] {
  if (favoris.includes(chemin)) return favoris.filter((autre) => autre !== chemin)
  return estEpinglable(chemin) ? [...favoris, chemin] : favoris
}

/** Les entrées épinglées, dans l'ordre où elles l'ont été. */
export function entreesFavorites(favoris: readonly string[]): readonly EntreeNavigation[] {
  return favoris.flatMap((chemin) => {
    const entree = ENTREES_EPINGLABLES.find((autre) => autre.chemin === chemin)
    return entree === undefined ? [] : [entree]
  })
}

/** Le nom court d'une entrée, pour les colonnes étroites. */
export function nomCourt(entree: EntreeNavigation): string {
  return entree.court ?? entree.libelle
}
