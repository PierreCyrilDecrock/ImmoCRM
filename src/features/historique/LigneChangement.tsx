import Icone from '../../components/Icone'
import { prixInsecables } from '../../lib/nombres'
import type { Changement } from './fil-changements'

/** Un changement dans le fil d'activité : une ligne légère, qui ne se touche pas. */
export default function LigneChangement({ changement }: { changement: Changement }) {
  return (
    <li className="flex items-start gap-2.5 px-3 py-1.5 text-sm text-encre-douce md:px-4">
      <Icone nom="horloge" className="mt-0.5 size-4 shrink-0" />
      <p className="min-w-0 flex-1 break-words">
        {changement.qui !== null && changement.qui !== '' && (
          <>
            <span className="font-medium text-encre">{changement.qui}</span>
            {' · '}
          </>
        )}
        {prixInsecables(changement.texte ?? '')}
      </p>
    </li>
  )
}
