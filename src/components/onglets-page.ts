/**
 * Calculs des onglets de page (`OngletsPage`, étape H.1) : l'onglet choisi est gardé dans
 * l'adresse (`?onglet=activite`), pour que le retour du navigateur, un favori ou un lien y
 * ramène. Fonctions pures.
 */

/** Le nom du paramètre de l'adresse, par défaut. */
export const PARAMETRE_ONGLET = 'onglet'

/** L'onglet que dit l'adresse ; le premier (ou `defaut`) si elle n'en dit rien ou un inconnu. */
export function ongletDeLAdresse<V extends string>(
  valeur: string | null,
  valeurs: readonly V[],
  defaut: V,
): V {
  return valeurs.find((v) => v === valeur) ?? defaut
}

/**
 * Les paramètres de l'adresse une fois l'onglet choisi : l'onglet par défaut n'y est pas
 * écrit (l'adresse reste courte), les autres paramètres (`?vue=`, `?periode=`) sont gardés.
 */
export function parametresAvecOnglet(
  parametres: URLSearchParams,
  valeur: string,
  defaut: string,
  nom: string = PARAMETRE_ONGLET,
): URLSearchParams {
  const suite = new URLSearchParams(parametres)
  if (valeur === defaut) suite.delete(nom)
  else suite.set(nom, valeur)
  return suite
}
