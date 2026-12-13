import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import Page from '../components/Page'
import FenetreCampagne from '../features/campagnes/FenetreCampagne'
import {
  BILAN_VIDE,
  campagneEnCours,
  libelleTypeCampagne,
  ordonnerCampagnes,
  periodeCampagne,
  resumeBilan,
  type Campagne,
} from '../features/campagnes/campagnes'
import { useCampagnes } from '../features/campagnes/lecture-campagnes'
import { useZones } from '../features/zones/lecture-zones'
import { dateDuJour } from '../lib/dates'

/**
 * Prospection → Campagnes : les opérations de boitage, de porte-à-porte, d'appels et de pige,
 * en cours d'abord. Chaque ligne dit son type, sa zone, ses dates et son bilan en une ligne
 * (effort, contacts, taux de retour d'un boitage, estimations, mandats).
 */
export default function Campagnes() {
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  const { lecture } = useCampagnes()
  const zones = useZones().lecture
  const [creation, setCreation] = useState(false)
  const listeZones = zones.phase === 'pret' ? zones.zones : []

  function ligne(campagne: Campagne) {
    const bilan =
      lecture.phase === 'pret' ? (lecture.bilans.get(campagne.id) ?? BILAN_VIDE) : BILAN_VIDE
    const zone = listeZones.find((z) => z.id === campagne.zone_id)
    return (
      <LigneListe
        key={campagne.id}
        icone={campagne.type === 'pige' || campagne.type === 'appels' ? 'telephone' : 'lieu'}
        titre={campagne.nom}
        titreSurDeuxLignes
        detail={resumeBilan(campagne, bilan)}
        sousDetail={[
          libelleTypeCampagne(campagne.type),
          zone?.nom,
          periodeCampagne(campagne, aujourdhui),
        ]
          .filter((m) => m !== undefined)
          .join(' · ')}
        vers={`/plus/prospection/campagnes/${campagne.id}`}
        titreFiche={campagne.nom}
      />
    )
  }

  const campagnes = lecture.phase === 'pret' ? ordonnerCampagnes(lecture.campagnes, aujourdhui) : []
  const enCours = campagnes.filter((c) => campagneEnCours(c, aujourdhui))
  const terminees = campagnes.filter((c) => !campagneEnCours(c, aujourdhui))

  return (
    <Page
      titre="Campagnes"
      retour={{ vers: '/plus/prospection', libelle: 'Prospection' }}
      actions={
        lecture.phase === 'pret' && (
          <Bouton variante="secondaire" icone="ajouter" onClick={() => setCreation(true)}>
            Nouvelle campagne
          </Bouton>
        )
      }
    >
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les campagnes n’ont pas pu être lues. {lecture.message}</Message>
      ) : campagnes.length === 0 ? (
        <EtatVide
          icone="lieu"
          titre="Aucune campagne pour l’instant"
          action={
            <Bouton icone="ajouter" onClick={() => setCreation(true)}>
              Nouvelle campagne
            </Bouton>
          }
        >
          Un boitage, une matinée de porte-à-porte, une série d’appels ou la pige du mois : chaque
          campagne mesure son effort et ce qu’elle rapporte.
        </EtatVide>
      ) : (
        <>
          {enCours.length > 0 && (
            <section className="flex flex-col gap-2" aria-labelledby="campagnes-en-cours">
              <h2 id="campagnes-en-cours" className="text-lg font-semibold text-encre">
                En cours
              </h2>
              <Liste>{enCours.map(ligne)}</Liste>
            </section>
          )}
          {terminees.length > 0 && (
            <section className="flex flex-col gap-2" aria-labelledby="campagnes-terminees">
              <h2 id="campagnes-terminees" className="text-lg font-semibold text-encre">
                Terminées
              </h2>
              <Liste>{terminees.map(ligne)}</Liste>
            </section>
          )}
        </>
      )}
      <FenetreCampagne
        ouverte={creation}
        onFermer={() => setCreation(false)}
        zones={listeZones}
        onEnregistree={(campagne) => {
          setCreation(false)
          navigate(`/plus/prospection/campagnes/${campagne.id}`)
        }}
      />
    </Page>
  )
}
