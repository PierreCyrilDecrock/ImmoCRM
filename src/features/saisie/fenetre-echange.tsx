import { useState, type ReactNode } from 'react'
import FenetreEchange, { type OuvertureEchange } from './FenetreEchange'

/**
 * Ouvre la fenêtre « Consigner un échange » depuis un écran (une fiche, la liste des tâches) :
 * `ouvrir` la montre avec ce que l'écran sait déjà (la fiche, la tâche cochée, le type
 * touché) ; l'écran place `fenetre` une fois. Après l'enregistrement, `onEnregistre` fait
 * relire l'écran.
 */
export function useFenetreEchange(onEnregistre: () => void): {
  ouvrir: (ouverture: OuvertureEchange) => void
  fenetre: ReactNode
} {
  const [ouverte, setOuverte] = useState<{ cle: number; ouverture: OuvertureEchange } | null>(null)
  return {
    ouvrir: (ouverture) => setOuverte((actuelle) => ({ cle: (actuelle?.cle ?? 0) + 1, ouverture })),
    fenetre: ouverte !== null && (
      <FenetreEchange
        key={ouverte.cle}
        {...ouverte.ouverture}
        onFermer={() => setOuverte(null)}
        onEnregistre={onEnregistre}
      />
    ),
  }
}
