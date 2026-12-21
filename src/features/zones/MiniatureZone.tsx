import { useMemo } from 'react'
import { rangCouleurZone, validerContour } from './contour'
import { dessinerVignette } from './vignette'

const LARGEUR = 64
const HAUTEUR = 48

/**
 * La miniature du contour d'une zone : un dessin SVG sur un fond simple, sans fond de carte ni
 * appel au réseau. Le contour est de la couleur de la zone (décision D12), en trait plein et
 * teinte légère ; une zone sans contour lisible montre un cadre vide. Purement décoratif : le
 * nom de la zone est écrit à côté.
 */
export default function MiniatureZone({ id, contour }: { id: string; contour: unknown }) {
  const dessin = useMemo(() => {
    const verdict = validerContour(contour)
    return dessinerVignette(verdict.ok ? verdict.contour : null, [], new Set(), LARGEUR, HAUTEUR)
      .contour
  }, [contour])
  const couleur = `var(--zone-${rangCouleurZone(id)})`
  return (
    <svg
      viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
      width={LARGEUR}
      height={HAUTEUR}
      aria-hidden="true"
      focusable="false"
      className="shrink-0 rounded-lg bg-creux ring-1 ring-bord"
    >
      {dessin !== null && (
        <polygon
          points={dessin}
          fill={couleur}
          fillOpacity={0.18}
          stroke={couleur}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}
