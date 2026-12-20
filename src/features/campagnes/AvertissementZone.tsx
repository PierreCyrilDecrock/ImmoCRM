import type { ZoneDeCampagne } from './zone-campagne'
import { avertissementZone } from './zone-campagne'

/**
 * L'avertissement d'une campagne dont la zone est archivée ou encore à reprendre (étape I.5).
 * Il n'empêche rien : le bilan, les rues déjà parcourues et les contacts restent consultables.
 */
export default function AvertissementZone({ zone }: { zone: ZoneDeCampagne | undefined }) {
  const texte = avertissementZone(zone)
  if (texte === null) return null
  return (
    <p
      role="status"
      className="rounded-xl bg-alerte-doux px-3.5 py-3 text-sm font-medium text-alerte ring-1 ring-alerte/20"
    >
      {texte}
    </p>
  )
}
