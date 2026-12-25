import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

type Props = {
  /** Y a-t-il encore quelque chose à perdre au moment du retour ? */
  perdable: () => boolean
  /** Appelé à la place du retour : c'est à l'appelant de poser la question. */
  onRetour: () => void
}

/**
 * Retient le bouton « Retour » du navigateur ou du téléphone tant qu'une saisie serait perdue.
 * La page ne change pas ; `onRetour` prend le relais (« Fermer sans enregistrer ? »). Seul le
 * retour est retenu : une navigation lancée par l'application après un enregistrement passe.
 */
export default function GardeRetour({ perdable, onRetour }: Props) {
  const blocage = useBlocker(({ historyAction }) => historyAction === 'POP' && perdable())

  useEffect(() => {
    if (blocage.state !== 'blocked') return
    blocage.reset()
    onRetour()
  }, [blocage, onRetour])

  return null
}
