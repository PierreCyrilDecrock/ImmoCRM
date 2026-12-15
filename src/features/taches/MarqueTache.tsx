import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'
import { useSurvolPossible } from '../../lib/ecran'
import { placerMenu } from '../../lib/placement'
import type { MarqueTache as Marque } from './ligne-tache'

type Props = {
  marque: Marque
  /** Fond de la bulle et couleur du mot : sur une ligne de liste (par défaut) ou une carte. */
  className?: string
}

/** Le temps laissé à la souris pour passer du mot à la bulle, en millisecondes. */
const DELAI_FERMETURE = 200

/**
 * Un symbole d'une tâche avec son mot (étape G.6, règle 17 : « ⚡ Auto · Mise en vente »,
 * « ↻ Tous les 15 jours »). Au survol de la souris, ou d'un toucher, une bulle dit d'où il
 * vient (« Créée par la règle « … », le 27 octobre. ») et, pour une règle, mène à Réglages →
 * Automatisations. Échap ou un toucher à côté la referment ; si la page défile, elle suit.
 *
 * Le mot est un bouton à part entière : posé sur une ligne qui s'ouvre d'un toucher, il passe
 * au-dessus d'elle (`relative z-10`) et son toucher n'ouvre pas la tâche.
 */
export default function MarqueTache({ marque, className = '' }: Props) {
  const id = useId()
  const survol = useSurvolPossible()
  const [ouverte, setOuverte] = useState(false)
  const [position, setPosition] = useState<{ haut: number; gauche: number } | null>(null)
  const bouton = useRef<HTMLButtonElement>(null)
  const bulle = useRef<HTMLDivElement>(null)
  const minuterie = useRef<number | null>(null)
  // Ouverte au clavier : le clavier passe au lien de la bulle, posée en fin de page.
  const auClavier = useRef(false)

  function annulerFermeture() {
    if (minuterie.current !== null) window.clearTimeout(minuterie.current)
    minuterie.current = null
  }

  function fermer() {
    annulerFermeture()
    setOuverte(false)
    setPosition(null)
  }

  function fermerBientot() {
    annulerFermeture()
    minuterie.current = window.setTimeout(fermer, DELAI_FERMETURE)
  }

  function ouvrir() {
    annulerFermeture()
    setOuverte(true)
  }

  /** Pose la bulle sous le mot, alignée sur son bord gauche, toujours dans l'écran. */
  function placer() {
    if (bouton.current === null || bulle.current === null) return
    const rect = bouton.current.getBoundingClientRect()
    const largeur = bulle.current.offsetWidth
    setPosition(
      placerMenu(
        { haut: rect.top, bas: rect.bottom, gauche: rect.left, droite: rect.left + largeur },
        { largeur, hauteur: bulle.current.offsetHeight },
        { largeur: window.innerWidth, hauteur: window.innerHeight },
      ),
    )
  }

  useLayoutEffect(() => {
    if (!ouverte) return
    placer()
    if (auClavier.current) bulle.current?.querySelector('a')?.focus({ preventScroll: true })
    auClavier.current = false
  }, [ouverte])

  useEffect(() => {
    if (!ouverte) return
    // Comme `fermer`, sans dépendre d'une fonction recréée à chaque affichage.
    function refermer() {
      if (minuterie.current !== null) window.clearTimeout(minuterie.current)
      minuterie.current = null
      setOuverte(false)
      setPosition(null)
    }
    function aCote(evenement: PointerEvent) {
      const cible = evenement.target
      if (
        cible instanceof Node &&
        (bulle.current?.contains(cible) || bouton.current?.contains(cible))
      )
        return
      refermer()
    }
    function touche(evenement: KeyboardEvent) {
      if (evenement.key !== 'Escape') return
      // La bulle se ferme sans fermer la fenêtre ou la page derrière elle.
      evenement.stopPropagation()
      refermer()
      bouton.current?.focus()
    }
    document.addEventListener('pointerdown', aCote)
    document.addEventListener('keydown', touche, true)
    // Si la page défile, la bulle suit le mot.
    document.addEventListener('scroll', placer, true)
    window.addEventListener('resize', placer)
    return () => {
      document.removeEventListener('pointerdown', aCote)
      document.removeEventListener('keydown', touche, true)
      document.removeEventListener('scroll', placer, true)
      window.removeEventListener('resize', placer)
    }
  }, [ouverte])

  useEffect(() => annulerFermeture, [])

  const survolable = survol
    ? { onMouseEnter: ouvrir, onMouseLeave: fermerBientot }
    : { onMouseEnter: undefined, onMouseLeave: undefined }

  return (
    <>
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouverte}
        aria-controls={ouverte ? id : undefined}
        aria-label={`${marque.texte}, d’où vient cette tâche`}
        onClick={(evenement) => {
          // Le toucher reste au mot : il n'ouvre pas la tâche ni ne fait glisser la ligne.
          evenement.stopPropagation()
          auClavier.current = evenement.detail === 0
          if (ouverte) fermer()
          else ouvrir()
        }}
        {...survolable}
        className={`relative z-10 inline-flex before:absolute before:inset-x-0 before:-inset-y-3 before:content-['']  max-w-full min-w-0 items-center gap-1 rounded-md align-bottom whitespace-nowrap underline decoration-bord-fort decoration-dotted underline-offset-2 hover:text-encre focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-texte ${className}`}
      >
        <Icone
          nom={marque.genre === 'automatique' ? 'automatique' : 'repeter'}
          className="size-3.5 shrink-0"
        />
        <span className="truncate">{marque.texte}</span>
      </button>
      {ouverte &&
        createPortal(
          <div
            ref={bulle}
            id={id}
            role="dialog"
            aria-label="D’où vient cette tâche"
            {...survolable}
            onBlur={(evenement) => {
              // Le clavier quitte la bulle : elle se referme.
              const suivant = evenement.relatedTarget
              if (!(suivant instanceof Node) || !evenement.currentTarget.contains(suivant)) fermer()
            }}
            style={
              position === null
                ? { visibility: 'hidden', top: 0, left: 0 }
                : { top: position.haut, left: position.gauche }
            }
            className="fixed z-40 flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-1 rounded-xl bg-surface p-3 text-sm text-encre shadow-lg ring-1 ring-bord"
          >
            <p>{marque.explication}</p>
            {marque.lien !== null && (
              <Link
                to={marque.lien}
                onClick={fermer}
                className="inline-flex min-h-11 items-center gap-1 self-start font-medium text-accent-texte underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte md:min-h-9"
              >
                Réglages → Automatisations
                <Icone nom="chevron" className="size-4" />
              </Link>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
