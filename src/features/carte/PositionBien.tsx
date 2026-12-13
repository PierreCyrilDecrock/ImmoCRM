import { lazy, Suspense, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import LienBouton from '../../components/LienBouton'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import type { Bien } from '../biens/biens'
import { libelleSourcePosition, positionDuBien } from './adresses'
import { enregistrerPosition, placerDapresAdresse } from './positions'

// Leaflet n'est chargé que si la fiche montre sa carte.
const CartePosition = lazy(() => import('./CartePosition'))

type Props = {
  bien: Bien
  lectureSeule: boolean
  onChangement: () => void
}

/**
 * « Position sur la carte », dans l'onglet Détails de la fiche Bien (étape 3.7) : où le bien
 * apparaît sur la carte du secteur, d'où vient cette position (adresse reconnue, milieu de la
 * rue, placé à la main) et la correction à la main (toucher la carte ou glisser l'épingle).
 */
export default function PositionBien({ bien, lectureSeule, onChangement }: Props) {
  const { notifier } = useNotifications()
  const enregistree = positionDuBien(bien)
  const [correction, setCorrection] = useState<{ latitude: number; longitude: number } | null>(null)
  const [enCorrection, setEnCorrection] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState<string | null>(null)

  const montree = enCorrection ? (correction ?? enregistree) : enregistree

  async function placerDapres() {
    setEnvoi(true)
    setEchec(null)
    const issue = await placerDapresAdresse(exigerSupabase(), bien)
    setEnvoi(false)
    if (issue === 'place') {
      notifier('succes', 'Bien placé sur la carte')
      onChangement()
    } else if (issue === 'introuvable') {
      setEchec(
        "L'adresse n'a pas été reconnue. Vérifiez-la (numéro, voie, code postal, ville), ou placez le bien à la main.",
      )
    } else setEchec(issue.erreur)
  }

  async function enregistrerCorrection() {
    if (correction === null) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await enregistrerPosition(exigerSupabase(), bien.id, {
      ...correction,
      source: 'manuelle',
    })
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La position n'a pas pu être enregistrée. ${resultat.erreur.message}`)
      return
    }
    setEnCorrection(false)
    setCorrection(null)
    notifier('succes', 'Position enregistrée')
    onChangement()
  }

  function annuler() {
    setEnCorrection(false)
    setCorrection(null)
    setEchec(null)
  }

  return (
    <Carte titre="Position sur la carte">
      <div className="flex flex-col gap-3">
        <p className={enregistree === null ? 'text-encre-douce' : 'text-encre'}>
          {libelleSourcePosition(enregistree === null ? null : enregistree.source)}
          {enregistree !== null &&
            enregistree.source !== 'numero' &&
            enregistree.source !== 'manuelle' &&
            ' : vous pouvez la corriger à la main.'}
        </p>
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {(montree !== null || enCorrection) && (
          <Suspense fallback={<EtatChargement libelle="Chargement de la carte…" />}>
            <CartePosition
              position={montree}
              modifiable={enCorrection}
              onDeplacer={(latitude, longitude) => setCorrection({ latitude, longitude })}
            />
          </Suspense>
        )}
        {enCorrection ? (
          <>
            <p className="text-sm text-encre-douce">
              Touchez l’endroit exact du bien, ou faites glisser l’épingle, puis enregistrez.
            </p>
            <div className="flex flex-wrap gap-2">
              <Bouton
                onClick={() => void enregistrerCorrection()}
                disabled={correction === null || envoi}
              >
                {envoi ? 'Enregistrement…' : 'Enregistrer la position'}
              </Bouton>
              <Bouton variante="secondaire" onClick={annuler}>
                Annuler
              </Bouton>
            </div>
          </>
        ) : (
          !lectureSeule && (
            <div className="flex flex-wrap gap-2">
              {enregistree === null && (
                <Bouton variante="secondaire" onClick={() => void placerDapres()} disabled={envoi}>
                  {envoi ? 'Recherche…' : "Placer d'après l'adresse"}
                </Bouton>
              )}
              <Bouton
                variante={enregistree === null ? 'discret' : 'secondaire'}
                icone="modifier"
                onClick={() => setEnCorrection(true)}
              >
                {enregistree === null ? 'Placer à la main' : 'Corriger la position'}
              </Bouton>
              {enregistree !== null && (
                <LienBouton icone="chevron" vers="/plus/prospection/carte" variante="discret">
                  Carte du secteur
                </LienBouton>
              )}
            </div>
          )
        )}
      </div>
    </Carte>
  )
}
