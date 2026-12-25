import { useState, type ReactNode } from 'react'
import Bouton from './Bouton'
import FenetreModale from './FenetreModale'

type Props = {
  ouverte: boolean
  /** La question posée : « Archiver cette zone ? ». */
  titre: string
  /** Le nom du geste, repris sur le bouton : « Archiver la zone ». */
  action: string
  onFermer: () => void
  onConfirmer: () => Promise<void>
  /** Ce que le geste change, et comment revenir en arrière. */
  children: ReactNode
}

/** Demande confirmation avant de retirer quelque chose des listes. */
export default function FenetreConfirmation({
  ouverte,
  titre,
  action,
  onFermer,
  onConfirmer,
  children,
}: Props) {
  const [envoi, setEnvoi] = useState(false)

  async function confirmer() {
    setEnvoi(true)
    await onConfirmer()
    setEnvoi(false)
  }

  return (
    <FenetreModale
      ouverte={ouverte}
      titre={titre}
      onFermer={onFermer}
      feuille
      pied={
        <>
          <Bouton variante="danger" pleineLargeur disabled={envoi} onClick={() => void confirmer()}>
            {action}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <p className="text-base text-encre">{children}</p>
    </FenetreModale>
  )
}
