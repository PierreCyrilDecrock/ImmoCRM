/** Ce qu'une liste doit faire quand ses lignes changent. */
export type MouvementListe =
  | { genre: 'rien' }
  | { genre: 'cascade' }
  | { genre: 'reorganiser'; restees: string[]; arrivees: string[]; parties: string[] }

/**
 * `avant` : les lignes montrées la dernière fois (`null` : liste jamais vue). Rien ne bouge si
 * elles sont les mêmes, ni quand la suite s'ajoute à la fin (défilement) ; une liste sans
 * aucune ligne commune (autre onglet, autre filtre) rejoue l'arrivée en cascade.
 */
export function mouvementDeListe(
  avant: readonly string[] | null,
  apres: readonly string[],
): MouvementListe {
  if (apres.length === 0) return { genre: 'rien' }
  if (avant === null) return { genre: 'cascade' }
  if (avant.length > 0 && avant.every((cle, rang) => apres[rang] === cle)) return { genre: 'rien' }
  const anciennes = new Set(avant)
  const nouvelles = new Set(apres)
  const restees = apres.filter((cle) => anciennes.has(cle))
  if (restees.length === 0) return { genre: 'cascade' }
  return {
    genre: 'reorganiser',
    restees,
    arrivees: apres.filter((cle) => !anciennes.has(cle)),
    parties: avant.filter((cle) => !nouvelles.has(cle)),
  }
}
