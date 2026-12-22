import { animer } from '../lib/mouvement'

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
  return (
    <span className={`reflet block rounded-md bg-bord ${haute ? 'h-5' : 'h-3.5'} ${largeur}`} />
  )
}

/** Silhouettes d'une fiche : la ligne sous le titre, les tuiles, une carte de trois lignes. */
function SilhouettesFiche({ tuiles }: { tuiles: boolean }) {
  return (
    // Le reflet s'arrête si l'appareil demande moins de mouvement.
    <div aria-hidden="true" className="flex flex-col gap-5">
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

/** Silhouettes d'une liste : trois lignes dans une carte. */
function SilhouettesListe() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord"
    >
      {['w-3/5', 'w-2/5', 'w-1/2'].map((largeur) => (
        <span key={largeur} className="flex min-h-15 items-center gap-3 px-4 py-2 md:px-5">
          <span className="reflet size-10 shrink-0 rounded-full bg-bord" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Barre largeur={largeur} />
            <Barre largeur="w-1/4" />
          </span>
        </span>
      ))}
    </div>
  )
}

/** Le contenu qui remplace les silhouettes arrive en fondu, à sa place. */
function fonduAuRetrait(silhouette: HTMLDivElement | null) {
  if (silhouette === null) return
  const parent = silhouette.parentElement
  return () => {
    window.requestAnimationFrame(() => {
      if (silhouette.isConnected || parent === null) return
      for (const enfant of parent.children) {
        animer(enfant, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
      }
    })
  }
}

/**
 * À afficher pendant qu'une page ou une liste attend ses données. Le texte lu reste
 * « Chargement… », avec ou sans silhouettes.
 */
export default function EtatChargement({ libelle = 'Chargement…', silhouettes }: Props) {
  return (
    <div role="status" ref={fonduAuRetrait}>
      <span className="sr-only">{libelle}</span>
      {silhouettes !== undefined ? (
        <SilhouettesFiche tuiles={silhouettes === 'fiche-tuiles'} />
      ) : (
        <SilhouettesListe />
      )}
    </div>
  )
}
