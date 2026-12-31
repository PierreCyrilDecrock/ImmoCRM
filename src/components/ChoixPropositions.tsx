import { useId } from 'react'
import {
  avecAutre,
  basculerChoix,
  type GroupePropositions,
  type Proposition,
} from '../lib/propositions'
import ChampTexteLong from './ChampTexteLong'
import Pastille from './Pastille'

type Props<V extends string> = {
  libelle: string
  /** À côté du libellé, entre parenthèses : « plusieurs choix possibles », « facultatif »… */
  mention?: string
  groupes: readonly GroupePropositions<V>[]
  valeur: Proposition<V>
  onChange: (valeur: Proposition<V>) => void
  /** Plusieurs choix à la fois ; sinon un seul, et le toucher de nouveau l'enlève. */
  multiple?: boolean
  /** Longueur maximale de la précision. */
  longueurMax: number
  /** Texte d'invite de la précision. */
  exemple?: string
  /** Une ligne au-dessus des choix (« Déjà coché d'après la visite… »). */
  aide?: string
  erreur?: string
  /** Place le curseur sur le premier choix à l'ouverture d'une fenêtre. */
  autoFocus?: boolean
}

/**
 * Une liste de propositions à toucher, suivie d'une précision libre facultative (étape J.4) :
 * motif de vente, points négatifs d'une visite, raison d'un refus, changement de prix.
 * « Autre » demande une précision sans la rendre obligatoire.
 */
export default function ChoixPropositions<V extends string>({
  libelle,
  mention,
  groupes,
  valeur,
  onChange,
  multiple = false,
  longueurMax,
  exemple,
  aide,
  erreur,
  autoFocus = false,
}: Props<V>) {
  const id = useId()
  const decrit = [aide !== undefined && `${id}-aide`, erreur !== undefined && `${id}-erreur`]
    .filter((texte) => texte !== false)
    .join(' ')

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div
        role="group"
        aria-labelledby={id}
        aria-describedby={decrit === '' ? undefined : decrit}
        aria-invalid={erreur !== undefined || undefined}
        tabIndex={-1}
        data-autofocus={autoFocus ? '' : undefined}
        className="flex flex-col gap-3 outline-none"
      >
        <p id={id} className="text-sm font-medium text-encre">
          {libelle}
          {mention !== undefined && (
            <span className="font-normal text-encre-douce"> ({mention})</span>
          )}
        </p>
        {aide !== undefined && (
          <p id={`${id}-aide`} className="-mt-2 text-sm text-encre-douce">
            {aide}
          </p>
        )}
        {groupes.map((groupe, rang) => {
          const pastilles = (
            <div className="flex flex-wrap gap-2">
              {groupe.options.map((option) => (
                <Pastille
                  key={option.valeur}
                  choisie={valeur.choix.includes(option.valeur)}
                  onClick={() =>
                    onChange({
                      ...valeur,
                      choix: basculerChoix(groupes, valeur.choix, option.valeur, multiple),
                    })
                  }
                >
                  {option.libelle}
                </Pastille>
              ))}
            </div>
          )
          if (groupe.titre === undefined) return <div key={rang}>{pastilles}</div>
          return (
            <div key={rang} role="group" aria-labelledby={`${id}-${rang}`}>
              <p id={`${id}-${rang}`} className="mb-1.5 text-sm text-encre-douce">
                {groupe.titre}
              </p>
              {pastilles}
            </div>
          )
        })}
        {erreur !== undefined && (
          <p
            id={`${id}-erreur`}
            role="alert"
            className="fondu-entree -mt-1 text-sm font-medium text-danger"
          >
            {erreur}
          </p>
        )}
      </div>
      <ChampTexteLong
        libelle={avecAutre(valeur) ? 'Précisez' : 'Précision (facultatif)'}
        rows={1}
        hauteurAuto
        maxLength={longueurMax}
        placeholder={exemple}
        value={valeur.precision}
        onChange={(evenement) => onChange({ ...valeur, precision: evenement.target.value })}
      />
    </div>
  )
}
