import type { ReactNode } from 'react'

/**
 * L'écran Aujourd'hui en deux colonnes sur ordinateur (étape G.4, proposition 6 de la revue
 * n° 3). Sous 1200 px de large, une seule colonne : les cases se suivent dans l'ordre du
 * téléphone, qui est aussi l'ordre du code. À partir de 1200 px, chaque case (`CaseJournee`) va
 * dans sa colonne (`cote`) et s'y empile sous la précédente, sans laisser de trou sous la plus
 * courte des deux colonnes : la grille a des rangées de 4 px, chaque case en couvre autant
 * que sa hauteur l'exige (mesurée), et le placement « dense » remonte chaque case au plus
 * haut de sa colonne. `rang` réordonne l'affichage d'une colonne sur ordinateur (les alertes
 * avant les autres tâches) sans toucher à l'ordre du code : le clavier et les lecteurs
 * d'écran suivent toujours l'ordre du téléphone.
 */
export default function ColonnesJournee({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 min-[1200px]:grid min-[1200px]:grid-flow-row-dense min-[1200px]:auto-rows-[4px] min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] min-[1200px]:gap-x-6 min-[1200px]:gap-y-0">
      {children}
    </div>
  )
}
