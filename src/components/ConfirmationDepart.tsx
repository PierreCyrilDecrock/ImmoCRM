import { useEffect } from 'react'
import { useBlocker, type Location } from 'react-router-dom'
import Bouton from './Bouton'
import FenetreModale from './FenetreModale'

type Props = {
  /** Vrai tant qu'une modification n'est pas enregistrée : quitter la page demande confirmation. */
  actif: boolean
  /** Ce qui serait perdu, en une phrase : « Le réglage modifié sera perdu. » */
  explication: string
  /**
   * Les déplacements retenus ; par défaut, un changement de page. Appelé au moment du départ :
   * il peut lire ce qui vient de changer.
   */
  retient?: (actuelle: Location, suivante: Location) => boolean
}

const changeDePage = (actuelle: Location, suivante: Location) =>
  actuelle.pathname !== suivante.pathname

/**
 * Retient un départ de la page tant qu'une modification n'est pas enregistrée (étape G.5) :
 * un lien, la navigation ou le retour du navigateur ouvrent la question « Quitter sans
 * enregistrer ? » ; recharger ou fermer l'onglet ouvre celle du navigateur. Une page qui ne
 * change que ses paramètres (`?vue=`) n'est pas retenue.
 */
export default function ConfirmationDepart({ actif, explication, retient = changeDePage }: Props) {
  const blocage = useBlocker(
    ({ currentLocation, nextLocation }) => actif && retient(currentLocation, nextLocation),
  )

  useEffect(() => {
    if (!actif) return
    const retenir = (evenement: BeforeUnloadEvent) => evenement.preventDefault()
    window.addEventListener('beforeunload', retenir)
    return () => window.removeEventListener('beforeunload', retenir)
  }, [actif])

  // Tout est enregistré pendant que la question est posée : la page peut partir.
  useEffect(() => {
    if (blocage.state === 'blocked' && !actif) blocage.proceed()
  }, [blocage, actif])

  return (
    <FenetreModale
      ouverte={blocage.state === 'blocked'}
      titre="Quitter sans enregistrer ?"
      feuille
      onFermer={() => blocage.reset?.()}
      pied={
        <>
          <Bouton variante="secondaire" pleineLargeur onClick={() => blocage.reset?.()}>
            Rester sur la page
          </Bouton>
          <Bouton variante="danger" pleineLargeur onClick={() => blocage.proceed?.()}>
            Quitter sans enregistrer
          </Bouton>
        </>
      }
    >
      <p className="text-base text-encre">{explication}</p>
    </FenetreModale>
  )
}
