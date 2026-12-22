import { useState } from 'react'
import Onglets from '../../components/Onglets'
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
                      className={`colonne-pousse w-full max-w-6 rounded-t ${courante ? 'bg-accent' : 'bg-accent/45'}`}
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
 * Un seul graphique, l'indicateur choisi au-dessus (étape H.15, maquette t01 : « Appels, 12
 * dernières semaines »), pour le tableau de bord, avec la régularité en une ligne et le
 * chiffre de chaque semaine pour les lecteurs d'écran.
 */
export default function GraphiqueEffort({ semaines, objectifs, aujourdhui }: Props) {
  const [cle, setCle] = useState<CleIndicateur>('appels')
  const objectif = objectifs[cle]
  const { atteintes, total, moyenne } = regularite(semaines, cle, objectif)
  const indicateur = INDICATEURS.find((i) => i.cle === cle)
  return (
    <div className="flex flex-col gap-3">
      <Onglets
        libelle="Indicateur du graphique"
        options={INDICATEURS.map((i) => ({
          valeur: i.cle,
          libelle: i.pluriel.charAt(0).toLocaleUpperCase('fr') + i.pluriel.slice(1),
        }))}
        valeur={cle}
        onChange={setCle}
      />
      <p className="text-xs text-encre-douce">
        {atteintes === null
          ? `${formaterDecimal(moyenne)} par semaine en moyenne`
          : `Objectif atteint ${atteintes} ${atteintes > 1 ? 'semaines' : 'semaine'} sur ${total} · ${formaterDecimal(moyenne)} en moyenne`}
      </p>
      <p className="sr-only">
        {indicateur?.libelle}, semaine par semaine, de la plus ancienne à la semaine en cours :{' '}
        {semaines.map((s) => s[cle]).join(', ')}.
      </p>
      <Colonnes
        key={cle}
        semaines={semaines}
        cle={cle}
        objectif={objectif}
        aujourdhui={aujourdhui}
      />
    </div>
  )
}
