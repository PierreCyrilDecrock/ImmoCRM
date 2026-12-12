import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'
import { FILTRES_VIDES, memoriserFiltres } from '../contacts/filtres'
import { hygieneParfaite, type CleHygiene, type CompteurHygiene } from './hygiene'

type Props = {
  compteurs: readonly CompteurHygiene[]
  /** Titre de niveau 2 (tableau de bord) ou 3 (revue du vendredi, sous le titre de l'étape). */
  niveau?: 2 | 3
}

/** La liste qui ramène chaque compteur à zéro. */
const LISTES: Record<CleHygiene, string> = {
  sans_action: '/contacts',
  en_retard: '/taches?vue=en_retard',
  vendeurs: '/plus/tableau-de-bord/vendeurs-sans-compte-rendu',
}

/**
 * Le volet Hygiène (étape 3.4) : contacts sans prochaine action, tâches en retard, vendeurs
 * sans compte rendu récent. Chaque compteur doit tendre vers zéro et mène à sa liste ; à zéro,
 * il passe au vert. Sert au tableau de bord et à l'étape 4 de la revue du vendredi.
 */
export default function VoletHygiene({ compteurs, niveau = 2 }: Props) {
  const parfaite = hygieneParfaite(compteurs)
  const Titre = niveau === 2 ? 'h2' : 'h3'

  return (
    <section aria-labelledby="hygiene-titre" className="flex flex-col gap-4">
      <div>
        <Titre
          id="hygiene-titre"
          className={`font-semibold tracking-tight text-encre ${niveau === 2 ? 'text-xl' : 'text-base'}`}
        >
          Hygiène
        </Titre>
        <p className="text-sm text-encre-douce">
          {parfaite
            ? 'Tout est à jour : rien ne traîne.'
            : 'Trois compteurs qui doivent tendre vers zéro. Chacun mène à sa liste.'}
        </p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-3">
        {compteurs.map((compteur) => {
          const aZero = compteur.nombre === 0
          return (
            <li key={compteur.cle} className="flex">
              <Link
                to={LISTES[compteur.cle]}
                onClick={
                  compteur.cle === 'sans_action'
                    ? () => memoriserFiltres({ ...FILTRES_VIDES, sansAction: true })
                    : undefined
                }
                className="flex w-full flex-col gap-1.5 rounded-2xl bg-surface p-4 ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-encre-douce">{compteur.libelle}</span>
                  <Icone nom="chevron" className="size-5 shrink-0 text-encre-douce" />
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={`text-3xl font-semibold tracking-tight tabular-nums ${
                      aZero
                        ? 'text-succes'
                        : compteur.nombre === null
                          ? 'text-encre-douce'
                          : 'text-alerte'
                    }`}
                  >
                    {compteur.nombre ?? '—'}
                  </span>
                  {aZero && <Icone nom="succes" className="size-6 text-succes" />}
                </span>
                <span className="text-sm text-encre-douce">
                  {compteur.nombre === null
                    ? 'Le nombre n’a pas pu être lu.'
                    : aZero
                      ? 'À jour.'
                      : compteur.geste}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
