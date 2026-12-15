import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { lettreLue, lettreSousLePouce, type EntreeIndex } from './liste-contacts'

type Props = {
  entrees: readonly EntreeIndex[]
  /** La lettre choisie : la page descend à ses noms (et lit la suite s'il le faut). */
  onChoisir: (entree: EntreeIndex) => void
  /** La liste dont l'index suit le haut, tant qu'elle n'a pas atteint le haut de l'écran. */
  liste: HTMLElement | null
}

/** Place laissée en bas au bouton « + » (téléphone : 4,75 rem ; tablette : 5,75 rem). */
const PLACE_BOUTON = { telephone: 84, tablette: 100 }

type Cadre = { haut: number; bas: number; droite: number }

/**
 * Le cadre de l'index : collé au bord droit de la zone qui défile, du haut de la liste (ou
 * du haut de la zone, une fois la liste remontée) jusqu'au-dessus du bouton « + ».
 */
function useCadre(ancre: HTMLElement | null, liste: HTMLElement | null): Cadre | null {
  const [cadre, setCadre] = useState<Cadre | null>(null)
  useEffect(() => {
    const zone = ancre?.closest('main')
    if (zone === null || zone === undefined) return
    let image = 0
    const mesurer = () => {
      cancelAnimationFrame(image)
      image = requestAnimationFrame(() => {
        const rectZone = zone.getBoundingClientRect()
        const hautListe = liste?.getBoundingClientRect().top ?? rectZone.top
        const place = window.innerWidth >= 768 ? PLACE_BOUTON.tablette : PLACE_BOUTON.telephone
        setCadre({
          haut: Math.max(rectZone.top + 8, hautListe),
          bas: window.innerHeight - rectZone.bottom + place,
          droite: window.innerWidth - rectZone.right,
        })
      })
    }
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(zone)
    zone.addEventListener('scroll', mesurer, { passive: true })
    window.addEventListener('resize', mesurer)
    return () => {
      cancelAnimationFrame(image)
      observateur.disconnect()
      zone.removeEventListener('scroll', mesurer)
      window.removeEventListener('resize', mesurer)
    }
  }, [ancre, liste])
  return cadre
}

/**
 * Index des lettres présentes, sur le bord droit (téléphone et tablette ; étape G.7). On le
 * touche ou on y glisse le pouce : la lettre sous le doigt s'affiche en grand, et la page
 * descend à ses noms. La colonne entière (44 px de large) répond au doigt, même quand les
 * lettres sont plus serrées que 44 px de haut. Au clavier et pour les lecteurs d'écran,
 * chaque lettre est un bouton, lu « Aller aux noms en M ».
 */
export default function IndexLettres({ entrees, onChoisir, liste }: Props) {
  const [ancre, setAncre] = useState<HTMLElement | null>(null)
  const cadre = useCadre(ancre, liste)
  const [sousLePouce, setSousLePouce] = useState<EntreeIndex | null>(null)
  const colonne = useRef<HTMLDivElement>(null)

  function suivre(evenement: PointerEvent<HTMLElement>) {
    const rect = colonne.current?.getBoundingClientRect()
    if (rect === undefined || rect.height === 0) return
    const entree = lettreSousLePouce(entrees, (evenement.clientY - rect.top) / rect.height)
    if (entree === null || entree.lettre === sousLePouce?.lettre) return
    setSousLePouce(entree)
    onChoisir(entree)
  }

  return (
    <>
      {/* Repère invisible, pour trouver la zone qui défile. */}
      <span ref={setAncre} hidden />
      {cadre !== null && entrees.length > 1 && (
        <nav
          aria-label="Index des lettres"
          className="fixed z-20 flex w-11 touch-none flex-col select-none lg:hidden"
          style={{ top: cadre.haut, bottom: cadre.bas, right: cadre.droite }}
          onPointerDown={(evenement) => {
            evenement.currentTarget.setPointerCapture(evenement.pointerId)
            suivre(evenement)
          }}
          onPointerMove={(evenement) => {
            if (evenement.currentTarget.hasPointerCapture(evenement.pointerId)) suivre(evenement)
          }}
          onPointerUp={() => setSousLePouce(null)}
          onPointerCancel={() => setSousLePouce(null)}
        >
          <div ref={colonne} className="flex min-h-0 flex-1 flex-col justify-center">
            {entrees.map((entree) => (
              <button
                key={entree.lettre}
                type="button"
                aria-label={`Aller aux noms en ${lettreLue(entree.lettre)}`}
                // Le doigt passe par la colonne ; le clic ne sert qu'au clavier.
                onClick={(evenement) => {
                  if (evenement.detail === 0) onChoisir(entree)
                }}
                className="flex max-h-11 min-h-0 flex-1 basis-0 items-center justify-end pr-2 text-xs leading-none font-semibold text-accent-texte focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte"
              >
                {entree.lettre}
              </button>
            ))}
          </div>
          {sousLePouce !== null && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-14 flex size-16 -translate-y-1/2 items-center justify-center rounded-2xl bg-encre text-3xl font-bold text-fond shadow-lg"
            >
              {sousLePouce.lettre}
            </span>
          )}
        </nav>
      )}
    </>
  )
}
