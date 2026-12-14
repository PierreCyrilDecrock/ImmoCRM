import Icone from '../../components/Icone'
import { ouvrirCreation, ouvrirMenuCreation } from './ouverture'

const CONTOUR =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sur-inverse'

/**
 * « Consigner » et « + Créer », en haut de la colonne de navigation sur ordinateur (maquette
 * Nav, étape H.2). « Consigner » ouvre pour l'instant le compte rendu express (touche E, ou A
 * comme avant) ; « + Créer » ouvre le menu Créer, comme la touche N et le « + » du téléphone. L'étape
 * H.4 remplacera le compte rendu par la fenêtre en trois étapes. Le bleu de « Consigner »
 * appartient à la coquille, pas à l'écran : la page garde son propre bouton bleu.
 */
export default function BoutonCreer() {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => ouvrirCreation('activite')}
        aria-haspopup="dialog"
        aria-keyshortcuts="E A"
        title="Consigner un échange (E)"
        className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-3 text-sm font-semibold text-sur-plein hover:bg-accent-fort ${CONTOUR}`}
      >
        <Icone nom="modifier" className="size-4" />
        Consigner
      </button>
      <button
        type="button"
        onClick={ouvrirMenuCreation}
        aria-haspopup="dialog"
        aria-keyshortcuts="N"
        title="Créer un contact, une tâche, un bien… (N)"
        className={`flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-sur-inverse ring-1 ring-sur-inverse-doux/40 hover:bg-inverse-creux ${CONTOUR}`}
      >
        <Icone nom="ajouter" className="size-4" />
        Créer
      </button>
    </div>
  )
}
