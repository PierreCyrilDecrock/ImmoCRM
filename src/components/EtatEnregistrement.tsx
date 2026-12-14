import { LIBELLES_ENREGISTREMENT, useEtatEnregistrement } from '../lib/etat-enregistrement'
import { libelleVersion, VERSION } from '../lib/version'

const PASTILLES = {
  enregistre: 'bg-succes',
  en_cours: 'bg-accent motion-safe:animate-pulse',
  hors_ligne: 'bg-alerte',
} as const

/**
 * Sous le nom de l'utilisateur, en bas de la colonne de navigation (fond sombre) : l'état des
 * enregistrements (« Tout est enregistré », « Enregistrement… », « Connexion perdue ») et la
 * version de l'application. Pas d'annonce aux lecteurs d'écran : chaque enregistrement est
 * déjà confirmé par un message, et la connexion perdue par le bandeau du haut.
 */
export default function EtatEnregistrement() {
  const etat = useEtatEnregistrement()
  return (
    <div className="flex flex-col text-xs text-sur-inverse-doux">
      <p className="flex items-center gap-1.5">
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${PASTILLES[etat]}`} />
        {LIBELLES_ENREGISTREMENT[etat]}
      </p>
      <p>{libelleVersion(VERSION)}</p>
    </div>
  )
}
