import Bouton from './Bouton'
import { libelleSuivants } from './pagination'

type Props = {
  /** Lignes déjà montrées. */
  montrees: number
  /** Lignes de la liste, toutes déjà lues. */
  total: number
  /** Combien chaque toucher en ajoute. */
  taille: number
  /** Pour ce qui se dit au féminin (« Afficher les 10 suivantes »). */
  feminin?: boolean
  onPlus: () => void
}

/**
 * Bas d'une liste déjà lue en entier (règle 1 des maquettes : une liste se pagine) :
 * « 1 à 20 sur 48 » et « Afficher les 20 suivants ». Rien quand tout est montré. Pour une
 * liste lue page par page par la base, c'est `Pagination` (étape H.16).
 */
export default function SuiteLocale({ montrees, total, taille, feminin = false, onPlus }: Props) {
  const libelle = libelleSuivants(
    montrees,
    taille,
    { total, lues: total, resteALire: false },
    feminin,
  )
  if (libelle === null) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-encre-douce tabular-nums" aria-live="polite">
        1 à {Math.min(montrees, total)} sur {total}
      </p>
      <Bouton variante="secondaire" onClick={onPlus}>
        {libelle}
      </Bouton>
    </div>
  )
}
