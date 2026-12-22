import Chiffre from '../../components/Chiffre'
import {
  INDICATEURS,
  objectifAtteint,
  partObjectif,
  phraseReste,
  type ObjectifsEffort,
  type SemaineEffort,
} from './effort'

type Props = {
  semaine: SemaineEffort
  objectifs: ObjectifsEffort
}

/**
 * Le compteur d'effort de la semaine en cours (étape 3.2) : quatre tuiles (appels de
 * prospection, portes frappées, nouveaux contacts, estimations), chacune avec son nombre, son
 * objectif hebdomadaire et une jauge. La jauge est bleue, verte une fois l'objectif atteint ;
 * sans objectif, pas de jauge, seulement le nombre. Deux tuiles par ligne sur téléphone,
 * quatre au-delà.
 */
export default function CompteurEffort({ semaine, objectifs }: Props) {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {INDICATEURS.map(({ cle, libelle }) => {
        const valeur = semaine[cle]
        const objectif = objectifs[cle]
        const part = partObjectif(valeur, objectif)
        const atteint = objectifAtteint(valeur, objectif)
        const reste = phraseReste(valeur, objectif)
        return (
          <li key={cle} className="flex flex-col gap-2 rounded-2xl bg-surface p-4 ring-1 ring-bord">
            <p className="text-sm font-medium text-encre-douce">{libelle}</p>
            <p className="flex items-baseline gap-1.5 text-encre">
              <span className="text-3xl font-semibold tracking-tight">
                <Chiffre texte={String(valeur)} nom={libelle} />
              </span>
              {objectif !== null && (
                <span className="text-sm text-encre-douce">sur {objectif}</span>
              )}
            </p>
            {part !== null && (
              <div
                role="meter"
                aria-label={`${libelle} cette semaine`}
                aria-valuemin={0}
                aria-valuemax={objectif ?? 0}
                aria-valuenow={Math.min(valeur, objectif ?? valeur)}
                aria-valuetext={`${valeur} sur ${objectif ?? ''}`}
                className="h-2 overflow-hidden rounded-full bg-creux ring-1 ring-bord ring-inset"
              >
                <div
                  className={`barre-pousse h-full rounded-full ${atteint ? 'bg-succes' : 'bg-accent'}`}
                  style={{ width: `${Math.round(part * 100)}%` }}
                />
              </div>
            )}
            <p className={`text-xs ${atteint ? 'font-medium text-succes' : 'text-encre-douce'}`}>
              {reste ?? 'Pas d’objectif fixé'}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
