import L from 'leaflet'

/**
 * Le fond de carte commun (carte du secteur et position d'un bien) : les tuiles standard
 * d'OpenStreetMap, gratuites, sous réserve de citer la source et d'un usage modéré (politique
 * d'usage des tuiles d'OpenStreetMap). Le navigateur ne leur envoie que la zone regardée : ni
 * bien, ni nom, ni adresse.
 */

export const URL_TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const ZOOM_MAX = 19

/** Vue de départ quand aucun bien n'est encore placé : la France entière. */
export const VUE_FRANCE: { centre: [number, number]; zoom: number } = {
  centre: [46.6, 2.4],
  zoom: 6,
}

export const ATTRIBUTION_OSM =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">les contributeurs d’OpenStreetMap</a>'

/** Pose le fond de carte et la mention de sa source. */
export function ajouterFondDeCarte(carte: L.Map): void {
  carte.attributionControl.setPrefix(
    '<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>',
  )
  // La mention des sources se replie en une pastille « i » (voir `.leaflet-control-attribution`
  // dans `src/index.css`) : elle se déplie au survol, au clavier et au toucher.
  const mention = carte.attributionControl.getContainer()
  mention?.setAttribute('tabindex', '0')
  mention?.setAttribute('aria-label', 'Sources de la carte')
  L.tileLayer(URL_TUILES, {
    maxZoom: ZOOM_MAX,
    attribution: ATTRIBUTION_OSM,
  }).addTo(carte)
}

/** Les couleurs des points (`--carte-…` de `src/index.css`), lues au moment de dessiner. */
export function couleursCarte(): Map<string, string> {
  const style = getComputedStyle(document.documentElement)
  const couleurs = new Map<string, string>()
  for (const nom of [
    '--carte-jamais',
    '--carte-contacte',
    '--carte-veille',
    '--carte-estimation',
    '--carte-mandat',
    '--carte-vendu',
    '--carte-retire',
    '--carte-contour',
    '--carte-decoupage',
    '--carte-ma-position',
    '--accent',
    '--zone-1',
    '--zone-2',
    '--zone-3',
    '--zone-4',
    '--zone-5',
    '--zone-6',
  ]) {
    const valeur = style.getPropertyValue(nom).trim()
    if (valeur !== '') couleurs.set(nom, valeur)
  }
  return couleurs
}

/**
 * Retire une carte proprement, même au milieu d'une animation de zoom : Leaflet 1.9 finit
 * sinon l'animation sur une carte déjà retirée (erreur « _leaflet_pos » en quittant la page
 * juste après un zoom). L'animation est d'abord terminée, puis la carte retirée.
 */
export function retirerCarte(carte: L.Map): void {
  const interne = carte as unknown as {
    _animatingZoom?: boolean
    _onZoomTransitionEnd?: () => void
  }
  carte.stop()
  if (interne._animatingZoom === true) interne._onZoomTransitionEnd?.()
  carte.remove()
}
