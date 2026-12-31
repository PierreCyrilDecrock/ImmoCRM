import { useState } from 'react'
import Carte from '../../components/Carte'
import Message from '../../components/Message'
import { formaterDate } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { lignePrix, type PrixBien } from './biens'

type Props = {
  /** L'historique, le plus récent d'abord ; `null` s'il n'a pas pu être lu. */
  prix: readonly PrixBien[] | null
  /** Les plus récents seulement, puis « Afficher les 2 autres » (vue d'ensemble). */
  limite?: number
}

/**
 * « Historique des prix » de la fiche d'un bien (vue d'ensemble, maquette b03, étape H.10) :
 * chaque prix enregistré, sa date et l'écart avec le précédent (« − 10 000 € (− 3,3 %) »),
 * puis le motif du changement s'il a été donné.
 * La base note chaque changement de prix : modifier le prix allonge la liste.
 */
export default function HistoriquePrix({ prix, limite }: Props) {
  const [tout, setTout] = useState(false)
  const montres = prix === null || tout || limite === undefined ? prix : prix.slice(0, limite)
  const caches = prix === null || montres === null ? 0 : prix.length - montres.length

  return (
    <Carte titre="Historique des prix">
      {prix === null || montres === null ? (
        <Message genre="erreur">L'historique n'a pas pu être lu. Rechargez la page.</Message>
      ) : prix.length === 0 ? (
        <p className="text-sm text-encre-douce">
          Aucun prix enregistré. Dès qu'un prix est saisi, puis à chaque changement, il est noté ici
          avec sa date.
        </p>
      ) : (
        <>
          <ol className="divide-y divide-bord">
            {montres.map((ligne, rang) => {
              const detail = lignePrix(prix, rang)
              return (
                <li key={ligne.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                  <span className="text-sm text-encre-douce tabular-nums">
                    {formaterDate(ligne.created_at)}
                  </span>
                  <span className="ml-auto text-base font-semibold text-encre tabular-nums">
                    {formaterPrix(ligne.prix)}
                  </span>
                  {detail !== '' && (
                    <span className="w-full text-right text-sm break-words text-encre-douce">
                      {detail}
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
          {caches > 0 && (
            <button
              type="button"
              onClick={() => setTout(true)}
              className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
            >
              {caches === 1
                ? 'Afficher le prix plus ancien'
                : `Afficher les ${caches} plus anciens`}
            </button>
          )}
        </>
      )}
    </Carte>
  )
}
