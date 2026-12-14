/**
 * Calculs du tableau (`Tableau`, étape H.1). Sur ordinateur et tablette, un tableau à
 * en-têtes ; au téléphone, une liste : une carte par ligne, la première colonne en titre,
 * les autres colonnes en sous-titre, sauf celles marquées `telephone: 'masquee'`. Fonctions
 * pures.
 */

/** Ce que devient une colonne au téléphone. */
export type PlaceTelephone = 'titre' | 'detail' | 'fin' | 'masquee'

export type ColonneTableau = {
  cle: string
  /** L'en-tête de la colonne, lu aussi au téléphone devant chaque valeur. */
  titre: string
  /**
   * Au téléphone : `titre` (en gras, en tête de la carte ; la première colonne par défaut),
   * `detail` (en gris dessous, par défaut), `fin` (à droite, un chiffre ou une pastille) ou
   * `masquee`.
   */
  telephone?: PlaceTelephone
  /** Masquée aussi à la tablette (de 768 à 1023 px). */
  masqueeTablette?: boolean
  /** Alignée à droite (montants, nombres). */
  droite?: boolean
  /** Largeur relative sur ordinateur (« 30% »). */
  largeur?: string
}

/** La place de chaque colonne au téléphone, avec les choix par défaut. */
export function placeTelephone(colonne: ColonneTableau, rang: number): PlaceTelephone {
  if (colonne.telephone !== undefined) return colonne.telephone
  return rang === 0 ? 'titre' : 'detail'
}

/** Les colonnes regroupées comme la carte du téléphone les montre. */
export function repartirColonnes<C extends ColonneTableau>(
  colonnes: readonly C[],
): { titre: C[]; detail: C[]; fin: C[] } {
  const resultat: { titre: C[]; detail: C[]; fin: C[] } = { titre: [], detail: [], fin: [] }
  colonnes.forEach((colonne, rang) => {
    const place = placeTelephone(colonne, rang)
    if (place !== 'masquee') resultat[place].push(colonne)
  })
  return resultat
}

/** Les classes d'une cellule selon l'écran : masquée à la tablette, alignée à droite. */
export function classesCellule(colonne: ColonneTableau): string {
  const classes: string[] = []
  if (colonne.masqueeTablette === true) classes.push('max-lg:hidden')
  if (colonne.droite === true) classes.push('text-right tabular-nums')
  return classes.join(' ')
}
