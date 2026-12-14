import type { ReactNode } from 'react'
import type { CritereSortie } from '../lib/etapes'
import {
  annonceFrise,
  bilanCriteres,
  etapeEnCoursEtSuivante,
  type EtapeFrise,
} from './frise-etapes'
import Icone from './Icone'

type Props = {
  /**
   * Les étapes dans l'ordre, avec leur état (`etatsEtapes`, `src/lib/etapes.ts`) et, pour
   * l'étape en cours, un repère court (« 12 j », « signé le 8 déc. »).
   */
  etapes: readonly (EtapeFrise & { repere?: string })[]
  /** Ce qu'il faut pour passer à l'étape suivante (« Pour passer à Suivi : »). */
  passage?: { titre: string; criteres: readonly CritereSortie[] }
  /** Le geste qui fait passer (« Passer à Suivi »), à droite des critères. */
  action?: ReactNode
}

const CLASSES_ETAPE = {
  passee: 'bg-succes-doux text-succes',
  en_cours: 'bg-encre font-semibold text-fond',
  a_venir: 'bg-creux text-encre-douce',
} as const

const ANNONCE_ETAT = {
  passee: 'étape passée',
  en_cours: 'étape en cours',
  a_venir: 'à venir',
} as const

/**
 * Les étapes d'un projet ou d'une vente en frise, avec les critères de passage à la suivante
 * (maquettes p02 et p05, étape H.1). Les étapes passées sont en vert (acquis), l'étape en
 * cours en encre, les suivantes en gris ; chaque critère est coché (vert) ou vide. Au
 * téléphone, la frise se résume en une ligne (« Étape 3 sur 5 · Estimation · 12 j ») au-dessus
 * de segments fins, pour qu'aucun nom ne soit coupé. Sans logique métier : la page donne les
 * étapes, les critères et le geste (`useChangementEtape`). Remplacera `BarreEtapes` écran par
 * écran (étapes H.12 et H.13).
 */
export default function FriseEtapes({ etapes, passage, action }: Props) {
  const { enCours } = etapeEnCoursEtSuivante(etapes)
  const rang = enCours === null ? -1 : etapes.indexOf(enCours)
  const repere = etapes.find((e) => e.etat === 'en_cours')?.repere
  const bilan = passage === undefined ? null : bilanCriteres(passage.criteres)
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord">
      {/* Téléphone : une ligne de résumé et des segments fins. */}
      <div className="flex flex-col gap-2 md:hidden">
        <p className="text-base text-encre">
          {enCours !== null && (
            <>
              <span className="text-encre-douce">{`Étape ${rang + 1} sur ${etapes.length} · `}</span>
              <span className="font-semibold">{enCours.libelle}</span>
              {repere !== undefined && (
                <span className="whitespace-nowrap text-encre-douce">{` · ${repere}`}</span>
              )}
            </>
          )}
        </p>
        <span
          aria-hidden="true"
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${etapes.length}, 1fr)` }}
        >
          {etapes.map((etape) => (
            <span
              key={etape.valeur}
              className={`h-1.5 rounded-full ${
                etape.etat === 'passee'
                  ? 'bg-succes'
                  : etape.etat === 'en_cours'
                    ? 'bg-encre'
                    : 'bg-bord'
              }`}
            />
          ))}
        </span>
      </div>

      {/* Tablette et ordinateur : la frise entière. */}
      <ol
        aria-label={`Étapes${annonceFrise(etapes) === null ? '' : `, ${annonceFrise(etapes)}`}`}
        className="grid gap-1.5 max-md:hidden"
        style={{ gridTemplateColumns: `repeat(${etapes.length}, minmax(min-content, 1fr))` }}
      >
        {etapes.map((etape) => (
          <li
            key={etape.valeur}
            aria-current={etape.etat === 'en_cours' ? 'step' : undefined}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-center text-sm leading-tight break-words ${CLASSES_ETAPE[etape.etat]}`}
          >
            {etape.etat === 'passee' && <Icone nom="succes" className="size-4" />}
            <span>
              {etape.libelle}
              {etape.etat === 'en_cours' && etape.repere !== undefined && (
                <span className="whitespace-nowrap">{` · ${etape.repere}`}</span>
              )}
              <span className="sr-only">, {ANNONCE_ETAT[etape.etat]}</span>
            </span>
          </li>
        ))}
      </ol>

      {passage !== undefined && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="font-semibold text-encre">{passage.titre}</p>
          <ul aria-label={bilan ?? undefined} className="flex flex-wrap gap-x-4 gap-y-1">
            {passage.criteres.map((critere) => (
              <li
                key={critere.libelle}
                className={`flex items-center gap-1.5 text-sm ${critere.acquis ? 'text-succes' : 'text-encre-douce'}`}
              >
                <span aria-hidden="true">{critere.acquis ? '✓' : '○'}</span>
                {critere.libelle}
                <span className="sr-only">{critere.acquis ? ', fait' : ', à faire'}</span>
              </li>
            ))}
          </ul>
          {action !== undefined && <div className="ml-auto">{action}</div>}
        </div>
      )}
    </div>
  )
}
