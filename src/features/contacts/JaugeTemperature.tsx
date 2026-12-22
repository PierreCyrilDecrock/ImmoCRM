import type { Jauge } from './fiche-contact'

type Props = {
  /** `null` : rien n'est renseigné, trois barres vides. */
  jauge: Jauge | null
  className?: string
}

/** Hauteur de chaque barre, de la plus basse à la plus haute, sur une boîte de 12. */
const HAUTEURS = [5, 8.5, 12] as const

/**
 * La jauge d'une température (règle 16 : une couleur, un sens) : trois barres croissantes,
 * pleines en encre, vides en `bord-fort` (au moins 3:1 sur la surface, et l'encre au moins
 * 4,5:1 sur les barres vides, dans les deux thèmes). Un dessin seul : le mot suit toujours,
 * et c'est lui que lit un lecteur d'écran. Aucune jauge pour un contact en veille.
 */
export default function JaugeTemperature({ jauge, className = '' }: Props) {
  if (jauge !== null && jauge.attenue) return null
  const pleines = jauge?.barres ?? 0
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 13 12"
      className={`h-3 w-[13px] shrink-0 ${className}`}
      focusable="false"
    >
      {HAUTEURS.map((hauteur, rang) => (
        <g key={hauteur}>
          <rect
            x={rang * 5}
            y={12 - hauteur}
            width="3"
            height={hauteur}
            rx="1"
            className="fill-bord-fort"
          />
          {/* Le plein monte ou descend, une barre après l'autre. */}
          <rect
            x={rang * 5}
            y={12 - hauteur}
            width="3"
            height={hauteur}
            rx="1"
            className={`origin-bottom fill-encre [transform-box:fill-box] motion-safe:transition-transform motion-safe:duration-200 ${rang < pleines ? '' : 'scale-y-0'}`}
            style={{ transitionDelay: `${rang * 60}ms` }}
          />
        </g>
      ))}
    </svg>
  )
}
