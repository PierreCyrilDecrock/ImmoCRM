import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Message from '../../components/Message'
import { communeBien } from '../biens/biens'
import { pluriel, type PlacementBiens } from './placement-biens'
import { BIENS_A_PLACER_MAX } from './positions'

/** Où en est le placement : en cours (avec Arrêter), fini (avec les adresses non reconnues). */
export default function MessagePlacement({
  placement,
  aPlacer,
}: {
  placement: PlacementBiens
  aPlacer: number
}) {
  const { etat } = placement

  if (etat.phase === 'en_cours') {
    return (
      <Message genre="info">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span aria-live="polite">
            Placement d'après l'adresse : {etat.traites.toLocaleString('fr-FR')} sur{' '}
            {etat.total.toLocaleString('fr-FR')}…
          </span>
          <Bouton variante="discret" onClick={placement.arreter}>
            Arrêter
          </Bouton>
        </span>
      </Message>
    )
  }

  if (etat.phase === 'fini') {
    const { places, introuvables, erreur } = etat.bilan
    return (
      <Message genre={erreur !== null ? 'erreur' : introuvables.length > 0 ? 'info' : 'succes'}>
        <span className="flex flex-col gap-1">
          <span>
            {places > 0
              ? `${pluriel(places, 'bien')} placé${places > 1 ? 's' : ''}.`
              : 'Aucun bien placé.'}
            {erreur !== null && ` ${erreur}`}
          </span>
          {introuvables.length > 0 && (
            <>
              <span>
                {pluriel(introuvables.length, 'adresse')} non reconnue
                {introuvables.length > 1 ? 's' : ''} : vérifiez-la sur la fiche, ou placez le bien à
                la main (fiche du bien, « Position sur la carte »).
              </span>
              <ul className="list-disc pl-5">
                {introuvables.slice(0, 10).map((bien) => (
                  <li key={bien.id}>
                    <Link to={`/biens/${bien.id}`} className="underline underline-offset-2">
                      {[bien.adresse, communeBien(bien)].filter((m) => m !== '').join(', ')}
                    </Link>
                  </li>
                ))}
                {introuvables.length > 10 && <li>et {introuvables.length - 10} autres</li>}
              </ul>
            </>
          )}
        </span>
      </Message>
    )
  }

  if (etat.phase === 'erreur') {
    return (
      <Message genre="erreur">Les biens à placer n'ont pas pu être lus. {etat.message}</Message>
    )
  }
  if (aPlacer > 0) {
    return (
      <p className="text-sm text-encre-douce">
        {aPlacer > BIENS_A_PLACER_MAX &&
          `Les ${BIENS_A_PLACER_MAX} biens sans position les plus anciens seront placés d'abord. `}
        {aPlacer > 1 ? 'Ces biens ne peuvent' : 'Ce bien ne peut'} entrer dans aucune zone tant{' '}
        {aPlacer > 1 ? "qu'ils ne sont" : "qu'il n'est"} pas placé{aPlacer > 1 ? 's' : ''} : un bien
        sans position n'est compté dans aucune zone dessinée.
      </p>
    )
  }
  return null
}
