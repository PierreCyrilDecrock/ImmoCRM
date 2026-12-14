/** Les deux onglets de la page Projets (étape H.2). */
export type OngletProjets = 'vendeurs' | 'acquereurs'

/** L'onglet nommé par une valeur (`?onglet=`, mémoire de session), ou `null` s'il n'en nomme aucun. */
export function ongletProjets(valeur: unknown): OngletProjets | null {
  return valeur === 'vendeurs' || valeur === 'acquereurs' ? valeur : null
}

/**
 * Lit un objet gardé pendant la session (`sessionStorage`) ; un objet vide s'il est absent,
 * illisible ou si la mémoire de l'onglet n'est pas disponible (navigation privée).
 */
export function lireSession(cle: string): Record<string, unknown> {
  try {
    const lu: unknown = JSON.parse(sessionStorage.getItem(cle) ?? '{}')
    return typeof lu === 'object' && lu !== null ? (lu as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
