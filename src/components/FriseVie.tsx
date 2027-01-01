import { useState } from 'react'
import { formaterDateCourte } from '../lib/dates'
import { formaterNombre } from '../lib/nombres'

/** Une période de la frise, avec la couleur que lui donne le domaine. */
export type PeriodeFrise = {
  nom: string
  /** Classe de fond, par son nom : `bg-carte-mandat`, `bg-accent/50`. */
  couleur: string
  /** `null` : commencée avant l'historique ; la durée est alors un minimum. */
  debut: string | null
  jours: number
  enCours: boolean
}

type Props = {
  periodes: readonly PeriodeFrise[]
  aujourdhui: string
  /** Le jour où l'historique a commencé : la limite d'une période au début inconnu. */
  debutHistorique: string
  /** La bande seule (la liste est dans le détail), la liste seule, ou les deux. */
  montrer?: 'bande' | 'liste' | 'tout'
}

/** Au-delà, les plus anciennes attendent un toucher : une liste se pagine (règle 1). */
const PERIODES_MONTREES = 12

/**
 * Une vie en bandes (maquette J.7) : chaque période occupe une largeur proportionnelle à sa
 * durée ; dessous, son nom, sa durée et son premier jour. La bande est un dessin : la liste (ou
 * la phrase qui l'accompagne) dit la même chose en mots.
 */
export default function FriseVie({
  periodes,
  aujourdhui,
  debutHistorique,
  montrer = 'tout',
}: Props) {
  const [tout, setTout] = useState(false)
  const caches = tout ? 0 : Math.max(0, periodes.length - PERIODES_MONTREES)
  return (
    <div className="flex flex-col gap-3">
      {montrer !== 'liste' && (
        <div
          aria-hidden="true"
          className={`flex h-3 overflow-hidden rounded-full ${
            periodes.length > PERIODES_MONTREES * 2 ? '' : 'gap-0.5'
          }`}
        >
          {periodes.map((periode, rang) => (
            <span
              key={rang}
              className={`h-full ${periodes.length > PERIODES_MONTREES * 2 ? '' : 'min-w-1'} ${periode.couleur}`}
              style={{ flex: `${Math.max(1, periode.jours)} 1 0%` }}
            />
          ))}
        </div>
      )}
      {montrer !== 'bande' && (
        <>
          {caches > 0 && (
            <button
              type="button"
              onClick={() => setTout(true)}
              className="-mb-2 inline-flex min-h-11 items-center self-start text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
            >
              {caches === 1
                ? 'Afficher la période plus ancienne'
                : `Afficher les ${caches} périodes plus anciennes`}
            </button>
          )}
          <ol className="grid grid-cols-1 gap-x-6 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {periodes.slice(caches).map((periode, rang) => (
              <li key={rang} className="flex min-w-0 items-baseline gap-2 py-1 text-sm">
                <span
                  aria-hidden="true"
                  className={`size-2.5 shrink-0 self-center rounded-full ${periode.couleur}`}
                />
                <span className={`min-w-0 text-encre ${periode.enCours ? 'font-semibold' : ''}`}>
                  {periode.nom}
                </span>
                <span className="ml-auto text-right text-encre-douce tabular-nums">
                  {periode.debut === null ? 'au moins ' : ''}
                  {formaterNombre(periode.jours)} j ·{' '}
                  <span className="whitespace-nowrap">
                    {periode.debut === null ? 'avant le' : 'dès le'}{' '}
                    {formaterDateCourte(periode.debut ?? debutHistorique, aujourdhui)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
