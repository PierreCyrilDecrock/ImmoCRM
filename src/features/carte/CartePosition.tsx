import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { ajouterFondDeCarte, retirerCarte, VUE_FRANCE, ZOOM_MAX } from './fond-de-carte'

type Props = {
  /** La position montrée ; `null` : pas encore placé (la carte montre la France). */
  position: { latitude: number; longitude: number } | null
  /** Mode correction : on déplace l'épingle, ou on touche la carte pour la poser. */
  modifiable: boolean
  onDeplacer: (latitude: number, longitude: number) => void
}

const ICONE_EPINGLE = L.divIcon({
  html: '<div class="carte-epingle"></div>',
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
})

/** La petite carte de la fiche Bien : l'épingle du bien, déplaçable en mode correction. */
export default function CartePosition({ position, modifiable, onDeplacer }: Props) {
  const conteneur = useRef<HTMLDivElement>(null)
  const carteRef = useRef<L.Map | null>(null)
  const epingleRef = useRef<L.Marker | null>(null)
  const rappel = useRef(onDeplacer)
  useEffect(() => {
    rappel.current = onDeplacer
  })

  useEffect(() => {
    const element = conteneur.current
    if (element === null) return
    const carte = L.map(element, { maxZoom: ZOOM_MAX, scrollWheelZoom: false })
    ajouterFondDeCarte(carte)
    carteRef.current = carte
    const observateur = new ResizeObserver(() => carte.invalidateSize({ pan: false }))
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      retirerCarte(carte)
      carteRef.current = null
      epingleRef.current = null
    }
  }, [])

  // L'épingle suit la position ; la vue ne bouge que si l'épingle sort de l'écran.
  useEffect(() => {
    const carte = carteRef.current
    if (carte === null) return
    if (position === null) {
      epingleRef.current?.remove()
      epingleRef.current = null
      if (!carte.getZoom()) carte.setView(VUE_FRANCE.centre, VUE_FRANCE.zoom)
      return
    }
    const ici = L.latLng(position.latitude, position.longitude)
    if (epingleRef.current === null) {
      epingleRef.current = L.marker(ici, { icon: ICONE_EPINGLE, keyboard: false }).addTo(carte)
      carte.setView(ici, 17)
    } else {
      epingleRef.current.setLatLng(ici)
      if (!carte.getBounds().contains(ici)) carte.panTo(ici)
    }
  }, [position])

  // Mode correction : épingle déplaçable et carte touchable.
  useEffect(() => {
    const carte = carteRef.current
    if (carte === null) return
    const epingle = epingleRef.current
    const auToucher = (evenement: L.LeafletMouseEvent) =>
      rappel.current(evenement.latlng.lat, evenement.latlng.lng)
    const auLacher = (evenement: L.DragEndEvent) => {
      const ici = (evenement.target as L.Marker).getLatLng()
      rappel.current(ici.lat, ici.lng)
    }
    if (modifiable) {
      carte.on('click', auToucher)
      carte.scrollWheelZoom.enable()
      epingle?.dragging?.enable()
      epingle?.on('dragend', auLacher)
    } else {
      epingle?.dragging?.disable()
    }
    return () => {
      carte.off('click', auToucher)
      epingle?.off('dragend', auLacher)
    }
  }, [modifiable, position])

  return (
    <div
      ref={conteneur}
      className="carte-secteur h-64 w-full overflow-hidden rounded-xl ring-1 ring-bord"
      role="region"
      aria-label={
        modifiable
          ? 'Carte : touchez l’endroit du bien, ou faites glisser l’épingle'
          : 'Carte : position du bien'
      }
    />
  )
}
