import Bouton from './Bouton'
import Icone from './Icone'
import Message from './Message'
import type { PaginationListe } from './pagination-liste'

type Props = {
  /** Le résultat de `usePaginationListe`. */
  pagination: Pick<
    PaginationListe<unknown>,
    | 'forme'
    | 'libelle'
    | 'aPrecedente'
    | 'aSuivante'
    | 'precedente'
    | 'suivante'
    | 'enCours'
    | 'erreur'
  >
  /** Ce qu'on parcourt, pour les lecteurs d'écran (« les contacts »). */
  quoi: string
}

/**
 * Bas d'une longue liste (règle 1 des maquettes : un seul défilement, les listes se
 * paginent ; étape H.1). Forme `suivants` : « Afficher les 10 suivants », qui ajoute les
 * lignes sous les précédentes. Forme `pages` : « 1 à 8 sur 248 » et « ‹ Précédents »,
 * « Suivants › ». Branchée sur `useListePaginee` par `usePaginationListe`, qui lit la suite à
 * la base quand il le faut.
 */
export default function Pagination({ pagination, quoi }: Props) {
  const { forme, libelle, aPrecedente, aSuivante, precedente, suivante, enCours, erreur } =
    pagination
  return (
    <>
      {erreur !== null && <Message genre="erreur">La suite n’a pas pu être lue. {erreur}</Message>}
      {forme === 'suivants' ? (
        libelle !== null && (
          <div className="self-center">
            <Bouton variante="secondaire" disabled={enCours} onClick={suivante}>
              {enCours ? 'Chargement…' : erreur !== null ? 'Réessayer' : libelle}
            </Bouton>
          </div>
        )
      ) : (
        <nav aria-label={`Pages de ${quoi}`} className="flex flex-wrap items-center gap-2">
          <p
            aria-live="polite"
            className="mr-auto text-sm text-encre-douce tabular-nums max-sm:w-full"
          >
            {libelle}
          </p>
          <Bouton variante="secondaire" disabled={!aPrecedente} onClick={precedente}>
            <Icone nom="retour" className="size-4" />
            Précédents
          </Bouton>
          <Bouton variante="secondaire" disabled={!aSuivante || enCours} onClick={suivante}>
            Suivants
            <Icone nom="chevron" className="size-4" />
          </Bouton>
        </nav>
      )}
    </>
  )
}
