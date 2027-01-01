import { useState } from 'react'
import { formaterDateCourte } from '../lib/dates'
import { prixInsecables } from '../lib/nombres'

export type LigneSuite = {
  /** `null` : avant le début de l'historique, la date est inconnue. */
  jour: string | null
  texte: string
  /** Une précision sous le texte, en gris. */
  detail?: string
  /** À droite, en chiffres alignés : « + 61 j ». */
  valeur?: string
  /** Sous la valeur, en gris : « − 10 000 € » sous le prix. */
  sousValeur?: string
}

const CLASSES_SUITE =
  'inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte'

type Props = {
  /** La plus récente d'abord. */
  lignes: readonly LigneSuite[]
  aujourdhui: string
  /** Dit sous la liste depuis quand on suit la fiche, si elle existait avant. */
  mention?: string | null
}

/** Au-delà, les plus anciennes attendent un toucher : une liste se pagine (règle 1). */
const LIGNES_MONTREES = 12

/** La suite datée des changements, à placer dans le détail d'un `ResumeHistorique`. */
export default function SuiteChangements({ lignes, aujourdhui, mention = null }: Props) {
  const [tout, setTout] = useState(false)
  const caches = tout ? 0 : Math.max(0, lignes.length - LIGNES_MONTREES)
  return (
    <>
      <ol className="divide-y divide-bord">
        {lignes.slice(0, lignes.length - caches).map((ligne, rang) => (
          <li key={rang} className="flex gap-3 py-2 text-sm">
            <span className="w-18 shrink-0 text-encre-douce tabular-nums">
              {ligne.jour === null ? 'Avant' : formaterDateCourte(ligne.jour, aujourdhui)}
            </span>
            <span className="min-w-0 flex-1 break-words text-encre">
              {prixInsecables(ligne.texte)}
              {ligne.detail !== undefined && (
                <span className="block text-encre-douce">{prixInsecables(ligne.detail)}</span>
              )}
            </span>
            {ligne.valeur !== undefined && (
              <span className="shrink-0 text-right font-semibold whitespace-nowrap text-encre tabular-nums">
                {ligne.valeur}
                {ligne.sousValeur !== undefined && (
                  <span className="block font-normal text-encre-douce">{ligne.sousValeur}</span>
                )}
              </span>
            )}
          </li>
        ))}
      </ol>
      {caches > 0 && (
        <button type="button" onClick={() => setTout(true)} className={CLASSES_SUITE}>
          {caches === 1 ? 'Afficher la plus ancienne' : `Afficher les ${caches} plus anciennes`}
        </button>
      )}
      {mention !== null && <p className="pb-2 text-sm text-encre-douce">{mention}</p>}
    </>
  )
}
