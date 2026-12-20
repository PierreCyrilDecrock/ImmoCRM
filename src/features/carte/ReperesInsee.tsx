import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import { formaterNombre } from '../../lib/nombres'
import { phraseHabitants } from './decoupages'
import type { HabitantsZone } from './habitants-zone'

/** Au plus ce nombre d'IRIS est listé ; les autres sont comptés. */
const IRIS_LISTES = 5

type Props = {
  habitants: HabitantsZone
  onVoirSurLaCarte: () => void
}

/**
 * Le bloc « Repères INSEE » de la fiche d'une zone dessinée (étape I.6) : les IRIS touchés avec
 * leur part dans la zone, leur code et leur part de propriétaires. Ce sont des repères en
 * consultation : la zone ne dépend pas de ces découpages. Les habitants sont une estimation
 * d'ImmoCRM (arrondie à 10 près), pas un chiffre de l'Insee.
 */
export default function ReperesInsee({ habitants, onVoirSurLaCarte }: Props) {
  return (
    <Carte titre="Repères INSEE">
      <div className="flex flex-col gap-4">
        {habitants.phase === 'chargement' && (
          <p className="text-base text-encre-douce">Chargement…</p>
        )}
        {habitants.phase === 'erreur' && (
          <p className="text-base text-encre-douce">
            Les découpages n’ont pas pu être chargés. Le reste de la fiche n’est pas touché.
          </p>
        )}
        {habitants.phase === 'pret' && habitants.parts.length === 0 && (
          <p className="text-base text-encre-douce">Aucun IRIS touché par cette zone.</p>
        )}
        {habitants.phase === 'pret' && habitants.parts.length > 0 && (
          <>
            <ul className="flex flex-col divide-y divide-bord">
              {habitants.parts.slice(0, IRIS_LISTES).map((p) => (
                <li key={p.code} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-encre">
                      {p.nom}
                      {p.commune !== null && p.commune !== p.nom ? ` (${p.commune})` : ''}
                    </span>
                    <span className="block text-sm text-encre-douce">
                      {p.code}
                      {p.partProprietaires === null
                        ? ' · part de propriétaires non connue'
                        : ` · ${formaterNombre(p.partProprietaires)} % propriétaires`}
                    </span>
                  </span>
                  <span className="text-base text-encre tabular-nums">
                    {formaterNombre(Math.max(1, Math.round(p.part * 100)))} % dans la zone
                  </span>
                </li>
              ))}
            </ul>
            {habitants.parts.length > IRIS_LISTES && (
              <p className="text-sm text-encre-douce">
                {`Et ${formaterNombre(habitants.parts.length - IRIS_LISTES)} autre${habitants.parts.length - IRIS_LISTES > 1 ? 's' : ''} IRIS, moins touchés.`}
              </p>
            )}
            <p className="text-base text-encre">
              {habitants.habitants === null
                ? 'Habitants : estimation impossible (un chiffre du recensement manque).'
                : `${phraseHabitants(habitants.habitants)}, estimés d’après la part de chaque IRIS dans la zone.`}
            </p>
          </>
        )}
        <p className="text-sm text-encre-douce">
          La zone ne dépend pas de ces découpages : si l’Insee les redessine, rien ne bouge. Source
          des chiffres : Insee, recensement de la population ; le calcul des habitants est celui
          d’ImmoCRM.
        </p>
        <div>
          <Bouton variante="secondaire" icone="lieu" onClick={onVoirSurLaCarte}>
            Voir la zone sur les IRIS
          </Bouton>
        </div>
      </div>
    </Carte>
  )
}
