import { useState } from 'react'
import Carte from '../../components/Carte'
import Message from '../../components/Message'
import { formaterDate } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { estCorrection } from '../../lib/propositions'
import type { PrixBien } from './biens'
import { lignesDePrix, type PrixEfface } from './historique-prix'

type Props = {
  /** L'historique, le plus récent d'abord ; `null` s'il n'a pas pu être lu. */
  prix: readonly PrixBien[] | null
  /** Les plus récents seulement, puis « Afficher les 2 autres » (vue d'ensemble). */
  limite?: number
  /** Les jours où le prix a été effacé (`prixEffaces`), lus à part. */
  effaces?: readonly PrixEfface[]
}

/**
 * « Historique des prix » de la fiche d'un bien (vue d'ensemble, maquette b03, étape H.10) :
 * chaque prix enregistré, sa date et l'écart avec le précédent (« − 10 000 € (− 3,3 %) »),
 * puis le motif du changement s'il a été donné et son origine (avenant, mandat), et les prix
 * effacés (étape J.8).
 * La base note chaque changement de prix : modifier le prix allonge la liste.
 */
export default function HistoriquePrix({ prix, limite, effaces = [] }: Props) {
  const [tout, setTout] = useState(false)
  const lignes = prix === null ? null : lignesDePrix(prix, effaces)
  const montres = lignes === null || tout || limite === undefined ? lignes : lignes.slice(0, limite)
  const caches = lignes === null || montres === null ? 0 : lignes.length - montres.length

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
            {montres.map((ligne) => (
              <li key={ligne.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                <span className="text-sm text-encre-douce tabular-nums">
                  {formaterDate(ligne.le)}
                </span>
                <span
                  className={`ml-auto text-base font-semibold tabular-nums ${
                    ligne.prix === null ? 'text-encre-douce' : 'text-encre'
                  }`}
                >
                  {ligne.prix === null ? 'Prix effacé' : formaterPrix(ligne.prix)}
                </span>
                {ligne.detail !== '' && (
                  <span className="w-full text-right text-sm break-words text-encre-douce">
                    {ligne.detail}
                  </span>
                )}
              </li>
            ))}
          </ol>
          {prix.some((ligne) => estCorrection(ligne.motif)) && (
            <p className="mt-1 text-sm text-encre-douce">
              Une correction ne compte pas comme une baisse.
            </p>
          )}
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
