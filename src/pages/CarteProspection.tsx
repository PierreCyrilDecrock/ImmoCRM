import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import Message from '../components/Message'
import Onglets from '../components/Onglets'
import {
  ongletDeLAdresse,
  parametresAvecOnglet,
  PARAMETRE_ONGLET,
} from '../components/onglets-page'
import Page from '../components/Page'
import { lireCarte, resumePlacement, type DonneesCarte } from '../features/carte/carte'
import { chargerIndex } from '../features/carte/chargement-decoupages'
import type { IndexTerritoire } from '../features/carte/decoupages'
import MessagePlacement from '../features/carte/MessagePlacement'
import OngletDonnees, { type DemandeContour } from '../features/carte/OngletDonnees'
import OngletProspection from '../features/carte/OngletProspection'
import { libellePlacer, usePlacementBiens } from '../features/carte/placement-biens'
import { lireZones, type Zone } from '../features/zones/zones'
import { formaterDate } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; donnees: DonneesCarte; zones: Zone[]; erreurZones: string | null }

const ONGLETS = ['prospection', 'donnees'] as const
type OngletCarte = (typeof ONGLETS)[number]

/**
 * Carte du secteur, en deux onglets (maquette « Carte du secteur en deux onglets ») :
 * - **Prospection** : créer et visualiser les zones et les biens (panneau à gauche, carte pleine
 *   hauteur, outils flottants) ; rien d'autre que les biens ne s'y touche ;
 * - **Données et statistiques** : la couche (communes, IRIS…) et l'indicateur qui colore la
 *   carte ; un clic sur un élément en ouvre le détail à côté. C'est le seul onglet cliquable.
 * L'onglet est gardé dans l'adresse (`?onglet=donnees`) ; les anciennes adresses de la carte
 * (`?tracer=`, `?couche=iris&zone=`, nouvelle zone depuis les pages Zones et Campagnes) ouvrent
 * l'onglet Prospection.
 */
export default function CarteProspection() {
  const [parametres, setParametres] = useSearchParams()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [tour, setTour] = useState(0)
  const [index, setIndex] = useState<IndexTerritoire | null | undefined>(undefined)
  const [demandeContour, setDemandeContour] = useState<DemandeContour | null>(null)
  // La date passée montrée dans l'onglet Prospection (étape J.11) ; `null` : aujourd'hui.
  const [jour, setJour] = useState<string | null>(null)
  const placement = usePlacementBiens(() => setTour((t) => t + 1))
  const onglet: OngletCarte = ongletDeLAdresse(
    parametres.get(PARAMETRE_ONGLET),
    ONGLETS,
    'prospection',
  )

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireCarte(client), lireZones(client)]).then(([carte, zones]) => {
      if (!actif) return
      if (!carte.ok) setLecture({ phase: 'erreur', message: carte.erreur.message })
      else
        setLecture({
          phase: 'pret',
          donnees: carte.donnees,
          zones: zones.ok ? zones.donnees : [],
          erreurZones: zones.ok ? null : zones.erreur.message,
        })
    })
    return () => {
      actif = false
    }
  }, [tour])

  useEffect(() => {
    let actif = true
    void chargerIndex().then((lu) => {
      if (actif) setIndex(lu)
    })
    return () => {
      actif = false
    }
  }, [])

  const choisirOnglet = useCallback(
    (valeur: OngletCarte) => {
      setJour(null)
      setParametres((actuels) => parametresAvecOnglet(actuels, valeur, 'prospection'), {
        replace: true,
      })
    },
    [setParametres],
  )
  const relire = useCallback(() => setTour((t) => t + 1), [])
  const traitee = useCallback(() => setDemandeContour(null), [])

  const aPlacer = lecture.phase === 'pret' ? lecture.donnees.aPlacer : 0
  const total = lecture.phase === 'pret' ? lecture.donnees.points.length : 0
  const placementEnCours = placement.etat.phase === 'en_cours'

  const enTete = (
    <EnTetePage
      titre="Carte du secteur"
      sousTitre={
        lecture.phase !== 'pret'
          ? undefined
          : jour === null
            ? resumePlacement(total, aPlacer)
            : `Carte au ${formaterDate(jour)}`
      }
      autresActions={
        aPlacer > 0 && jour === null ? (
          <Bouton
            variante="secondaire"
            icone="lieu"
            disabled={placementEnCours}
            onClick={placement.placer}
          >
            {libellePlacer(aPlacer)}
          </Bouton>
        ) : undefined
      }
    >
      <Onglets
        libelle="Vues de la carte"
        forme="soulignee"
        panneau="carte-onglets"
        valeur={onglet}
        onChange={choisirOnglet}
        options={[
          { valeur: 'prospection', libelle: 'Prospection' },
          { valeur: 'donnees', libelle: 'Données et statistiques' },
        ]}
      />
    </EnTetePage>
  )

  return (
    <Page titre="Carte du secteur" large enTete={enTete}>
      {lecture.phase === 'chargement' && <EtatChargement />}
      {lecture.phase === 'erreur' && (
        <Message genre="erreur">La carte n'a pas pu être lue. {lecture.message}</Message>
      )}
      {lecture.phase === 'pret' && (
        <>
          {(jour === null || placementEnCours) && (
            <MessagePlacement placement={placement} aPlacer={aPlacer} />
          )}
          {lecture.erreurZones !== null && (
            <Message genre="erreur">
              Les zones n’ont pas pu être lues. {lecture.erreurZones}
            </Message>
          )}
          <div
            id="carte-onglets"
            role="tabpanel"
            aria-labelledby={`carte-onglets-${onglet}`}
            className="flex min-w-0 flex-col gap-3"
          >
            {onglet === 'prospection' ? (
              <OngletProspection
                donnees={lecture.donnees}
                zones={lecture.zones}
                onRelire={relire}
                demandeContour={demandeContour}
                onDemandeTraitee={traitee}
                onOuvrirDonnees={() => choisirOnglet('donnees')}
                jour={jour}
                onJour={setJour}
              />
            ) : (
              <OngletDonnees
                points={lecture.donnees.points}
                zones={lecture.zones}
                index={index}
                onCreerZone={(demande) => {
                  setDemandeContour(demande)
                  choisirOnglet('prospection')
                }}
              />
            )}
          </div>
        </>
      )}
    </Page>
  )
}
