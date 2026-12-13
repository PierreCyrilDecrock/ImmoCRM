import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import Page from '../components/Page'
import FenetreAnnonce from '../features/campagnes/FenetreAnnonce'
import RegleDemarchage from '../features/campagnes/RegleDemarchage'
import {
  etatAnnonce,
  libelleReponsePige,
  lireAnnonces,
  ordonnerAnnonces,
  phraseSuiviAnnonce,
  REPONSES_PIGE,
  titreAnnonce,
  type AnnoncePige,
  type EtatAnnonce,
} from '../features/campagnes/campagnes'
import { useOptionsCampagnes } from '../features/campagnes/lecture-campagnes'
import { useZones } from '../features/zones/lecture-zones'
import { dateDuJour } from '../lib/dates'
import { formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; annonces: AnnoncePige[] }

const SECTIONS: readonly { etats: EtatAnnonce[]; titre: string }[] = [
  { etats: ['a_rappeler'], titre: 'À rappeler' },
  { etats: ['a_appeler'], titre: 'Pas encore appelées' },
  { etats: ['rappel_prevu', 'en_cours'], titre: 'En cours' },
  { etats: ['close'], titre: 'Closes' },
]

/**
 * Prospection → Pige : les annonces de particuliers saisies à la main, les rappels dus en
 * tête. Chaque annonce dit son prix, sa réponse et son suivi d'appels ; elle s'ouvre pour
 * appeler (dans le respect du consentement) et noter la réponse.
 */
export default function Pige() {
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  const zones = useZones().lecture
  const campagnes = useOptionsCampagnes().filter((c) => c.type === 'pige')
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [creation, setCreation] = useState(false)

  useEffect(() => {
    let actif = true
    void lireAnnonces(exigerSupabase()).then((resultat) => {
      if (!actif) return
      setLecture(
        resultat.ok
          ? { phase: 'pret', annonces: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [])

  const listeZones = zones.phase === 'pret' ? zones.zones : []
  const annonces = lecture.phase === 'pret' ? ordonnerAnnonces(lecture.annonces, aujourdhui) : []

  return (
    <Page
      titre="Pige"
      retour={{ vers: '/plus/prospection', libelle: 'Prospection' }}
      actions={
        lecture.phase === 'pret' && (
          <Bouton variante="secondaire" icone="ajouter" onClick={() => setCreation(true)}>
            Nouvelle annonce
          </Bouton>
        )
      }
    >
      <RegleDemarchage />
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les annonces n’ont pas pu être lues. {lecture.message}</Message>
      ) : annonces.length === 0 ? (
        <EtatVide
          icone="telephone"
          titre="Aucune annonce pour l’instant"
          action={
            <Bouton icone="ajouter" onClick={() => setCreation(true)}>
              Nouvelle annonce
            </Bouton>
          }
        >
          Notez ici chaque annonce de particulier repérée : adresse, prix, lien. Rien n’est collecté
          automatiquement.
        </EtatVide>
      ) : (
        SECTIONS.map((section) => {
          const dedans = annonces.filter((a) => section.etats.includes(etatAnnonce(a, aujourdhui)))
          if (dedans.length === 0) return null
          return (
            <section key={section.titre} className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold text-encre">
                {section.titre}
                <span className="ml-2 text-base font-normal text-encre-douce tabular-nums">
                  {dedans.length}
                </span>
              </h2>
              <Liste>
                {dedans.map((annonce) => {
                  const zone = listeZones.find((z) => z.id === annonce.zone_id)
                  const genre =
                    REPONSES_PIGE.find((r) => r.valeur === annonce.reponse)?.genre ?? 'neutre'
                  const titre = titreAnnonce(annonce, zone?.nom ?? null)
                  return (
                    <LigneListe
                      key={annonce.id}
                      icone="biens"
                      titre={titre}
                      titreSurDeuxLignes
                      titreFiche={titre}
                      finTitre={
                        annonce.reponse === '' ? undefined : (
                          <Etiquette genre={genre}>{libelleReponsePige(annonce.reponse)}</Etiquette>
                        )
                      }
                      detail={
                        <>
                          {annonce.prix !== null && (
                            <span className="text-encre tabular-nums">
                              {formaterPrix(annonce.prix)}
                              {' · '}
                            </span>
                          )}
                          <span
                            className={
                              etatAnnonce(annonce, aujourdhui) === 'a_rappeler' &&
                              annonce.rappel_le !== null &&
                              annonce.rappel_le < aujourdhui
                                ? 'text-danger'
                                : ''
                            }
                          >
                            {phraseSuiviAnnonce(annonce, aujourdhui)}
                          </span>
                        </>
                      }
                      sousDetail={annonce.ville === '' ? undefined : annonce.ville}
                      vers={`/plus/prospection/pige/${annonce.id}`}
                    />
                  )
                })}
              </Liste>
            </section>
          )
        })
      )}
      <FenetreAnnonce
        ouverte={creation}
        onFermer={() => setCreation(false)}
        zones={listeZones}
        campagnes={campagnes}
        campagneInitiale={campagnes[0]?.valeur ?? ''}
        onEnregistree={(annonce) => {
          setCreation(false)
          navigate(`/plus/prospection/pige/${annonce.id}`)
        }}
      />
    </Page>
  )
}
