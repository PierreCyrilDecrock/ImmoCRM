import { Link } from 'react-router-dom'
import Chiffre from './Chiffre'
import { annonceTuile, chiffreTuile, partObjectifTuile, type EtatTuile } from './tuile'

type Props = {
  valeur: number | string
  libelle: string
  /** La couleur du chiffre ; elle est aussi dite aux lecteurs d'écran. */
  etat?: EtatTuile
  /** Petite ligne grise sous le libellé (« dont 2 exclusifs »). */
  detail?: string
  /** Toucher la tuile ouvre ces dossiers. */
  vers?: string
  /** Appelé quand la tuile `vers` est touchée, avant d'ouvrir la liste (retirer des filtres). */
  onOuvrir?: () => void
  /** Ou déclenche ce geste (filtrer le tableau dessous). */
  onChoisir?: () => void
  /** La tuile choisie, quand elle filtre la liste dessous. */
  choisie?: boolean
  /**
   * L'objectif face au chiffre (maquette t01, « 34 / 40 ») : écrit en gris après le chiffre,
   * avec une barre d'avancement, verte une fois l'objectif atteint.
   */
  sur?: number | null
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
  'carte-cliquable hover:bg-creux focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte'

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
  onOuvrir,
  onChoisir,
  choisie,
  sur,
}: Props) {
  const part = typeof valeur === 'number' ? partObjectifTuile(valeur, sur) : null
  const contenu = (
    <>
      <span
        aria-hidden="true"
        className={`font-titre text-titre leading-none font-extrabold tabular-nums ${COULEURS[etat]}`}
      >
        <Chiffre texte={String(chiffreTuile(valeur))} nom={libelle} />
        {part !== null && sur !== null && sur !== undefined && (
          <span className="text-base font-semibold text-encre-douce"> / {chiffreTuile(sur)}</span>
        )}
      </span>
      <span aria-hidden="true" className="text-sm font-medium break-words text-encre-douce">
        {libelle}
      </span>
      {detail !== undefined && (
        <span aria-hidden="true" className="text-xs text-encre-douce">
          {detail}
        </span>
      )}
      {part !== null && (
        <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-creux">
          <span
            className={`barre-pousse block h-full rounded-full ${part >= 1 ? 'bg-succes' : 'bg-accent'}`}
            style={{ width: `${Math.round(part * 100)}%` }}
          />
        </span>
      )}
      <span className="sr-only">
        {annonceTuile(
          part !== null && sur !== null && sur !== undefined
            ? `${chiffreTuile(valeur)} sur ${chiffreTuile(sur)}`
            : valeur,
          libelle,
          etat,
        )}
        {detail === undefined ? '' : `, ${detail}`}
      </span>
    </>
  )
  const anneau = choisie === true ? 'ring-2 ring-encre' : ''
  if (vers !== undefined) {
    return (
      <Link to={vers} onClick={onOuvrir} className={`${CLASSES} ${CLASSES_ACTIVE}`}>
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
