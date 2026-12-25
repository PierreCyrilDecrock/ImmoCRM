/**
 * Leaflet peut demander un dernier dessin juste après le retrait de la carte (changement
 * d’onglet ou de page) : un dessin programmé à l’avance échappe à son annulation. La toile
 * n’existe plus, le dessin est alors ignoré au lieu de produire une erreur.
 */
export function ignorerDessinTardif<T extends object>(toile: T): T {
  // Méthodes internes de Leaflet, absentes de ses types.
  const interne = toile as T & { _redraw: () => void; _ctx?: unknown }
  const redessiner = interne._redraw.bind(toile)
  interne._redraw = () => {
    if (interne._ctx !== undefined) redessiner()
  }
  return toile
}
