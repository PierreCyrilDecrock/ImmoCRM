import { useEffect } from 'react'
import { useBlocker, type Blocker, type BlockerFunction } from 'react-router-dom'

/** Un départ retenu : à poursuivre (`proceed`) ou à abandonner (`reset`). */
export type DepartRetenu = Extract<Blocker, { state: 'blocked' }>

type Props = {
  /** Faut-il retenir ce changement d'adresse ? Demandé au moment où il se produit. */
  retenir: (action: Parameters<BlockerFunction>[0]['historyAction']) => boolean
  /** Le départ retenu, ou `null` quand rien ne l'est. */
  onRetenu: (depart: DepartRetenu | null) => void
}

/**
 * Retient le retour du navigateur pour le compte d'une fenêtre. Un composant à part, monté
 * seulement quand il y a de la saisie : le routeur n'accepte qu'un gardien à la fois.
 */
export default function GardeRetour({ retenir, onRetenu }: Props) {
  const blocage = useBlocker(({ historyAction }) => retenir(historyAction))

  useEffect(() => {
    onRetenu(blocage.state === 'blocked' ? blocage : null)
  }, [blocage, onRetenu])

  return null
}
