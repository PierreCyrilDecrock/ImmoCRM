import { Link } from 'react-router-dom'
import { annonceTuile, chiffreTuile, type EtatTuile } from './tuile'

type Props = {
  valeur: number | string
  libelle: string
  /** La couleur du chiffre ; elle est aussi dite aux lecteurs d'écran. */
  etat?: EtatTuile
  /** Petite ligne grise sous le libellé (« dont 2 exclusifs »). */
  detail?: string
  /** Toucher la tuile ouvre ces dossiers. */
  vers?: string
  /** Ou déclenche ce geste (filtrer le tableau dessous). */
  onChoisir?: () => void
  /** La tuile choisie, quand elle filtre la liste dessous. */
  choisie?: boolean
}

const COULEURS: Record<EtatTuile, string> = {
  neutre: 'text-encre',
  retard: 'text-danger',
  surveiller: 'text-alerte',
  fait: 'text-succes',
  nouveau: 'text-nouveau',
}

const CLASSES =
  'flex min-h-11 min-w-0 flex-col gap-1 rounded-2xl bg-surface p-4 text-left ring-1 ring-bord'
const CLASSES_ACTIVE =
  'hover:bg-creux focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

/**
 * Une tuile (maquettes b02, p04, t01, étape H.1) : un chiffre en Manrope, son libellé et,
 * au besoin, une couleur d'état (rouge pour un retard, ambre à surveiller, vert pour ce qui
 * est fait). Cliquable quand elle mène à ses dossiers. Se range dans une grille : deux par
 * deux au téléphone, en ligne dès la tablette (`grid grid-cols-2 gap-3 md:grid-cols-4`).
 */
export default function Tuile({
  valeur,
  libelle,
  etat = 'neutre',
  detail,
  vers,
  onChoisir,
  choisie,
}: Props) {
  const contenu = (
    <>
      <span
        aria-hidden="true"
        className={`font-titre text-titre leading-none font-extrabold tabular-nums ${COULEURS[etat]}`}
      >
        {chiffreTuile(valeur)}
      </span>
      <span aria-hidden="true" className="text-sm font-medium break-words text-encre-douce">
        {libelle}
      </span>
      {detail !== undefined && (
        <span aria-hidden="true" className="text-xs text-encre-douce">
          {detail}
        </span>
      )}
      <span className="sr-only">
        {annonceTuile(valeur, libelle, etat)}
        {detail === undefined ? '' : `, ${detail}`}
      </span>
    </>
  )
  const anneau = choisie === true ? 'ring-2 ring-encre' : ''
  if (vers !== undefined) {
    return (
      <Link to={vers} className={`${CLASSES} ${CLASSES_ACTIVE}`}>
        {contenu}
      </Link>
    )
  }
  if (onChoisir !== undefined) {
    return (
      <button
        type="button"
        onClick={onChoisir}
        aria-pressed={choisie}
        className={`${CLASSES} ${CLASSES_ACTIVE} ${anneau}`}
      >
        {contenu}
      </button>
    )
  }
  return <div className={CLASSES}>{contenu}</div>
}
