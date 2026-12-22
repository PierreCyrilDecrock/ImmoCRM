import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Etiquette from '../../components/Etiquette'
import {
  ecrireIndicateur,
  INDICATEURS,
  tuilesDe,
  valeurDe,
  type DescriptionCouche,
  type ElementDonnees,
} from './donnees-carte'

type Props = {
  couche: DescriptionCouche
  element: ElementDonnees | null
  /** Les zones dessinées qui touchent l'élément. */
  zones: readonly { id: string; nom: string }[]
  /** `false` : le contour de l'élément ne se transforme pas en zone. */
  peutCreerZone: boolean
  onCreerZone: () => void
}

/**
 * Le détail de l'élément cliqué (onglet « Données et statistiques ») : son nom, ses chiffres, les
 * zones qu'il touche et le geste « Créer une zone depuis ce contour ». Les chiffres sont ceux
 * des fichiers de la couche ; ceux qui manquent sont écrits « non connu », jamais inventés.
 */
export default function DetailElement({
  couche,
  element,
  zones,
  peutCreerZone,
  onCreerZone,
}: Props) {
  if (element === null) {
    return (
      <div className="flex flex-col items-center gap-1 px-2 py-10 text-center">
        <p className="font-semibold text-encre">Aucun élément choisi</p>
        <p className="text-sm text-encre-douce">
          Cliquez sur la carte pour afficher ici les statistiques de l’élément.
        </p>
      </div>
    )
  }
  const proprietaires = valeurDe(element, 'proprietaires')
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-2">
        <Etiquette>
          {couche.parcelles === true
            ? 'Parcelle'
            : couche.libelle === 'Communes'
              ? 'Commune'
              : 'IRIS'}
        </Etiquette>
        <h2 className="font-titre text-xl leading-tight font-extrabold break-words text-encre">
          {element.nom}
        </h2>
        <p className="text-sm text-encre-douce">{element.sousTitre}</p>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        {tuilesDe(element).map((id) => {
          const indicateur = INDICATEURS[id]
          const valeur = valeurDe(element, id)
          return (
            <div key={id} className="rounded-xl bg-creux px-3 py-2">
              <dd className="font-titre text-lg font-extrabold text-encre tabular-nums">
                {valeur === null ? '–' : valeur.toLocaleString('fr-FR')}
              </dd>
              <dt className="text-xs text-encre-douce">
                {indicateur.court}
                {indicateur.unite.trim() !== '' && valeur !== null
                  ? ` (${indicateur.unite.trim()})`
                  : ''}
              </dt>
            </div>
          )
        })}
        <div className="rounded-xl bg-creux px-3 py-2">
          <dd className="font-titre text-lg font-extrabold text-encre tabular-nums">
            {element.surfaceKm2 === null
              ? '–'
              : `${element.surfaceKm2.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km²`}
          </dd>
          <dt className="text-xs text-encre-douce">Surface</dt>
        </div>
      </dl>

      {'proprietaires' in element.valeurs && (
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-encre-douce">{INDICATEURS.proprietaires.court}</span>
            <span className="font-semibold text-encre tabular-nums">
              {ecrireIndicateur(proprietaires, INDICATEURS.proprietaires)}
            </span>
          </div>
          <div
            role="img"
            aria-label={
              proprietaires === null
                ? 'Part de propriétaires non connue'
                : `${proprietaires} % de propriétaires occupants`
            }
            className="h-2 overflow-hidden rounded-full bg-creux"
          >
            <div
              className="h-full bg-accent"
              style={{ width: `${Math.max(0, Math.min(100, proprietaires ?? 0))}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1 border-t border-bord pt-3 text-sm">
        <p className="text-encre-douce">Mes zones concernées</p>
        {zones.length === 0 ? (
          <p className="text-encre">Aucune</p>
        ) : (
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {zones.map((zone) => (
              <li key={zone.id}>
                <Link
                  to={`/zones/${zone.id}`}
                  className="relative font-medium text-accent-texte before:absolute before:-inset-y-3 before:inset-x-0 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
                >
                  {zone.nom}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Bouton pleineLargeur icone="ajouter" onClick={onCreerZone} disabled={!peutCreerZone}>
          Créer une zone depuis ce contour
        </Bouton>
        <p className="text-xs text-encre-douce">
          Le tracé s’ouvre sur l’onglet Prospection : vous le retouchez, le nommez et l’enregistrez.
        </p>
      </div>
      <p className="text-xs text-encre-douce">
        {couche.parcelles === true
          ? 'Contours et contenances du Plan cadastral ; aucun propriétaire n’y figure.'
          : 'Les chiffres de population sont des estimations de l’Insee ; les prix sont des médianes calculées sur les ventes passées.'}
      </p>
    </div>
  )
}
