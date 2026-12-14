import { useEffect, useRef } from 'react'
import Bouton from './Bouton'
import Message from './Message'

/** Élément invisible en bas de liste : dès qu'il approche de l'écran, la suite est demandée. */
function Sentinelle({ onVisible }: { onVisible: () => void }) {
  const repere = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = repere.current
    if (element === null || !('IntersectionObserver' in window)) return
    const observateur = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((entree) => entree.isIntersecting)) onVisible()
      },
      { root: element.closest('main'), rootMargin: '600px 0px' },
    )
    observateur.observe(element)
    return () => observateur.disconnect()
  }, [onVisible])
  return <div ref={repere} aria-hidden="true" />
}

type Props = {
  /** Il reste des lignes à lire après celles affichées. */
  resteALire: boolean
  suiteEnCours: boolean
  erreurSuite: string | null
  chargerSuite: () => void
  /** Le libellé du bouton (« Afficher les échanges plus anciens ») ; « Afficher la suite » sinon. */
  libelle?: string
  /**
   * `false` : la suite ne se charge qu'au bouton, pas à l'approche du bas de l'écran (règle 1
   * des maquettes : une liste se pagine ; historique de la fiche Contact, étape H.8).
   */
  automatique?: boolean
}

/**
 * Bas d'une liste lue page par page : la suite se charge seule à l'approche du bas de
 * l'écran ; un bouton reste disponible, et sert à réessayer après un échec.
 */
export default function SuiteListe({
  resteALire,
  suiteEnCours,
  erreurSuite,
  chargerSuite,
  libelle = 'Afficher la suite',
  automatique = true,
}: Props) {
  return (
    <>
      {erreurSuite !== null && (
        <Message genre="erreur">La suite n'a pas pu être lue. {erreurSuite}</Message>
      )}
      {resteALire && (
        <>
          {/* Après un échec, on attend un geste plutôt que de réessayer en boucle. */}
          {automatique && erreurSuite === null && <Sentinelle onVisible={chargerSuite} />}
          <div className="self-center">
            <Bouton variante="secondaire" disabled={suiteEnCours} onClick={chargerSuite}>
              {suiteEnCours ? 'Chargement…' : erreurSuite !== null ? 'Réessayer' : libelle}
            </Bouton>
          </div>
        </>
      )}
    </>
  )
}
