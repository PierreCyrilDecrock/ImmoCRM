import { useState } from 'react'
import Bouton from '../../components/Bouton'
import FeuilleMenu from '../../components/FeuilleMenu'
import Icone from '../../components/Icone'
import { ENTREES_BARRE_DU_BAS, FAMILLES_NAVIGATION } from '../../lib/navigation'
import { adresseRedirigee } from '../../lib/redirections'

/** Quelques anciennes adresses et leur nouvelle place, calculées par `adresseRedirigee`. */
const EXEMPLES_ADRESSES = [
  ['/plus/tableau-de-bord', '?periode=6m'],
  ['/plus/mandats/M4/compte-rendu', ''],
  ['/plus/prospection', ''],
  ['/pipelines/transactions/V2', ''],
  ['/plus/apparence', ''],
] as const

/**
 * Vitrine de la navigation en cinq familles (étape H.2) : la colonne de l'ordinateur en
 * réduction (sans liens), la barre du bas, la feuille « Menu » à ouvrir, et la correspondance
 * des anciennes adresses.
 */
export default function ExemplesNavigation() {
  const [menu, setMenu] = useState(false)
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-2xl bg-inverse p-4 text-sur-inverse">
          <p className="font-titre font-extrabold">ImmoCRM</p>
          {FAMILLES_NAVIGATION.map((famille) => (
            <div key={famille.nom ?? 'quotidien'} className="flex flex-col gap-1">
              {famille.nom !== null && (
                <p className="text-mini font-bold tracking-wider text-sur-inverse-doux uppercase">
                  {famille.nom}
                </p>
              )}
              {famille.entrees.map((entree) => (
                <p
                  key={entree.chemin}
                  className="flex items-center gap-2.5 text-sm text-sur-inverse-doux"
                >
                  <Icone nom={entree.icone} className="size-4" />
                  {entree.libelle}
                </p>
              ))}
            </div>
          ))}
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
