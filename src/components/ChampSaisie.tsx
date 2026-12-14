import { useId, type InputHTMLAttributes } from 'react'
import { CLASSES_CHAMP, descriptionChamp } from './champ-commun'
import EnveloppeChamp from './EnveloppeChamp'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> & {
  libelle: string
  /** Précision affichée sous le champ. */
  aide?: string
  /** Message d'erreur : le champ passe alors en rouge. */
  erreur?: string
  /** Un chiffre à lire d'un coup d'œil (le montant d'une dépense) : 56 px, texte de 24 px. */
  grand?: boolean
  /** Libellé lu par les lecteurs d'écran seulement (le texte d'exemple dit déjà quoi saisir). */
  libelleMasque?: boolean
}

/** Champ de saisie sur une ligne (texte, courriel, téléphone, date, nombre…) avec son libellé. */
export default function ChampSaisie({
  libelle,
  aide,
  erreur,
  grand = false,
  libelleMasque = false,
  ...champ
}: Props) {
  const id = useId()
  return (
    <EnveloppeChamp
      id={id}
      libelle={libelle}
      aide={aide}
      erreur={erreur}
      libelleMasque={libelleMasque}
    >
      <input
        id={id}
        className={
          grand
            ? CLASSES_CHAMP.replace('min-h-11', 'min-h-14').replace(
                'text-base',
                'text-2xl font-bold tabular-nums',
              )
            : CLASSES_CHAMP
        }
        aria-invalid={erreur !== undefined || undefined}
        aria-describedby={descriptionChamp(id, aide, erreur)}
        {...champ}
        // Repère lu par `FenetreModale` pour placer le curseur à l'ouverture.
        data-autofocus={champ.autoFocus === true ? '' : undefined}
      />
    </EnveloppeChamp>
  )
}
