/** Ce qui change entre deux états d'une liste filtrée ou triée. */
export type ChangementListe = { restees: string[]; arrivees: string[]; parties: string[] }

/** `null` : rien à animer (liste inchangée, premier affichage, ou autre page). */
export function changementDeListe(
  avant: readonly string[],
  apres: readonly string[],
): ChangementListe | null {
  if (avant.join('\n') === apres.join('\n')) return null
  const anciennes = new Set(avant)
  const nouvelles = new Set(apres)
  const restees = apres.filter((cle) => anciennes.has(cle))
  if (restees.length === 0) return null
  return {
    restees,
    arrivees: apres.filter((cle) => !anciennes.has(cle)),
    parties: avant.filter((cle) => !nouvelles.has(cle)),
  }
}
