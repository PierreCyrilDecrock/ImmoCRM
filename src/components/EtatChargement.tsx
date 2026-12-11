type Props = {
  libelle?: string
  /**
   * Une fiche qui lit ses données (étape G.7, proposition 16 de la revue n° 3) : au lieu du rond
   * qui tourne, ses blocs prennent tout de suite leur place en silhouettes grises, à la taille
   * du contenu attendu. `tuiles` : la fiche a une ligne de tuiles (mandat, vente).
   */
  silhouettes?: 'fiche' | 'fiche-tuiles'
}

/** Une barre grise, à la hauteur d'une ligne de texte. */
function Barre({ largeur, haute = false }: { largeur: string; haute?: boolean }) {
  return <span className={`block rounded-md bg-bord ${haute ? 'h-5' : 'h-3.5'} ${largeur}`} />
}

/** Silhouettes d'une fiche : la ligne sous le titre, les tuiles, une carte de trois lignes. */
function SilhouettesFiche({ tuiles }: { tuiles: boolean }) {
  return (
    // L'animation douce s'arrête si l'appareil demande moins de mouvement.
    <div aria-hidden="true" className="flex flex-col gap-5 motion-safe:animate-pulse">
      <div className="flex flex-col gap-2">
        <Barre largeur="w-3/5 max-w-80" />
        <Barre largeur="w-2/5 max-w-56" />
      </div>
      {tuiles && (
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((rang) => (
            <span
              key={rang}
              className="flex h-20 flex-col justify-center gap-2 rounded-2xl bg-surface p-3 ring-1 ring-bord"
            >
              <Barre largeur="w-3/4" />
              <Barre largeur="w-1/2" haute />
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-4 rounded-2xl bg-surface p-4 ring-1 ring-bord">
        <Barre largeur="w-1/3" haute />
        <Barre largeur="w-full" />
        <Barre largeur="w-11/12" />
        <Barre largeur="w-2/3" />
      </div>
      <div className="flex flex-col gap-4 rounded-2xl bg-surface p-4 ring-1 ring-bord">
        <Barre largeur="w-1/4" haute />
        <Barre largeur="w-5/6" />
        <Barre largeur="w-1/2" />
      </div>
    </div>
  )
}

/**
 * À afficher pendant qu'une page ou une liste attend ses données. Le texte lu reste
 * « Chargement… », avec ou sans silhouettes.
 */
export default function EtatChargement({ libelle = 'Chargement…', silhouettes }: Props) {
  if (silhouettes !== undefined) {
    return (
      <div role="status">
        <span className="sr-only">{libelle}</span>
        <SilhouettesFiche tuiles={silhouettes === 'fiche-tuiles'} />
      </div>
    )
  }
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-4 py-10 text-encre-douce">
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-full border-4 border-bord border-t-accent motion-reduce:animate-none"
      />
      <p className="text-sm">{libelle}</p>
    </div>
  )
}
