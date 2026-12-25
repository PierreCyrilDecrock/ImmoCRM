import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { contourVersTrace, rangCouleurZone } from '../zones/contour'
import { ignorerDessinTardif } from './dessin-garde'
import { CATEGORIES_CARTE, type CategorieCarte } from './carte'
import { ajouterFondDeCarte, couleursCarte, retirerCarte, ZOOM_MAX } from './fond-de-carte'

/** Un bien dessiné sur la carte de la fiche : dans la zone en plein, autour estompé. */
export type PointZone = {
  latitude: number
  longitude: number
  categorie: CategorieCarte
  dedans: boolean
}

type Props = {
  zoneId: string
  /** Le contour GeoJSON de la zone. */
  contour: unknown
  points: readonly PointZone[]
  /** Lu par les lecteurs d'écran. */
  libelle: string
}

/**
 * La petite carte de la fiche d'une zone (étape I.4), chargée en différé : le contour pointillé
 * de la couleur de la zone et les biens (hors zone estompés). Elle se déplace et se zoome, mais
 * rien ne s'y touche : les biens se rouvrent depuis les listes dessous. Pas de zoom à la molette
 * (la page défile).
 */
export default function CarteZone({ zoneId, contour, points, libelle }: Props) {
  const conteneur = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = conteneur.current
    const sommets = contourVersTrace(contour)
    if (element === null || sommets === null) return
    const carte = L.map(element, { maxZoom: ZOOM_MAX, scrollWheelZoom: false })
    ajouterFondDeCarte(carte)
    const couleurs = couleursCarte()
    const couleurZone = couleurs.get(`--zone-${rangCouleurZone(zoneId)}`) ?? '#1971c2'
    const polygone = L.polygon(
      sommets.map((s) => L.latLng(s[0], s[1])),
      {
        color: couleurZone,
        weight: 3,
        dashArray: '8 6',
        fillColor: couleurZone,
        fillOpacity: 0.12,
        interactive: false,
      },
    ).addTo(carte)
    const toile = ignorerDessinTardif(L.canvas())
    for (const point of points) {
      const variable = CATEGORIES_CARTE.find((c) => c.valeur === point.categorie)?.variable
      const couleur = (variable === undefined ? undefined : couleurs.get(variable)) ?? '#666'
      L.circleMarker([point.latitude, point.longitude], {
        renderer: toile,
        radius: point.dedans ? 6 : 4,
        color: '#ffffff',
        weight: point.dedans ? 1.5 : 1,
        fillColor: couleur,
        fillOpacity: point.dedans ? 0.95 : 0.3,
        opacity: point.dedans ? 1 : 0.4,
        interactive: false,
      }).addTo(carte)
    }
    carte.fitBounds(polygone.getBounds(), { padding: [24, 24], maxZoom: 17, animate: false })
    const observateur = new ResizeObserver(() => carte.invalidateSize({ pan: false }))
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      retirerCarte(carte)
    }
  }, [zoneId, contour, points])

  return (
    <div
      ref={conteneur}
      className="carte-secteur h-72 w-full overflow-hidden rounded-xl ring-1 ring-bord md:h-96"
      role="region"
      aria-label={libelle}
    />
  )
}
