import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ENTREE_REGLAGES, FAMILLES_MENU, type EntreeNavigation } from '../lib/navigation'
import FenetreModale from './FenetreModale'
import Icone from './Icone'

type Props = {
  ouverte: boolean
  onFermer: () => void
  /** L'entrée de la page ouverte, allumée dans la feuille. */
  active: EntreeNavigation | null
  /** Bas de la feuille : la version. */
  pied?: ReactNode
}

/** Une entrée de la feuille : une ligne de 48 px, son dessin et son nom. */
function EntreeFeuille({
  entree,
  active,
  onChoisir,
}: {
  entree: EntreeNavigation
  active: boolean
  onChoisir: () => void
}) {
  return (
    <li>
      <Link
        to={entree.chemin}
        aria-current={active ? 'page' : undefined}
        // La page déjà ouverte ne change pas d'adresse : la feuille se ferme quand même.
        onClick={onChoisir}
        className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-base focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte ${
          active
            ? 'bg-accent-doux font-semibold text-accent-fort'
            : 'font-medium text-encre hover:bg-creux'
        }`}
      >
        <Icone nom={entree.icone} className="size-5 text-encre-douce" />
        <span className="min-w-0 flex-1 truncate">{entree.libelle}</span>
      </Link>
    </li>
  )
}

/**
 * La feuille « Menu » de la barre du bas (téléphone, tablette en hauteur ; étape H.2) : ce
 * n'est pas une page. Elle monte du bas avec toutes les entrées que la barre ne porte pas, par
 * famille — Projets et Ventes en tête, puis Prospection, Pilotage, Mon activité —, puis
 * Réglages. Elle se ferme d'un toucher à côté, par la croix ou par Échap, et d'elle-même
 * quand une entrée ouvre sa page.
 */
export default function FeuilleMenu({ ouverte, onFermer, active, pied }: Props) {
  return (
    <FenetreModale ouverte={ouverte} titre="Menu" onFermer={onFermer} feuille="toujours">
      <div className="flex flex-col gap-4">
        {FAMILLES_MENU.map((famille, rang) => {
          const idTitre = `famille-menu-${rang}`
          return (
            <section key={famille.nom ?? rang} aria-labelledby={idTitre}>
              <h3
                id={idTitre}
                className="px-3 pb-1 text-xs font-semibold tracking-wide text-encre-douce uppercase"
              >
                {famille.nom}
              </h3>
              <ul className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                {famille.entrees.map((entree) => (
                  <EntreeFeuille
                    key={entree.chemin}
                    entree={entree}
                    active={entree === active}
                    onChoisir={onFermer}
                  />
                ))}
              </ul>
            </section>
          )
        })}
        <ul className="border-t border-bord pt-3">
          <EntreeFeuille
            entree={ENTREE_REGLAGES}
            active={active === ENTREE_REGLAGES}
            onChoisir={onFermer}
          />
        </ul>
        {pied}
      </div>
    </FenetreModale>
  )
}
