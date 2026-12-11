import { useCallback, useEffect, useId, useRef, type TextareaHTMLAttributes } from 'react'
import { CLASSES_CHAMP, descriptionChamp } from './champ-commun'
import EnveloppeChamp from './EnveloppeChamp'

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'className'> & {
  libelle: string
  aide?: string
  erreur?: string
  /** Libellé lu par les lecteurs d'écran seulement ; le texte d'invite tient lieu de titre. */
  libelleMasque?: boolean
  /** Classes ajoutées au champ (`resize-none` pour un champ d'une ligne). */
  classesEnPlus?: string
  /**
   * Le champ grandit avec le texte (étape G.5, compte rendu au vendeur) : tout se lit en faisant
   * défiler la page, sans second défilement dans le champ. `rows` est alors la hauteur minimale.
   */
  hauteurAuto?: boolean
}

/** Champ de saisie sur plusieurs lignes (note, compte rendu) avec son libellé. */
export default function ChampTexteLong({
  libelle,
  aide,
  erreur,
  libelleMasque = false,
  classesEnPlus = '',
  rows = 4,
  hauteurAuto = false,
  ...champ
}: Props) {
  const id = useId()
  const zone = useRef<HTMLTextAreaElement>(null)

  // La hauteur suit le contenu : remise à zéro, puis la hauteur de tout le texte (bordure comprise).
  const ajuster = useCallback(() => {
    const element = zone.current
    if (!hauteurAuto || element === null) return
    // Le temps de la mesure, la page raccourcit : sa position de défilement est gardée.
    const page = element.closest('main')
    const position = page?.scrollTop
    element.style.height = 'auto'
    const bordure = element.offsetHeight - element.clientHeight
    element.style.height = `${element.scrollHeight + bordure}px`
    if (page !== null && position !== undefined) page.scrollTop = position
  }, [hauteurAuto])

  useEffect(ajuster, [ajuster, champ.value])

  // Une fenêtre plus étroite (téléphone tourné) replie le texte sur plus de lignes.
  useEffect(() => {
    if (!hauteurAuto) return
    window.addEventListener('resize', ajuster)
    return () => window.removeEventListener('resize', ajuster)
  }, [hauteurAuto, ajuster])
  return (
    <EnveloppeChamp
      id={id}
      libelle={libelle}
      aide={aide}
      erreur={erreur}
      libelleMasque={libelleMasque}
    >
      <textarea
        ref={zone}
        id={id}
        rows={rows}
        className={`${CLASSES_CHAMP} py-2 ${hauteurAuto ? 'resize-none overflow-hidden' : ''} ${classesEnPlus}`}
        aria-invalid={erreur !== undefined || undefined}
        aria-describedby={descriptionChamp(id, aide, erreur)}
        {...champ}
        // Repère lu par `FenetreModale` pour placer le curseur à l'ouverture.
        data-autofocus={champ.autoFocus === true ? '' : undefined}
      />
    </EnveloppeChamp>
  )
}
