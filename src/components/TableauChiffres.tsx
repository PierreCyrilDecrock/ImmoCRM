import type { ReactNode } from 'react'

type Props = {
  /** Ce qu'on ouvre : « Voir les chiffres par semaine ». */
  titre: string
  entetes: readonly string[]
  /** La première cellule nomme la ligne ; les autres sont alignées à droite. */
  lignes: readonly { cle: string; cellules: readonly ReactNode[] }[]
}

/**
 * Le tableau d'un graphique (étape J.10), replié sous lui : mêmes chiffres que le dessin, qui
 * est caché aux lecteurs d'écran. Il s'ouvre au clavier (Entrée ou Espace) et peut contenir
 * des liens vers les listes.
 */
export default function TableauChiffres({ titre, entetes, lignes }: Props) {
  return (
    <details className="group rounded-xl bg-creux/60 ring-1 ring-bord">
      <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-encre focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte">
        {titre}
      </summary>
      {/* Atteignable au clavier : sur un téléphone étroit, un tableau large défile de côté. */}
      <div
        role="region"
        aria-label={titre}
        tabIndex={0}
        className="overflow-x-auto px-3 pb-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte"
      >
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-bord text-encre-douce">
              {entetes.map((entete, rang) => (
                <th
                  key={entete}
                  scope="col"
                  className={`py-2 font-medium ${rang === 0 ? 'pr-2' : 'px-1 text-right'}`}
                >
                  {entete}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bord">
            {lignes.map(({ cle, cellules }) => (
              <tr key={cle}>
                {cellules.map((cellule, rang) =>
                  rang === 0 ? (
                    <th
                      key={rang}
                      scope="row"
                      className="py-2 pr-2 font-medium whitespace-nowrap text-encre"
                    >
                      {cellule}
                    </th>
                  ) : (
                    <td key={rang} className="px-1 py-2 text-right text-encre tabular-nums">
                      {cellule}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
