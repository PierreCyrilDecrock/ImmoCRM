import { INDICATEURS, objectifAtteint } from '../tableau-de-bord/effort'
import { phraseHygieneFigee } from './chiffres-figes'
import type { ChiffresRevue } from './revue'

const LIBELLES = {
  appels: 'Appels',
  portes: 'Portes',
  contacts: 'Contacts',
  estimations: 'Estimations',
} as const

/**
 * Les chiffres figés d'une revue passée (étape J.10, ligne 41) : l'effort de la semaine face
 * aux objectifs de ce jour-là, et les trois compteurs d'hygiène. `null` : une revue d'avant.
 */
export default function ChiffresRevuePassee({ chiffres }: { chiffres: ChiffresRevue | null }) {
  if (chiffres === null) {
    return (
      <p className="border-t border-bord pt-2 text-sm text-encre-douce">
        Chiffres non gardés pour cette semaine.
      </p>
    )
  }
  const { effort, objectifs, hygiene } = chiffres
  return (
    <div className="flex flex-col gap-2 border-t border-bord pt-2">
      <ul
        aria-label="Chiffres le jour de la revue"
        className="grid grid-cols-2 gap-x-6 gap-y-1 min-[480px]:grid-cols-4"
      >
        {INDICATEURS.map(({ cle }) => {
          const atteint = objectifAtteint(effort[cle], objectifs[cle])
          return (
            <li key={cle} className="flex flex-col">
              <span
                className={`text-base font-semibold tabular-nums ${atteint ? 'text-succes' : 'text-encre'}`}
              >
                {effort[cle]}
                {objectifs[cle] !== null && (
                  <span className="font-normal text-encre-douce">
                    <span aria-hidden="true"> / </span>
                    <span className="sr-only"> sur </span>
                    {objectifs[cle]}
                  </span>
                )}
              </span>
              <span className="text-sm text-encre-douce">
                {LIBELLES[cle]}
                {atteint && <span className="sr-only">, objectif atteint</span>}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-encre-douce">{phraseHygieneFigee(hygiene)}.</p>
    </div>
  )
}
