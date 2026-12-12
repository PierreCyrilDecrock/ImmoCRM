import { useState } from 'react'
import { formaterDateCourte, numeroSemaine } from '../../lib/dates'
import { accorder, formaterDecimal } from '../../lib/nombres'
import {
  finDeLaSemaine,
  hautHistorique,
  INDICATEURS,
  regularite,
  type CleIndicateur,
  type ObjectifsEffort,
  type SemaineEffort,
} from './effort'

type Props = {
  semaines: readonly SemaineEffort[]
  objectifs: ObjectifsEffort
  aujourdhui: string
}

/** « semaine 47, du 16 nov. au 22 nov. » */
function periodeSemaine(lundi: string, aujourdhui: string): string {
  return `semaine ${numeroSemaine(lundi)}, du ${formaterDateCourte(lundi, aujourdhui)} au ${formaterDateCourte(finDeLaSemaine(lundi), aujourdhui)}`
}

/**
 * Un petit graphique en colonnes : une colonne par semaine, la semaine en cours en bleu plein,
 * les précédentes en bleu adouci ; une semaine à zéro garde sa place, marquée d'un trait gris
 * sur la ligne de base (l'historique n'a pas de trou). L'objectif est une ligne en tirets,
 * avec son nombre. Toucher ou survoler une colonne affiche sa semaine au-dessus du graphique.
 * Le dessin est caché aux lecteurs d'écran : le tableau « Voir les chiffres » dit la même chose.
 */
function Colonnes({
  semaines,
  cle,
  objectif,
  aujourdhui,
}: {
  semaines: readonly SemaineEffort[]
  cle: CleIndicateur
  objectif: number | null
  aujourdhui: string
}) {
  const indicateur = INDICATEURS.find((i) => i.cle === cle)
  const [choisie, setChoisie] = useState(semaines.length - 1)
  const haut = hautHistorique(semaines, cle, objectif)
  const semaine = semaines[choisie] ?? semaines.at(-1)
  const enCours = choisie === semaines.length - 1
  const valeur = semaine?.[cle] ?? 0

  return (
    <div aria-hidden="true" className="flex flex-col gap-1.5">
      <div className="flex min-h-5 items-baseline justify-between gap-3 text-xs text-encre-douce">
        <p className="min-w-0">
          {semaine !== undefined && (
            <>
              <span className="font-semibold text-encre tabular-nums">
                {accorder(valeur, indicateur?.singulier ?? '', indicateur?.pluriel)}
              </span>{' '}
              {enCours ? 'cette semaine' : `en ${periodeSemaine(semaine.semaine, aujourdhui)}`}
            </>
          )}
        </p>
        {/* La légende de la ligne d'objectif, hors du graphique : elle ne cache aucune colonne. */}
        {objectif !== null && objectif > 0 && (
          <p className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <span className="w-4 border-t-[1.5px] border-dashed border-encre-douce" />
            Objectif {objectif}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        {/* Graduations : le haut de l'axe et zéro. */}
        <div className="flex h-28 w-6 shrink-0 flex-col justify-between text-right text-mini text-encre-douce tabular-nums">
          <span className="-translate-y-1/2">{haut}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="relative h-28 min-w-0 flex-1">
          {/* Grille : le haut et la ligne de base, en filet discret. */}
          <div className="absolute inset-x-0 top-0 border-t border-bord" />
          <div className="absolute inset-x-0 bottom-0 border-t border-bord-fort/60" />
          <div className="absolute inset-0 flex items-end justify-between gap-0.5">
            {semaines.map((s, rang) => {
              const v = s[cle]
              const courante = rang === semaines.length - 1
              return (
                <div
                  key={s.semaine}
                  onPointerEnter={() => setChoisie(rang)}
                  onClick={() => setChoisie(rang)}
                  className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center"
                >
                  {v === 0 ? (
                    <div className="mb-0 h-0.5 w-full max-w-6 rounded-full bg-encre-douce/40" />
                  ) : (
                    <div
                      className={`w-full max-w-6 rounded-t ${courante ? 'bg-accent' : 'bg-accent/45'}`}
                      style={{ height: `${Math.max(2, (v / haut) * 100)}%` }}
                    />
                  )}
                </div>
              )
            })}
          </div>
          {objectif !== null && objectif > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-encre-douce"
              style={{ bottom: `${(objectif / haut) * 100}%` }}
            />
          )}
        </div>
      </div>
      {/* Numéros de semaine, sous chaque colonne. */}
      <div className="flex gap-2">
        <div className="w-6 shrink-0" />
        <div className="flex min-w-0 flex-1 justify-between gap-0.5">
          {semaines.map((s, rang) => (
            <span
              onPointerEnter={() => setChoisie(rang)}
              onClick={() => setChoisie(rang)}
              key={s.semaine}
              className={`min-w-0 flex-1 text-center text-micro tabular-nums ${rang === choisie ? 'font-semibold text-encre' : 'text-encre-douce'}`}
            >
              {numeroSemaine(s.semaine)}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * L'historique sur douze semaines (étape 3.2) : un petit graphique par indicateur, pour voir
 * la régularité, avec en titre le nombre de semaines passées où l'objectif a été atteint et la
 * moyenne par semaine. Sous les graphiques, le tableau des chiffres semaine par semaine.
 */
export default function HistoriqueEffort({ semaines, objectifs, aujourdhui }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-3 md:grid-cols-2">
        {INDICATEURS.map(({ cle, libelle }) => {
          const objectif = objectifs[cle]
          const { atteintes, total, moyenne } = regularite(semaines, cle, objectif)
          const resume =
            atteintes === null
              ? `${formaterDecimal(moyenne)} par semaine en moyenne`
              : `Objectif atteint ${atteintes} ${atteintes > 1 ? 'semaines' : 'semaine'} sur ${total} · ${formaterDecimal(moyenne)} en moyenne`
          return (
            <li
              key={cle}
              className="flex flex-col gap-2 rounded-2xl bg-surface p-4 ring-1 ring-bord"
            >
              <div>
                <h3 className="text-base font-semibold text-encre">{libelle}</h3>
                <p className="text-xs text-encre-douce">{resume}</p>
                <p className="sr-only">
                  Semaine par semaine, de la plus ancienne à la semaine en cours :{' '}
                  {semaines.map((s) => s[cle]).join(', ')}.
                </p>
              </div>
              <Colonnes semaines={semaines} cle={cle} objectif={objectif} aujourdhui={aujourdhui} />
            </li>
          )
        })}
      </ul>
      <details className="group rounded-2xl bg-surface ring-1 ring-bord">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-encre focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
          Voir les chiffres semaine par semaine
        </summary>
        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-bord text-encre-douce">
                <th scope="col" className="py-2 pr-2 font-medium">
                  Semaine
                </th>
                {INDICATEURS.map(({ cle, pluriel }) => (
                  <th key={cle} scope="col" className="px-1 py-2 text-right font-medium">
                    {pluriel.charAt(0).toUpperCase() + pluriel.slice(1)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {[...semaines].reverse().map((s, rang) => (
                <tr key={s.semaine}>
                  <th scope="row" className="py-2 pr-2 font-medium whitespace-nowrap text-encre">
                    {numeroSemaine(s.semaine)}
                    <span className="ml-1.5 font-normal text-encre-douce">
                      {rang === 0 ? 'en cours' : formaterDateCourte(s.semaine, aujourdhui)}
                    </span>
                  </th>
                  {INDICATEURS.map(({ cle }) => (
                    <td key={cle} className="px-1 py-2 text-right text-encre tabular-nums">
                      {s[cle]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
