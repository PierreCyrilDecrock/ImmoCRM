import { useState } from 'react'
import Bouton from '../../components/Bouton'
import FeuilleMenu from '../../components/FeuilleMenu'
import Icone from '../../components/Icone'
import { ENTREES_BARRE_DU_BAS, FAMILLES_NAVIGATION } from '../../lib/navigation'
import { adresseRedirigee } from '../../lib/redirections'
import { changerTailleColonne, useMemoireColonne } from '../../components/memoire-colonne'
import type { TailleColonne } from '../../lib/navigation-colonne'

/** Quelques anciennes adresses et leur nouvelle place, calculées par `adresseRedirigee`. */
const EXEMPLES_ADRESSES = [
  ['/plus/tableau-de-bord', '?periode=6m'],
  ['/plus/mandats/M4/compte-rendu', ''],
  ['/plus/prospection', ''],
  ['/pipelines/transactions/V2', ''],
  ['/plus/apparence', ''],
] as const

const NOMS_TAILLES: Readonly<Record<TailleColonne, string>> = {
  ouvert: 'ouverte',
  reduit: 'réduite',
  minimum: 'minimale',
}

function libelleTaille(taille: TailleColonne): string {
  return `actuellement ${NOMS_TAILLES[taille]}`
}

/**
 * Vitrine de la navigation (étapes H.2 et H.2 correctif 2) : les trois états de la colonne de
 * l'ordinateur (le bouton agit sur la vraie colonne), la barre du bas, la feuille « Menu » à
 * ouvrir, et la correspondance des anciennes adresses.
 */
export default function ExemplesNavigation() {
  const [menu, setMenu] = useState(false)
  const { taille } = useMemoireColonne()
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-2xl bg-inverse p-4 text-sur-inverse">
          <p className="font-titre font-extrabold">ImmoCRM</p>
          <p className="text-sm text-sur-inverse-doux">
            Dès 1024 px, la colonne de gauche a trois états qu’un seul bouton fait défiler :{' '}
            <strong className="text-sur-inverse">ouverte</strong> (256 px : Aujourd’hui et Tâches
            côte à côte, « Mes favoris », la grille des quatre familles et la liste de la sélection,
            les fiches récentes), <strong className="text-sur-inverse">réduite</strong> (152 px :
            les noms courts, un volet en face de chaque famille) et{' '}
            <strong className="text-sur-inverse">minimale</strong> (68 px : des dessins).
          </p>
          <ul className="grid grid-cols-2 gap-2" aria-label="Les quatre familles">
            {FAMILLES_NAVIGATION.filter((famille) => famille.nom !== null).map((famille) => (
              <li
                key={famille.nom}
                className="flex items-center gap-2.5 rounded-xl bg-sur-inverse/10 px-3 py-2 text-sm text-sur-inverse"
              >
                {famille.icone !== undefined && <Icone nom={famille.icone} className="size-4" />}
                {famille.court ?? famille.nom}
              </li>
            ))}
          </ul>
          <div>
            <Bouton variante="secondaire" onClick={changerTailleColonne}>
              Changer la taille de la colonne ({libelleTaille(taille)})
            </Bouton>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-encre-douce">
            Sous 1024 px, la barre du bas : quatre pages et « Menu », qui ouvre une feuille avec
            toutes les autres entrées.
          </p>
          <ul className="flex rounded-2xl bg-surface ring-1 ring-bord">
            {[
              ...ENTREES_BARRE_DU_BAS,
              { chemin: 'menu', libelle: 'Menu', icone: 'menu' as const },
            ].map((entree) => (
              <li
                key={entree.chemin}
                className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-mini text-encre-douce"
              >
                <Icone nom={entree.icone} className="size-5" />
                {entree.libelle}
              </li>
            ))}
          </ul>
          <div>
            <Bouton variante="secondaire" onClick={() => setMenu(true)}>
              Ouvrir la feuille « Menu »
            </Bouton>
          </div>
          <dl className="flex flex-col gap-1 text-sm">
            {EXEMPLES_ADRESSES.map(([chemin, recherche]) => (
              <div key={chemin} className="flex flex-wrap gap-x-2">
                <dt className="font-mono text-encre-douce">
                  #{chemin}
                  {recherche}
                </dt>
                <dd className="font-mono text-encre">→ #{adresseRedirigee(chemin, recherche)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <FeuilleMenu ouverte={menu} onFermer={() => setMenu(false)} active={null} />
    </div>
  )
}
