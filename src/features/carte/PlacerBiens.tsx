import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Message from '../../components/Message'
import { exigerSupabase } from '../../lib/supabase'
import { communeBien } from '../biens/biens'
import {
  BIENS_A_PLACER_MAX,
  lireBiensAPlacer,
  placerLesBiens,
  type BilanPlacement,
} from './positions'

type Etat =
  | { phase: 'attente' }
  | { phase: 'en_cours'; traites: number; total: number }
  | { phase: 'fini'; bilan: BilanPlacement }
  | { phase: 'erreur'; message: string }

const pluriel = (n: number, mot: string) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`

/**
 * Le bandeau des biens pas encore placés (créés avant la carte, ou dont l'adresse a changé ou
 * n'a pas été reconnue) : « Les placer » cherche leur position d'après l'adresse, un par un.
 * Seules les adresses partent vers le service d'adresses.
 */
export default function PlacerBiens({ aPlacer, onFini }: { aPlacer: number; onFini: () => void }) {
  const [etat, setEtat] = useState<Etat>({ phase: 'attente' })
  const arret = useRef<AbortController | null>(null)

  // On quitte la page : le placement s'arrête (ce qui est fait reste enregistré).
  useEffect(() => () => arret.current?.abort(), [])

  async function placer() {
    const client = exigerSupabase()
    const lecture = await lireBiensAPlacer(client)
    if (!lecture.ok) {
      setEtat({ phase: 'erreur', message: lecture.erreur.message })
      return
    }
    const biens = lecture.donnees
    const controleur = new AbortController()
    arret.current = controleur
    setEtat({ phase: 'en_cours', traites: 0, total: biens.length })
    const bilan = await placerLesBiens(client, biens, {
      signal: controleur.signal,
      onAvance: (traites) => setEtat({ phase: 'en_cours', traites, total: biens.length }),
    })
    if (controleur.signal.aborted) return
    setEtat({ phase: 'fini', bilan })
    if (bilan.places > 0) onFini()
  }

  if (etat.phase === 'en_cours') {
    return (
      <Message genre="info">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span aria-live="polite">
            Placement d'après l'adresse : {etat.traites.toLocaleString('fr-FR')} sur{' '}
            {etat.total.toLocaleString('fr-FR')}…
          </span>
          <Bouton variante="discret" onClick={() => arret.current?.abort()}>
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

  return (
    <Message genre={etat.phase === 'erreur' ? 'erreur' : 'info'}>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>
          {etat.phase === 'erreur'
            ? `Les biens à placer n'ont pas pu être lus. ${etat.message}`
            : `${pluriel(aPlacer, 'bien')} ${aPlacer > 1 ? 'ne sont' : "n'est"} pas encore sur la carte.`}
          {aPlacer > BIENS_A_PLACER_MAX &&
            ` Les ${BIENS_A_PLACER_MAX} plus anciens seront placés d'abord.`}
        </span>
        <Bouton variante="discret" onClick={() => void placer()}>
          {aPlacer > 1 ? 'Les placer' : 'Le placer'}
        </Bouton>
      </span>
    </Message>
  )
}
