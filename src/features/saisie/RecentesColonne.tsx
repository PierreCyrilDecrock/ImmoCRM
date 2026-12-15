import { Link, useLocation } from 'react-router-dom'
import Icone from '../../components/Icone'
import ZoneRepliable from '../../components/ZoneRepliable'
import { GROUPE_RECENTES } from '../../lib/navigation-repli'
import {
  adresseFiche,
  iconeFiche,
  initialesDe,
  libelleGenreFiche,
  useFichesRecentes,
  type FicheRecente,
} from './recents'

/** Nombre de fiches montrées dans la colonne. */
export const RECENTES_DANS_LA_COLONNE = 3

/** La pastille ronde d'une fiche : les initiales d'un contact, le dessin d'un bien ou d'un projet. */
function Vignette({ fiche }: { fiche: FicheRecente }) {
  const initiales = fiche.genre === 'contact' ? initialesDe(fiche.titre) : ''
  return (
    <span
      aria-hidden="true"
      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-mini font-semibold ${
        initiales === ''
          ? 'text-sur-inverse-doux ring-1 ring-sur-inverse-doux/40'
          : 'bg-inverse-creux text-sur-inverse'
      }`}
    >
      {initiales === '' ? <Icone nom={iconeFiche(fiche.genre)} className="size-4" /> : initiales}
    </span>
  )
}

/**
 * « Consultés récemment », dans la colonne de navigation sur ordinateur (fond sombre, sous les
 * cinq familles) : les trois dernières fiches ouvertes, la plus récente en haut, dans une zone
 * repliable comme les familles. Rien tant qu'aucune fiche n'a été vue.
 */
export default function RecentesColonne() {
  const { pathname } = useLocation()
  const fiches = useFichesRecentes().slice(0, RECENTES_DANS_LA_COLONNE)
  if (fiches.length === 0) return null

  return (
    <ZoneRepliable nom={GROUPE_RECENTES} className="border-t border-inverse-creux pt-3">
      <ul className="flex flex-col gap-0.5">
        {fiches.map((fiche) => {
          const adresse = adresseFiche(fiche)
          const ouverte = pathname === adresse
          return (
            <li key={`${fiche.genre}-${fiche.id}`}>
              <Link
                to={adresse}
                title={fiche.titre}
                aria-current={ouverte ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm pointer-fine:min-h-9 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sur-inverse ${
                  ouverte
                    ? 'bg-inverse-creux font-semibold text-sur-inverse'
                    : 'font-medium text-sur-inverse-doux hover:bg-inverse-creux hover:text-sur-inverse'
                }`}
              >
                <Vignette fiche={fiche} />
                <span className="min-w-0 flex-1 truncate">
                  {fiche.titre}
                  <span className="sr-only"> ({libelleGenreFiche(fiche.genre).toLowerCase()})</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </ZoneRepliable>
  )
}
