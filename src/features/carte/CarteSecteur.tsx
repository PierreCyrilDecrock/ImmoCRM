import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { contourVersTrace, rangCouleurZone, type Sommet } from '../zones/contour'
import { milieuxDesCotes, type EtatTrace } from '../zones/trace'
import {
  CATEGORIES_CARTE,
  compterParCategorie,
  libelleGroupe,
  nombreCourt,
  partsGroupe,
  regrouper,
  type PointCarte,
  type PointEcran,
} from './carte'
import { monterCouche, type OptionsCouche } from './couche-decoupages'
import { largeurNom, rectanglesSeRecouvrent } from './decoupages'
import {
  ajouterFondDeCarte,
  retirerCarte,
  couleursCarte,
  VUE_FRANCE,
  ZOOM_MAX,
} from './fond-de-carte'

/** Distance (pixels) sous laquelle deux points se regroupent en une bulle. */
const RAYON_REGROUPEMENT = 48
/** À partir de ce zoom (rue par rue), seuls les points qui se chevauchent se regroupent. */
const ZOOM_DETAIL = 17
const RAYON_DETAIL = 18
/** Rayon d'un point, en pixels ; la zone à toucher est agrandie de `TOLERANCE_TACTILE`. */
const RAYON_POINT = 8
const TOLERANCE_TACTILE = 14
const TOLERANCE_SOURIS = 4

/** La vue gardée pendant la session : on retrouve la carte où on l'avait laissée. */
const CLE_VUE = 'immocrm.carte-secteur.vue'

function lireVue(): { centre: [number, number]; zoom: number } | null {
  try {
    const brut = window.sessionStorage.getItem(CLE_VUE)
    if (brut === null) return null
    const vue: unknown = JSON.parse(brut)
    if (
      Array.isArray(vue) &&
      vue.length === 3 &&
      vue.every((v) => typeof v === 'number' && Number.isFinite(v))
    ) {
      const [latitude, longitude, zoom] = vue as [number, number, number]
      return { centre: [latitude, longitude], zoom }
    }
    return null
  } catch {
    return null
  }
}

function garderVue(carte: L.Map) {
  try {
    const centre = carte.getCenter()
    window.sessionStorage.setItem(
      CLE_VUE,
      JSON.stringify([centre.lat, centre.lng, carte.getZoom()]),
    )
  } catch {
    // Navigation privée ou stockage refusé : la carte repartira de la vue d'ensemble.
  }
}

/** La bulle d'un groupe : un anneau aux couleurs de ses biens, le nombre au centre. */
function iconeGroupe(points: readonly PointCarte[], couleurs: Map<string, string>): L.DivIcon {
  const parts = partsGroupe(compterParCategorie(points))
  const degrade = parts
    .map((p) => {
      const couleur = couleurs.get(p.variable) ?? 'gray'
      return `${couleur} ${(p.debut * 360).toFixed(1)}deg ${(p.fin * 360).toFixed(1)}deg`
    })
    .join(', ')
  const taille = points.length < 10 ? 44 : points.length < 100 ? 46 : points.length < 1000 ? 52 : 58
  const html =
    `<div class="carte-bulle" style="width:${taille}px;height:${taille}px;` +
    `background:conic-gradient(${degrade})"><span>${nombreCourt(points.length)}</span></div>`
  return L.divIcon({ html, className: '', iconSize: [taille, taille] })
}

type DonneesDessin = {
  points: readonly PointCarte[]
  selection: string | null
  onChoisir: (ids: string[]) => void
  /** Les biens hors de la zone choisie en filtre : dessinés estompés. */
  estompes: ReadonlySet<string>
  /** Pendant un tracé, un toucher sur un bien pose un sommet : les points ne réagissent pas. */
  enTrace: boolean
}

/** Dessine les points et les bulles de la zone visible (et d'une marge autour). */
function dessiner(carte: L.Map, calque: L.LayerGroup, rendu: L.Canvas, donnees: DonneesDessin) {
  const { points: tous, selection: choisi, onChoisir: choisir, estompes, enTrace } = donnees
  const couleurs = couleursCarte()
  const zoom = carte.getZoom()
  const limites = carte.getBounds().pad(0.25)
  const visibles: PointCarte[] = []
  const ecran: PointEcran[] = []
  for (const point of tous) {
    if (!limites.contains([point.latitude, point.longitude])) continue
    const pixel = carte.project([point.latitude, point.longitude], zoom)
    ecran.push({ x: pixel.x, y: pixel.y, indice: visibles.length })
    visibles.push(point)
  }
  const groupes = regrouper(ecran, zoom >= ZOOM_DETAIL ? RAYON_DETAIL : RAYON_REGROUPEMENT)

  calque.clearLayers()
  for (const groupe of groupes) {
    const membres = groupe.indices
      .map((i) => visibles[i])
      .filter((p): p is PointCarte => p !== undefined)
    const premier = membres[0]
    if (premier === undefined) continue
    if (membres.length === 1) {
      const estChoisi = premier.id === choisi
      const couleur =
        couleurs.get(
          CATEGORIES_CARTE.find((c) => c.valeur === premier.categorie)?.variable ?? '',
        ) ?? 'gray'
      L.circleMarker([premier.latitude, premier.longitude], {
        renderer: rendu,
        radius: estChoisi ? RAYON_POINT + 4 : RAYON_POINT,
        color: couleurs.get('--carte-contour') ?? 'white',
        weight: estChoisi ? 4 : 2,
        fillColor: couleur,
        fillOpacity: estompes.has(premier.id) ? 0.25 : 1,
        opacity: estompes.has(premier.id) ? 0.35 : 1,
        interactive: !enTrace,
        bubblingMouseEvents: false,
      })
        .on('click', () => choisir([premier.id]))
        .addTo(calque)
      continue
    }
    const centre = carte.unproject([groupe.x, groupe.y], zoom)
    const marqueur = L.marker(centre, {
      icon: iconeGroupe(membres, couleurs),
      title: libelleGroupe(membres.length),
      alt: libelleGroupe(membres.length),
      riseOnHover: true,
      interactive: !enTrace,
      keyboard: !enTrace,
      opacity: membres.every((p) => estompes.has(p.id)) ? 0.35 : 1,
    })
    marqueur.on('click', () => {
      const etendue = L.latLngBounds(membres.map((p) => [p.latitude, p.longitude]))
      const memeEndroit =
        carte
          .project(etendue.getNorthEast(), ZOOM_MAX)
          .distanceTo(carte.project(etendue.getSouthWest(), ZOOM_MAX)) < RAYON_DETAIL
      // Des biens au même endroit (un immeuble) ne se sépareront pas : on les liste.
      if (memeEndroit || zoom >= ZOOM_MAX) choisir(membres.map((p) => p.id))
      else carte.fitBounds(etendue, { padding: [48, 48], maxZoom: ZOOM_MAX })
    })
    marqueur.addTo(calque)
  }
}

type Props = {
  points: readonly PointCarte[]
  /** Le bien dont le résumé est ouvert : son point est mis en avant. */
  selection: string | null
  /** Un point touché ; plusieurs quand des biens sont au même endroit (même immeuble). */
  onChoisir: (ids: string[]) => void
  /** Ma position (« Autour de moi ») : la carte s'y centre et la montre. */
  maPosition: { latitude: number; longitude: number; precision: number; tour: number } | null
  /** Vrai sur un écran tactile : la zone à toucher des points est agrandie. */
  tactile: boolean
  /** Les zones dessinées à montrer : contour pointillé de leur couleur et nom au centre. */
  zones: readonly { id: string; nom: string; contour: unknown }[]
  /** La zone choisie en filtre : sa surface est surlignée. */
  zoneSurlignee: string | null
  /** Les biens à estomper (hors de la zone choisie en filtre). */
  estompes: ReadonlySet<string>
  /** La couche des découpages officiels (étape I.6), ou `null` : aucune. Un fond, sans interaction. */
  couche: OptionsCouche | null
  /** La mention de la source de la couche, ajoutée à l'attribution de la carte. */
  mentionCouche: string
  /** Le tracé en cours (mode tracé), ou `null` : la carte montre alors les biens et les zones. */
  trace: EtatTrace | null
  onPoser: (sommet: Sommet) => void
  onFermer: () => void
  onDeplacer: (indice: number, sommet: Sommet) => void
  /** Un côté glissé devient un sommet : ajouté entre le sommet `indice` et le suivant. */
  onInserer: (indice: number, sommet: Sommet) => void
  /** Double-clic (ou double toucher) sur un sommet d'un tracé fermé : le retire. */
  onSupprimer: (indice: number) => void
  /** Quand cet objet change, la carte se cadre sur ces sommets (ouverture d'une retouche). */
  cadrage: { sommets: readonly Sommet[] } | null
}

/**
 * La carte du secteur, sur fond OpenStreetMap (Leaflet). Les points sont dessinés sur un
 * seul calque (canvas) et regroupés à chaque déplacement : seuls ceux de la zone visible sont
 * calculés, ce qui garde la carte fluide avec plusieurs milliers de biens. Toucher une bulle
 * rapproche la vue ; toucher un point ouvre son résumé.
 */
export default function CarteSecteur({
  points,
  selection,
  onChoisir,
  maPosition,
  tactile,
  zones,
  zoneSurlignee,
  estompes,
  couche,
  mentionCouche,
  trace,
  onPoser,
  onFermer,
  onDeplacer,
  onInserer,
  onSupprimer,
  cadrage,
}: Props) {
  const enTrace = trace !== null
  const conteneur = useRef<HTMLDivElement>(null)
  const calqueZonesRef = useRef<L.LayerGroup | null>(null)
  const calqueTraceRef = useRef<L.LayerGroup | null>(null)
  /** Les noms des zones : leur élément et leur centre, pour les masquer sous la couche. */
  const nomsZones = useRef<{ element: HTMLElement; centre: L.LatLng; nom: string }[]>([])
  const actions = useRef({ onPoser, onFermer, onDeplacer, onInserer, onSupprimer })
  const carteRef = useRef<L.Map | null>(null)
  const calqueRef = useRef<L.LayerGroup | null>(null)
  const rendu = useRef<L.Canvas | null>(null)
  const donnees = useRef<DonneesDessin>({ points, selection, onChoisir, estompes, enTrace })
  const premiereVueFaite = useRef(false)
  const maPositionCalque = useRef<L.LayerGroup | null>(null)

  // Les données du dernier affichage, lues par la carte à chaque déplacement.
  useEffect(() => {
    donnees.current = { points, selection, onChoisir, estompes, enTrace }
    actions.current = { onPoser, onFermer, onDeplacer, onInserer, onSupprimer }
  })

  // Création de la carte, une fois.
  useEffect(() => {
    const element = conteneur.current
    if (element === null) return
    const vue = lireVue()
    const carte = L.map(element, {
      zoomControl: false,
      attributionControl: true,
      maxZoom: ZOOM_MAX,
      worldCopyJump: true,
    })
    ajouterFondDeCarte(carte)
    if (vue !== null) {
      carte.setView(vue.centre, vue.zoom)
      premiereVueFaite.current = true
    } else carte.setView(VUE_FRANCE.centre, VUE_FRANCE.zoom)

    // Les zones passent sous les points ; le tracé en cours, au-dessus de tout.
    carte.createPane('zones').style.zIndex = '350'
    carte.createPane('trace').style.zIndex = '650'
    // Les poignées des angles passent au-dessus du trait : il ne traverse plus les ronds.
    carte.createPane('sommets').style.zIndex = '660'
    const toile = L.canvas({
      padding: 0.3,
      tolerance: TOLERANCE_TACTILE,
    })
    // Leaflet peut demander un dernier dessin juste après le retrait de la carte (changement
    // de page) : le dessin est alors ignoré, au lieu d'une erreur.
    const interne = toile as unknown as { _redraw: () => void; _ctx?: unknown }
    const redessiner = interne._redraw.bind(toile)
    interne._redraw = () => {
      if (interne._ctx !== undefined) redessiner()
    }
    const calque = L.layerGroup().addTo(carte)
    rendu.current = toile
    calqueRef.current = calque
    maPositionCalque.current = L.layerGroup().addTo(carte)
    calqueZonesRef.current = L.layerGroup().addTo(carte)
    calqueTraceRef.current = L.layerGroup().addTo(carte)
    carteRef.current = carte

    const auDeplacement = () => {
      garderVue(carte)
      dessiner(carte, calque, toile, donnees.current)
    }
    carte.on('moveend', auDeplacement)
    // La carte prend la taille de son cadre quand celui-ci change (rotation du téléphone).
    const observateur = new ResizeObserver(() => carte.invalidateSize({ pan: false }))
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      carte.off('moveend', auDeplacement)
      // Les points d'abord : sinon le calque de dessin, déjà retiré, serait redessiné une
      // dernière fois (erreur de Leaflet quand la carte est retirée avec ses points).
      calque.clearLayers()
      calqueTraceRef.current?.clearLayers()
      calqueZonesRef.current?.clearLayers()
      retirerCarte(carte)
      carteRef.current = null
      calqueRef.current = null
      maPositionCalque.current = null
      calqueZonesRef.current = null
      calqueTraceRef.current = null
    }
  }, [])

  // Écran tactile : zone à toucher agrandie, et pas de boutons + et − (on pince). À la souris,
  // les boutons de zoom. La carte n'est pas recréée si l'appareil change d'avis.
  useEffect(() => {
    const carte = carteRef.current
    const toile = rendu.current
    if (carte === null || toile === null) return
    toile.options.tolerance = tactile ? TOLERANCE_TACTILE : TOLERANCE_SOURIS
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

  // Les points changent (filtres) ou la sélection : on redessine. Au premier chargement sans
  // vue gardée, la carte cadre tous les biens.
  useEffect(() => {
    const carte = carteRef.current
    const calque = calqueRef.current
    const toile = rendu.current
    if (carte === null || calque === null || toile === null) return
    donnees.current = { points, selection, onChoisir, estompes, enTrace }
    if (!premiereVueFaite.current && points.length > 0) {
      premiereVueFaite.current = true
      const etendue = L.latLngBounds(points.map((p) => [p.latitude, p.longitude]))
      carte.fitBounds(etendue, { padding: [32, 32], maxZoom: 16, animate: false })
      return // `moveend` redessinera.
    }
    dessiner(carte, calque, toile, donnees.current)
  }, [points, selection, onChoisir, estompes, enTrace])

  // Les zones dessinées : contour pointillé de leur couleur, nom au centre ; la zone choisie
  // en filtre est surlignée (surface teintée).
  useEffect(() => {
    const calque = calqueZonesRef.current
    if (calque === null) return
    calque.clearLayers()
    nomsZones.current = []
    const couleurs = couleursCarte()
    for (const zone of zones) {
      const sommets = contourVersTrace(zone.contour)
      if (sommets === null) continue
      const couleur = couleurs.get(`--zone-${rangCouleurZone(zone.id)}`) ?? 'gray'
      const surlignee = zone.id === zoneSurlignee
      const polygone = L.polygon(
        sommets.map((s) => L.latLng(s[0], s[1])),
        {
          pane: 'zones',
          color: couleur,
          weight: surlignee ? 3.5 : 2.5,
          dashArray: '8 6',
          fill: true,
          fillColor: couleur,
          fillOpacity: surlignee ? 0.2 : 0.04,
          interactive: false,
        },
      ).addTo(calque)
      const centre = polygone.getBounds().getCenter()
      const nomZone = L.marker(centre, {
        icon: L.divIcon({
          html: `<span class="carte-nom-zone" style="color:${couleur}"></span>`,
          className: '',
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: -500,
      }).addTo(calque)
      const etiquette = nomZone.getElement()?.querySelector('span')
      etiquette?.replaceChildren(document.createTextNode(zone.nom))
      if (etiquette instanceof HTMLElement) {
        nomsZones.current.push({ element: etiquette, centre, nom: zone.nom })
      }
    }
  }, [zones, zoneSurlignee])

  // La couche des découpages (étape I.6) : un fond sans interaction. Ses libellés suivent le
  // zoom ; le nom d'une zone dessinée est masqué s'il recouvrirait un libellé (son contour
  // pointillé reste visible).
  useEffect(() => {
    const carte = carteRef.current
    if (carte === null || couche === null) return
    const montee = monterCouche(carte, couche)
    const attribution = mentionCouche
    if (attribution !== '') carte.attributionControl.addAttribution(attribution)
    const placer = () => {
      const pris = montee.miseEnPage()
      for (const nom of nomsZones.current) {
        const point = carte.latLngToContainerPoint(nom.centre)
        const largeur = largeurNom(nom.nom)
        const rect = { x: point.x - largeur / 2, y: point.y - 8, largeur, hauteur: 16 }
        nom.element.style.visibility = pris.some((p) => rectanglesSeRecouvrent(p, rect))
          ? 'hidden'
          : ''
      }
    }
    placer()
    carte.on('zoomend moveend', placer)
    return () => {
      carte.off('zoomend moveend', placer)
      montee.retirer()
      if (attribution !== '') carte.attributionControl.removeAttribution(attribution)
      for (const nom of nomsZones.current) nom.element.style.visibility = ''
    }
  }, [couche, mentionCouche, zones, zoneSurlignee])

  // Mode tracé : curseur en croix, pas de zoom au double toucher, un clic pose un sommet. La
  // carte se déplace toujours au glisser ; le seuil de 10 px sépare un toucher d'un glisser.
  useEffect(() => {
    const carte = carteRef.current
    if (carte === null) return
    const contenant = carte.getContainer()
    contenant.classList.toggle('carte-trace', enTrace)
    if (!enTrace) return
    carte.doubleClickZoom.disable()
    ;(carte.options as { clickTolerance?: number }).clickTolerance = 10
    const poser = (evenement: L.LeafletMouseEvent) => {
      const position = evenement.latlng.wrap()
      actions.current.onPoser([position.lat, position.lng])
    }
    carte.on('click', poser)
    return () => {
      carte.off('click', poser)
      carte.doubleClickZoom.enable()
      contenant.classList.remove('carte-trace')
    }
  }, [enTrace])

  // Le tracé en cours : le trait, et un sommet à toucher (44 px) par point posé.
  useEffect(() => {
    const calque = calqueTraceRef.current
    if (calque === null) return
    calque.clearLayers()
    if (trace === null || trace.sommets.length === 0) return
    const couleur = couleursCarte().get('--accent') ?? 'blue'
    const positions = trace.sommets.map((s) => L.latLng(s[0], s[1]))
    // Trait pointillé et surface teintée, comme sur la maquette : le côté qui reviendrait au
    // premier point fait partie de la forme, il suit donc les points quand on en glisse un.
    const style = {
      pane: 'trace',
      color: couleur,
      weight: 2.2,
      dashArray: '5 4',
      interactive: false,
    }
    const forme =
      positions.length >= 3
        ? L.polygon(positions, { ...style, fillColor: couleur, fillOpacity: 0.15 })
        : L.polyline(positions, style)
    forme.addTo(calque)
    const deplacable = trace.ferme || !tactile
    positions.forEach((position, indice) => {
      const premier = indice === 0
      const peutFermer = premier && !trace.ferme && positions.length >= 3
      const marqueur = L.marker(position, {
        icon: L.divIcon({
          html: '<span></span>',
          className: `carte-sommet${premier ? ' carte-sommet-premier' : ''}`,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        }),
        pane: 'sommets',
        draggable: deplacable,
        keyboard: false,
        zIndexOffset: 1000,
        title: peutFermer
          ? 'Premier point : touchez-le pour fermer le tracé'
          : `Point ${indice + 1}`,
        alt: `Point ${indice + 1} du tracé`,
        bubblingMouseEvents: false,
      })
      marqueur.on('click', () => {
        if (peutFermer) actions.current.onFermer()
      })
      // Pendant le glissé, seul le trait suit ; la page est prévenue au relâcher.
      marqueur.on('drag', () => {
        const ici = marqueur.getLatLng()
        const courants = positions.map((p, i) => (i === indice ? ici : p))
        if (forme instanceof L.Polygon || forme instanceof L.Polyline) forme.setLatLngs(courants)
      })
      marqueur.on('dragend', () => {
        const ici = marqueur.getLatLng().wrap()
        actions.current.onDeplacer(indice, [ici.lat, ici.lng])
      })
      marqueur.on('dblclick', (evenement) => {
        L.DomEvent.stop(evenement)
        if (trace.ferme) actions.current.onSupprimer(indice)
      })
      marqueur.addTo(calque)
    })
    // Tracé fermé : une pastille au milieu de chaque côté. La glisser crée un sommet à l'endroit
    // où on la lâche, entre les deux sommets du côté.
    milieuxDesCotes(trace).forEach((milieu, indice) => {
      const pastille = L.marker(L.latLng(milieu[0], milieu[1]), {
        icon: L.divIcon({
          html: '<span></span>',
          className: 'carte-sommet carte-sommet-milieu',
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        }),
        pane: 'sommets',
        draggable: true,
        keyboard: false,
        zIndexOffset: 500,
        title: 'Glissez pour ajouter un point sur ce côté',
        alt: `Ajouter un point sur le côté ${indice + 1} du tracé`,
        bubblingMouseEvents: false,
      })
      // Pendant le glissé, le trait montre déjà le nouveau sommet.
      pastille.on('drag', () => {
        const ici = pastille.getLatLng()
        const courants = [...positions]
        courants.splice(indice + 1, 0, ici)
        forme.setLatLngs(courants)
      })
      pastille.on('dragend', () => {
        const ici = pastille.getLatLng().wrap()
        actions.current.onInserer(indice, [ici.lat, ici.lng])
      })
      pastille.addTo(calque)
    })
  }, [trace, tactile])

  // Ouverture d'une retouche : la carte se cadre sur le tracé.
  useEffect(() => {
    const carte = carteRef.current
    if (carte === null || cadrage === null || cadrage.sommets.length === 0) return
    premiereVueFaite.current = true
    const etendue = L.latLngBounds(cadrage.sommets.map((s) => L.latLng(s[0], s[1])))
    carte.fitBounds(etendue, { padding: [48, 48], maxZoom: 18, animate: false })
  }, [cadrage])

  // « Autour de moi » : la carte se centre sur ma position et la montre.
  useEffect(() => {
    const carte = carteRef.current
    const calque = maPositionCalque.current
    if (carte === null || calque === null || maPosition === null) return
    const couleurs = couleursCarte()
    const ici = L.latLng(maPosition.latitude, maPosition.longitude)
    calque.clearLayers()
    L.circle(ici, {
      radius: maPosition.precision,
      color: couleurs.get('--carte-ma-position') ?? 'blue',
      weight: 1,
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(calque)
    L.marker(ici, {
      icon: L.divIcon({
        html: '<div class="carte-ma-position"></div>',
        className: '',
        iconSize: [18, 18],
      }),
      interactive: false,
      keyboard: false,
    }).addTo(calque)
    carte.flyTo(ici, Math.max(carte.getZoom(), ZOOM_DETAIL), { duration: 0.6 })
  }, [maPosition])

  return (
    <div
      ref={conteneur}
      className="carte-secteur size-full"
      role="region"
      aria-label="Carte du secteur : les biens connus, colorés selon leur situation"
    />
  )
}
