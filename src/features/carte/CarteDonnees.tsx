import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { contourVersTrace, rangCouleurZone } from '../zones/contour'
import {
  classeDe,
  OPACITES_CLASSES,
  valeurDe,
  type ElementDonnees,
  type IdIndicateur,
} from './donnees-carte'
import {
  ajouterFondDeCarte,
  couleursCarte,
  retirerCarte,
  VUE_FRANCE,
  ZOOM_MAX,
} from './fond-de-carte'
import { ignorerDessinTardif } from './dessin-garde'
import type { PointCarte } from './carte'

type Props = {
  elements: readonly ElementDonnees[]
  indicateur: IdIndicateur
  /** Les seuils de la coloration, calculés par la page (la légende les montre aussi). */
  seuils: readonly number[]
  selection: string | null
  onChoisir: (id: string | null) => void
  /** Les zones dessinées, en pointillé, sans interaction. `[]` : masquées. */
  zones: readonly { id: string; nom: string; contour: unknown }[]
  /** Les biens, en petits points sans interaction. `[]` : masqués. */
  biens: readonly PointCarte[]
  /** Change quand la couche change : la carte se recadre alors sur ses éléments. */
  cadrage: string
  /** La mention de la source des éléments, ajoutée à l'attribution. */
  mention: string
  tactile: boolean
}

function latLngs(element: ElementDonnees): L.LatLngExpression[][][] {
  return element.polygones.map((polygone) =>
    polygone.map((anneau) => anneau.map((p): L.LatLngExpression => [p[1], p[0]])),
  )
}

/**
 * La carte de l'onglet « Données et statistiques » : les éléments de la couche choisie, colorés
 * selon l'indicateur, sont **les seuls éléments cliquables** de la page. Un clic en choisit un
 * (le détail s'affiche à côté), un clic dans le vide l'efface. Les zones et les biens ne sont
 * qu'un repère : ils laissent passer les clics.
 */
export default function CarteDonnees({
  elements,
  indicateur,
  seuils,
  selection,
  onChoisir,
  zones,
  biens,
  cadrage,
  mention,
  tactile,
}: Props) {
  const conteneur = useRef<HTMLDivElement>(null)
  const carteRef = useRef<L.Map | null>(null)
  const calqueElements = useRef<L.LayerGroup | null>(null)
  const calqueZones = useRef<L.LayerGroup | null>(null)
  const calqueBiens = useRef<L.LayerGroup | null>(null)
  const polygones = useRef(new Map<string, L.Polygon>())
  const cadree = useRef<string | null>(null)
  const choisir = useRef(onChoisir)
  const biensRef = useRef(biens)
  const dessinerBiens = useRef<() => void>(() => {})

  useEffect(() => {
    choisir.current = onChoisir
    biensRef.current = biens
  })

  // Création de la carte, une fois.
  useEffect(() => {
    const element = conteneur.current
    if (element === null) return
    const polygonesMontes = polygones.current
    const carte = L.map(element, { zoomControl: false, maxZoom: ZOOM_MAX, worldCopyJump: true })
    ajouterFondDeCarte(carte)
    carte.setView(VUE_FRANCE.centre, VUE_FRANCE.zoom)
    // Sous les éléments cliquables : les repères ne reçoivent aucun clic.
    for (const [nom, niveau] of [
      ['elements', '400'],
      ['zones-repere', '420'],
      ['biens-repere', '430'],
    ] as const) {
      const pane = carte.createPane(nom)
      pane.style.zIndex = niveau
      if (nom !== 'elements') pane.style.pointerEvents = 'none'
    }
    calqueElements.current = L.layerGroup().addTo(carte)
    calqueZones.current = L.layerGroup().addTo(carte)
    calqueBiens.current = L.layerGroup().addTo(carte)
    carteRef.current = carte
    carte.on('click', () => choisir.current(null))
    const redessiner = () => dessinerBiens.current()
    carte.on('moveend', redessiner)
    const observateur = new ResizeObserver(() => carte.invalidateSize({ pan: false }))
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      carte.off('moveend', redessiner)
      calqueElements.current?.clearLayers()
      calqueZones.current?.clearLayers()
      calqueBiens.current?.clearLayers()
      retirerCarte(carte)
      carteRef.current = null
      calqueElements.current = null
      calqueZones.current = null
      calqueBiens.current = null
      polygonesMontes.clear()
    }
  }, [])

  useEffect(() => {
    const carte = carteRef.current
    if (carte === null) return
    if (tactile) return
    const zoom = L.control.zoom({
      position: 'bottomright',
      zoomInTitle: 'Zoom avant',
      zoomOutTitle: 'Zoom arrière',
    })
    zoom.addTo(carte)
    return () => {
      zoom.remove()
    }
  }, [tactile])

  // Les éléments : un polygone chacun, teinté selon l'indicateur.
  useEffect(() => {
    const carte = carteRef.current
    const calque = calqueElements.current
    if (carte === null || calque === null) return
    calque.clearLayers()
    polygones.current.clear()
    const couleurs = couleursCarte()
    const accent = couleurs.get('--accent') ?? '#2f5fe0'
    const rendu = ignorerDessinTardif(
      L.canvas({ pane: 'elements', padding: 0.3, tolerance: tactile ? 8 : 2 }),
    )
    for (const element of elements) {
      const classe = classeDe(valeurDe(element, indicateur), seuils)
      const polygone = L.polygon(latLngs(element), {
        renderer: rendu,
        pane: 'elements',
        color: couleurs.get('--carte-decoupage') ?? '#4a5a78',
        weight: 1.5,
        opacity: 0.9,
        fillColor: accent,
        fillOpacity: classe === null ? 0.03 : (OPACITES_CLASSES[classe] ?? 0.1),
        interactive: true,
        bubblingMouseEvents: false,
      })
      polygone.on('click', () => choisir.current(element.id))
      const infobulle = document.createElement('span')
      infobulle.textContent = element.nom
      polygone.bindTooltip(infobulle, { sticky: true, direction: 'top' })
      polygone.addTo(calque)
      polygones.current.set(element.id, polygone)
    }
    if (cadree.current !== cadrage && elements.length > 0) {
      cadree.current = cadrage
      const etendue = L.latLngBounds(
        elements.flatMap((e) => [
          [e.rect.minLat, e.rect.minLon] as [number, number],
          [e.rect.maxLat, e.rect.maxLon] as [number, number],
        ]),
      )
      carte.fitBounds(etendue, { padding: [24, 24], animate: false })
    }
  }, [elements, indicateur, seuils, tactile, cadrage])

  // L'élément choisi : contour épais et noir, au premier plan.
  useEffect(() => {
    const couleurs = couleursCarte()
    for (const [id, polygone] of polygones.current) {
      const choisi = id === selection
      polygone.setStyle({
        weight: choisi ? 4 : 1.5,
        color: choisi
          ? (couleurs.get('--accent') ?? '#2f5fe0')
          : (couleurs.get('--carte-decoupage') ?? '#4a5a78'),
      })
      if (choisi) polygone.bringToFront()
    }
  }, [selection, elements, indicateur, seuils])

  // Les zones dessinées : contour pointillé, sans nom ni clic.
  useEffect(() => {
    const calque = calqueZones.current
    if (calque === null) return
    calque.clearLayers()
    const couleurs = couleursCarte()
    for (const zone of zones) {
      const sommets = contourVersTrace(zone.contour)
      if (sommets === null) continue
      const couleur = couleurs.get(`--zone-${rangCouleurZone(zone.id)}`) ?? 'gray'
      L.polygon(
        sommets.map((s) => L.latLng(s[0], s[1])),
        {
          pane: 'zones-repere',
          color: couleur,
          weight: 2.5,
          dashArray: '8 6',
          fill: true,
          fillColor: couleur,
          fillOpacity: 0.05,
          interactive: false,
        },
      ).addTo(calque)
    }
  }, [zones])

  // Les biens : de petits points sur la partie visible, sans interaction.
  useEffect(() => {
    const carte = carteRef.current
    const calque = calqueBiens.current
    if (carte === null || calque === null) return
    const rendu = ignorerDessinTardif(L.canvas({ pane: 'biens-repere', padding: 0.2 }))
    const dessiner = () => {
      calque.clearLayers()
      const limites = carte.getBounds().pad(0.1)
      const couleurs = couleursCarte()
      for (const point of biensRef.current) {
        if (!limites.contains([point.latitude, point.longitude])) continue
        L.circleMarker([point.latitude, point.longitude], {
          renderer: rendu,
          pane: 'biens-repere',
          radius: 3.5,
          weight: 1.5,
          color: couleurs.get('--carte-contour') ?? 'white',
          fillColor: couleurs.get('--carte-mandat') ?? 'green',
          fillOpacity: 1,
          interactive: false,
        }).addTo(calque)
      }
    }
    dessinerBiens.current = dessiner
    dessiner()
    return () => {
      dessinerBiens.current = () => {}
      calque.clearLayers()
    }
  }, [biens])

  useEffect(() => {
    const carte = carteRef.current
    if (carte === null || mention === '') return
    carte.attributionControl.addAttribution(mention)
    return () => {
      carte.attributionControl.removeAttribution(mention)
    }
  }, [mention])

  return (
    <div
      ref={conteneur}
      className="carte-secteur size-full"
      role="region"
      aria-label="Carte des données : cliquez un élément pour voir son détail"
    />
  )
}
