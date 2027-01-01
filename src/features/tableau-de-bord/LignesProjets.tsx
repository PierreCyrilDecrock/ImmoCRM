import { Link } from 'react-router-dom'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import type { NomProjet } from './lecture-parcours'
import { cheminProjet, type Cote, type ProjetParcours } from './parcours-projets'

type Props = {
  cote: Cote
  noms: ReadonlyMap<string, NomProjet>
  lignes: readonly { cle: string; projet: ProjetParcours; detail?: string; fin?: string }[]
}

/** Quelques projets dans une carte : son nom, qui ouvre sa fiche, et ce qu'il faut en savoir. */
export default function LignesProjets({ cote, noms, lignes }: Props) {
  return (
    <ul className="flex flex-col divide-y divide-bord">
      {lignes.map(({ cle, projet, detail, fin }) => (
        <li key={cle} className="flex min-h-11 flex-col justify-center py-2 text-sm">
          <span className="flex items-baseline justify-between gap-3">
            <Link to={cheminProjet(cote, projet.id)} className={`min-w-0 truncate ${CLASSES_LIEN}`}>
              {noms.get(projet.id)?.titre ?? 'Projet'}
            </Link>
            {fin !== undefined && (
              <span className="shrink-0 font-semibold text-encre tabular-nums">{fin}</span>
            )}
          </span>
          {detail !== undefined && <span className="text-encre-douce">{detail}</span>}
        </li>
      ))}
    </ul>
  )
}
