import { useState } from 'react'
import ChoixSegmente from '../../components/ChoixSegmente'
import { accorder } from '../../lib/nombres'
import {
  dureeArrondie,
  pourcent,
  repartitionTemps,
  semaineCourante,
  type SemaineEffort,
} from './effort'

type Periode = 'semaine' | 'douze'

const PERIODES = [
  { valeur: 'semaine', libelle: 'Cette semaine' },
  { valeur: 'douze', libelle: '12 semaines' },
] as const satisfies readonly { valeur: Periode; libelle: string }[]

type Props = {
  semaines: readonly SemaineEffort[]
  /**
   * La période choisie ailleurs (tableau de bord, étape H.15) : toutes les semaines données
   * comptent et la commande Semaine / 12 semaines n'est pas montrée. « cette semaine ».
   */
  libellePeriode?: string
}

/**
 * La répartition du temps par type d'activité (étape 3.2), à partir des durées saisies dans le
 * journal : une barre horizontale par type, toutes de la même couleur, dans un ordre fixe, avec
 * la part du temps au bout et la durée dans le nom. Les activités sans durée ne comptent pas :
 * leur nombre est dit sous les barres, pour que la lecture reste honnête.
 */
export default function RepartitionTemps({ semaines, libellePeriode }: Props) {
  const [periode, setPeriode] = useState<Periode>('douze')
  const courante = semaineCourante(semaines)
  const retenues =
    libellePeriode === undefined && periode === 'semaine'
      ? courante === null
        ? []
        : [courante]
      : semaines
  const { parts, total, sansDuree } = repartitionTemps(retenues)

  return (
    <div className="flex flex-col gap-4">
      {libellePeriode === undefined && (
        <ChoixSegmente
          libelle="Période"
          options={PERIODES}
          valeur={periode}
          onChange={setPeriode}
        />
      )}
      {total === 0 ? (
        <p className="text-sm text-encre-douce">
          Aucune durée saisie sur cette période. La durée se note dans le formulaire d'une activité
          (champ « Durée »), à sa création ou en la modifiant depuis le journal.
        </p>
      ) : (
        <>
          <p className="text-sm text-encre-douce">
            <span className="font-semibold text-encre">{dureeArrondie(total)}</span> notées{' '}
            {libellePeriode !== undefined
              ? libellePeriode
              : periode === 'semaine'
                ? 'cette semaine'
                : 'sur les 12 dernières semaines'}
            .
          </p>
          <ul className="flex flex-col gap-3">
            {parts.map((part) => (
              <li key={part.cle} className="flex flex-col gap-1">
                <p className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 font-medium text-encre">
                    {part.libelle}
                    <span className="font-normal text-encre-douce">
                      {' '}
                      · {dureeArrondie(part.minutes)}
                    </span>
                  </span>
                </p>
                <div className="flex items-center gap-2">
                  <div className="h-3 min-w-0 flex-1">
                    {part.minutes > 0 && (
                      <div
                        className="barre-pousse h-full rounded-r bg-accent"
                        style={{ width: `${Math.max(1, part.part * 100)}%` }}
                      />
                    )}
                  </div>
                  <span className="w-20 shrink-0 text-right text-sm text-encre tabular-nums">
                    {pourcent(part.part)}
                  </span>
                </div>
                <p className="text-xs text-encre-douce">{part.detail}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {sansDuree > 0 && (
        <p className="text-xs text-encre-douce">
          {accorder(sansDuree, 'activité')} sans durée{' '}
          {sansDuree > 1 ? 'ne sont pas comptées' : 'n’est pas comptée'} (les notes ne comptent
          jamais).
        </p>
      )}
    </div>
  )
}
