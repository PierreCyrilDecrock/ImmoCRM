/**
 * Calculs de l'en-tête de page (`EnTetePage`, nouvelle interface, étape H.1). Fonctions pures.
 */

/** Un maillon du fil d'Ariane : une page parente (`vers`), ou la page ouverte (sans `vers`). */
export type MaillonFil = { libelle: string; vers?: string }

/**
 * Au téléphone, le fil d'Ariane se réduit à un lien de retour vers la dernière page parente
 * (« ‹ Contacts ») : le dernier maillon qui a une adresse. `null` s'il n'y en a aucun.
 */
export function retourDuFil(fil: readonly MaillonFil[]): { libelle: string; vers: string } | null {
  for (let rang = fil.length - 1; rang >= 0; rang -= 1) {
    const maillon = fil[rang]
    if (maillon?.vers !== undefined) return { libelle: maillon.libelle, vers: maillon.vers }
  }
  return null
}

/**
 * « 3 sur 20 » d'une fiche ouverte depuis une liste, avec le nom de ce qu'on parcourt pour
 * les lecteurs d'écran ; `dans` précise un sous-ensemble (« 2 sur 3 dans « Estimation » »).
 * `null` quand la position est inconnue ou hors de la liste.
 */
export function positionDansListe(
  rang: number | null,
  total: number,
  dans?: string,
): string | null {
  if (rang === null || rang < 0 || rang >= total || total <= 0) return null
  const position = `${rang + 1} sur ${total}`
  return dans === undefined ? position : `${position} dans « ${dans} »`
}
