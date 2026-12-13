import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'
import { etatAvecTitre } from '../../lib/navigation'
import {
  comptesStatuts,
  libelleTypeZone,
  phraseDerniereAction,
  resumeCompteurs,
  type NoeudZone,
} from './zones'

type Props = {
  noeud: NoeudZone
  aujourdhui: string
  /** Zones dépliées ; absent : pas de dépliage (sous-zones d'une fiche). */
  ouvertes?: ReadonlySet<string>
  onBasculer?: (id: string) => void
}

/**
 * Une zone dans l'arbre : son nom et son type, ses compteurs (biens, contacts, mandats,
 * ventes), ses biens par statut et sa dernière action. Toute la ligne ouvre la fiche de la
 * zone ; à gauche, le chevron déplie ses sous-zones.
 */
export default function LigneZone({ noeud, aujourdhui, ouvertes, onBasculer }: Props) {
  const { zone, synthese, enfants } = noeud
  const depliable = ouvertes !== undefined && onBasculer !== undefined && enfants.length > 0
  const ouverte = depliable && ouvertes.has(zone.id)
  const statuts = comptesStatuts(synthese.parStatut)
  const action = phraseDerniereAction(synthese, aujourdhui)
  const idSous = `sous-zones-${zone.id}`

  return (
    <li>
      <div className="flex items-start">
        {depliable ? (
          <button
            type="button"
            aria-expanded={ouverte}
            aria-controls={idSous}
            aria-label={`${ouverte ? 'Replier' : 'Déplier'} ${zone.nom}`}
            onClick={() => onBasculer(zone.id)}
            className="mt-1.5 flex size-11 shrink-0 items-center justify-center rounded-full text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Icone
              nom="chevron"
              className={`size-5 transition-transform motion-reduce:transition-none ${ouverte ? 'rotate-90' : ''}`}
            />
          </button>
        ) : (
          ouvertes !== undefined && <span className="w-11 shrink-0" aria-hidden="true" />
        )}
        <Link
          to={`/plus/prospection/zones/${zone.id}`}
          state={etatAvecTitre(null, zone.nom)}
          className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl px-3 py-3 hover:bg-creux focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        >
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="min-w-0 truncate text-base font-medium text-encre">{zone.nom}</span>
            <span className="shrink-0 text-xs text-encre-douce">
              {libelleTypeZone(zone.type)}
              {enfants.length > 0 && ` · ${enfants.length}`}
            </span>
          </span>
          <span className="text-sm text-encre-douce tabular-nums">{resumeCompteurs(synthese)}</span>
          {statuts.length > 0 && (
            <span className="text-sm text-encre-douce">
              <span className="sr-only">Biens par statut : </span>
              {statuts.map((s) => s.texte).join(' · ')}
            </span>
          )}
          <span className="text-sm text-encre-douce">
            {action === null ? 'Aucune action notée' : `Dernière action : ${action}`}
          </span>
        </Link>
      </div>
      {ouverte && (
        <ul id={idSous} className="ml-5 border-l border-bord pl-1">
          {enfants.map((enfant) => (
            <LigneZone
              key={enfant.zone.id}
              noeud={enfant}
              aujourdhui={aujourdhui}
              ouvertes={ouvertes}
              onBasculer={onBasculer}
            />
          ))}
        </ul>
      )}
    </li>
  )
}
