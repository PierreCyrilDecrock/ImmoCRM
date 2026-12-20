import L from 'leaflet'
import { formaterNombre } from '../../lib/nombres'
import { couleursCarte } from './fond-de-carte'
import {
  angleHautGauche,
  LIBELLE,
  largeurNom,
  libellesSansRecouvrement,
  niveauLibelle,
  type CandidatLibelle,
  type Decoupage,
  type NiveauLibelle,
  type RectanglePixels,
  type UniteDecoupage,
} from './decoupages'

/**
 * La couche des découpages officiels sur la carte (étape I.6) : un **fond de carte**, sans
 * aucune interaction. Les formes et les libellés sont non interactifs (les événements passent
 * au travers : le tracé d'une zone, les points de biens et la carte se comportent comme sans
 * couche) et le style coupe tout `pointer-events`.
 */

export const PANE_DECOUPAGES = 'decoupages'

export type OptionsCouche = {
  couche: Decoupage
  unites: readonly UniteDecoupage[]
  /** Le nombre de biens par code d'unité. */
  biens: ReadonlyMap<string, number>
}

export type CoucheMontee = {
  /** Place les libellés selon le zoom et la vue ; renvoie les rectangles pris (pixels écran). */
  miseEnPage: () => RectanglePixels[]
  retirer: () => void
}

const MARGE_LIBELLE = 5

function latLngs(unite: UniteDecoupage): L.LatLngExpression[][][] {
  return unite.polygones.map((polygone) =>
    polygone.map((anneau) => anneau.map((p): L.LatLngExpression => [p[1], p[0]])),
  )
}

/** Le contenu du libellé selon le niveau : le nom seul, ou le nom et les chiffres. */
function contenuLibelle(unite: UniteDecoupage, biens: number, niveau: NiveauLibelle): HTMLElement {
  const racine = document.createElement('div')
  racine.className = 'carte-libelle-decoupage'
  const nom = document.createElement('strong')
  nom.textContent = unite.nom
  racine.append(nom)
  if (niveau === 'complet') {
    const ligne = (texte: string) => {
      const element = document.createElement('span')
      element.style.display = 'block'
      element.textContent = texte
      racine.append(element)
    }
    ligne(
      unite.habitants === null
        ? 'Habitants : non connu'
        : `${formaterNombre(unite.habitants)} habitants`,
    )
    ligne(
      unite.partProprietaires === null
        ? 'Propriétaires : non connu'
        : `${unite.partProprietaires} % de propriétaires`,
    )
    ligne(`${formaterNombre(biens)} bien${biens > 1 ? 's' : ''}`)
  }
  return racine
}

/**
 * Monte la couche : les contours une fois, les libellés à chaque `miseEnPage` (zoom, déplacement).
 * Un libellé n'est montré que s'il tient dans son unité et ne recouvre aucun autre ; les plus
 * grandes unités passent en premier.
 */
export function monterCouche(carte: L.Map, options: OptionsCouche): CoucheMontee {
  if (carte.getPane(PANE_DECOUPAGES) === undefined) {
    const pane = carte.createPane(PANE_DECOUPAGES)
    // Sous les zones dessinées (350) et les points : un fond.
    pane.style.zIndex = '300'
    pane.style.pointerEvents = 'none'
  }
  const calque = L.layerGroup().addTo(carte)
  const libelles = L.layerGroup().addTo(carte)
  const visibles = options.unites
  const couleur = couleursCarte().get('--carte-decoupage') ?? '#4a5a78'
  const rendu = L.svg({ pane: PANE_DECOUPAGES, padding: 0.3 })
  for (const unite of visibles) {
    L.polygon(latLngs(unite), {
      renderer: rendu,
      pane: PANE_DECOUPAGES,
      color: couleur,
      weight: options.couche === 'iris' ? 1.5 : 2,
      dashArray: options.couche === 'iris' ? '4 4' : undefined,
      opacity: 0.8,
      fill: true,
      fillColor: couleur,
      fillOpacity: 0.06,
      interactive: false,
      bubblingMouseEvents: true,
    }).addTo(calque)
  }

  const miseEnPage = (): RectanglePixels[] => {
    libelles.clearLayers()
    const zone = carte.getBounds().pad(0.1)
    type Candidat = CandidatLibelle & {
      unite: UniteDecoupage
      niveau: NiveauLibelle
      surface: number
    }
    const candidats: Candidat[] = []
    for (const unite of visibles) {
      const { minLon, maxLon, minLat, maxLat } = unite.rect
      if (!zone.intersects(L.latLngBounds([minLat, minLon], [maxLat, maxLon]))) continue
      const nordOuest = carte.latLngToContainerPoint([maxLat, minLon])
      const sudEst = carte.latLngToContainerPoint([minLat, maxLon])
      const largeur = sudEst.x - nordOuest.x
      const hauteur = sudEst.y - nordOuest.y
      const niveau = niveauLibelle(unite.nom, largeur, hauteur)
      if (niveau === 'aucun') continue
      const angle = angleHautGauche(unite)
      const point = carte.latLngToContainerPoint([angle[1], angle[0]])
      candidats.push({
        id: unite.code,
        unite,
        niveau,
        surface: largeur * hauteur,
        rect: {
          x: point.x + MARGE_LIBELLE,
          y: point.y + MARGE_LIBELLE,
          largeur:
            niveau === 'complet'
              ? Math.max(LIBELLE.largeurCompletMin, largeurNom(unite.nom))
              : largeurNom(unite.nom),
          hauteur: niveau === 'complet' ? LIBELLE.completHauteur : LIBELLE.nomHauteur,
        },
      })
    }
    // Les plus grandes unités d'abord : leur libellé est gardé en priorité.
    candidats.sort((a, b) => b.surface - a.surface)
    const gardes = libellesSansRecouvrement(candidats)
    const pris: RectanglePixels[] = []
    for (const candidat of candidats) {
      if (!gardes.has(candidat.id)) continue
      pris.push(candidat.rect)
      const element = contenuLibelle(
        candidat.unite,
        options.biens.get(candidat.id) ?? 0,
        candidat.niveau,
      )
      const angle = angleHautGauche(candidat.unite)
      L.marker([angle[1], angle[0]], {
        pane: PANE_DECOUPAGES,
        icon: L.divIcon({
          html: element,
          className: '',
          iconSize: [0, 0],
          iconAnchor: [-MARGE_LIBELLE, -MARGE_LIBELLE],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: -1000,
      }).addTo(libelles)
    }
    return pris
  }

  return {
    miseEnPage,
    retirer: () => {
      libelles.clearLayers()
      calque.clearLayers()
      libelles.remove()
      calque.remove()
    },
  }
}
