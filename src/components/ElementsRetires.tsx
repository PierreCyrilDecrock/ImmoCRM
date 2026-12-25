import { useId, useState } from 'react'
import Bouton from './Bouton'
import Depliant from './Depliant'
import Icone from './Icone'
import Message from './Message'

export type ElementRetire = {
  id: string
  nom: string
  /** Sous le nom : ce que c'est et quand il a été retiré. */
  detail: string
}

type Props = {
  /** « Zones archivées », « Campagnes retirées ». */
  titre: string
  elements: readonly ElementRetire[]
  /** Remet l'élément en service ; renvoie le message d'erreur, ou `null` si c'est fait. */
  onRestaurer: (id: string) => Promise<string | null>
}

/**
 * En pied d'une liste : ce qui en a été retiré, replié, avec « Restaurer ». Rien ne s'affiche
 * quand rien n'a été retiré.
 */
export default function ElementsRetires({ titre, elements, onRestaurer }: Props) {
  const [ouvert, setOuvert] = useState(false)
  const [envoi, setEnvoi] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const id = useId()
  if (elements.length === 0) return null

  async function restaurer(element: ElementRetire) {
    setErreur(null)
    setEnvoi(element.id)
    setErreur(await onRestaurer(element.id))
    setEnvoi(null)
  }

  return (
    <section className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={id}
        onClick={() => setOuvert((o) => !o)}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg px-2 font-semibold text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
      >
        <Icone
          nom="chevron"
          className={`size-4 transition-transform ${ouvert ? 'rotate-90' : ''}`}
        />
        {titre} ({elements.length})
      </button>
      <Depliant ouvert={ouvert} id={id}>
        <div className="flex flex-col gap-2">
          {erreur !== null && <Message genre="erreur">{erreur}</Message>}
          <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
            {elements.map((element) => (
              <li key={element.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words text-encre">{element.nom}</span>
                  <span className="block text-sm text-encre-douce">{element.detail}</span>
                </span>
                <Bouton
                  variante="discret"
                  icone="retablir"
                  disabled={envoi !== null}
                  onClick={() => void restaurer(element)}
                  aria-label={`Restaurer ${element.nom}`}
                >
                  Restaurer
                </Bouton>
              </li>
            ))}
          </ul>
        </div>
      </Depliant>
    </section>
  )
}
