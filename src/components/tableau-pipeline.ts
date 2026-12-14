/**
 * Tableau d'un pipeline sur téléphone : les étapes vides se replient en une ligne de
 * pastilles (« Estimation 0 », « Suivi 0 »…) ; les étapes qui ont des projets gardent leur
 * titre, leur critère et leurs cartes. L'ordre des étapes est gardé dans chaque groupe.
 */
export function separerEtapes<C extends { projets: readonly unknown[] }>(
  colonnes: readonly C[],
): { pleines: C[]; vides: C[] } {
  return {
    pleines: colonnes.filter((colonne) => colonne.projets.length > 0),
    vides: colonnes.filter((colonne) => colonne.projets.length === 0),
  }
}

/**
 * L'étape vide dont le critère est montré après un toucher sur `touchee` : une seule à la
 * fois ; toucher de nouveau la même pastille cache son critère.
 */
export function basculerCritere<E extends string>(montree: E | null, touchee: E): E | null {
  return montree === touchee ? null : touchee
}

/** Au plus autant de cartes par colonne, puis « + N autres » (maquette p01). */
export const CARTES_PAR_COLONNE = 6

/**
 * Les cartes montrées dans une colonne : les `max` premières, puis un bouton « + N autres »
 * qui déplie la colonne ; la colonne ne défile jamais seule (règle 1 des maquettes). Une
 * colonne dépliée montre tout. `autres` vaut 0 quand il n'y a rien de caché.
 */
export function cartesVisibles<P>(
  projets: readonly P[],
  depliee: boolean,
  max: number = CARTES_PAR_COLONNE,
): { visibles: readonly P[]; autres: number } {
  if (depliee || projets.length <= max) return { visibles: projets, autres: 0 }
  return { visibles: projets.slice(0, max), autres: projets.length - max }
}

/** « + 1 autre », « + 4 autres ». */
export function libelleAutres(autres: number): string {
  return `+ ${autres} ${autres > 1 ? 'autres' : 'autre'}`
}
