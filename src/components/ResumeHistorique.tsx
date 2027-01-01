import { useId, useState, type ReactNode } from 'react'
import { prixInsecables } from '../lib/nombres'
import Depliant from './Depliant'
import Icone from './Icone'

type Props = {
  /** Une phrase courte : « Repoussée 2 fois, prévue au départ le 30 avril ». */
  phrase: string
  /** Le détail, dans la page, au toucher : `SuiteChangements`, `ListePeriodes`, un graphique. */
  children: ReactNode
  /** Appelé à la première ouverture, quand le détail demande une lecture de plus. */
  onOuvrir?: () => void
}

/**
 * Un résumé d'historique (maquette J.7) : une horloge, une phrase, et le détail qui se déplie
 * dessous au toucher. À n'afficher que s'il y a quelque chose à raconter.
 */
export default function ResumeHistorique({ phrase, children, onOuvrir }: Props) {
  const [ouvert, setOuvert] = useState(false)
  const id = useId()
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={ouvert ? id : undefined}
        onClick={() => {
          if (!ouvert) onOuvrir?.()
          setOuvert(!ouvert)
        }}
        className="-mx-2 inline-flex min-h-11 max-w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 py-1 text-left text-sm text-encre-douce hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
      >
        <Icone nom="horloge" className="size-4 shrink-0" />
        <span className="min-w-0 break-words">{prixInsecables(phrase)}</span>
        <Icone
          nom="chevron"
          className={`size-4 shrink-0 text-accent-texte transition-transform ${ouvert ? '-rotate-90' : 'rotate-90'}`}
        />
      </button>
      <Depliant ouvert={ouvert} id={id}>
        <div className="mt-1 mb-2 rounded-xl bg-creux/60 px-3 py-1 ring-1 ring-bord">
          {children}
        </div>
      </Depliant>
    </div>
  )
}
