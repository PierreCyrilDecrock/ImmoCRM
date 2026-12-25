import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Message from '../components/Message'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import AnnoncesRetirees from '../features/campagnes/AnnoncesRetirees'
import FenetreAnnonce from '../features/campagnes/FenetreAnnonce'
import LigneAnnonce from '../features/campagnes/LigneAnnonce'
import {
  lireAnnonces,
  lireVendeursAnnonces,
  ordonnerAnnonces,
  REGLE_PIGE,
  type AnnoncePige,
} from '../features/campagnes/campagnes'
import { useOptionsCampagnes } from '../features/campagnes/lecture-campagnes'
import {
  ONGLETS_PIGE,
  ongletDeLAnnonce,
  ongletPigeParDefaut,
  type OngletPige,
} from '../features/campagnes/liste-pige'
import type { Contact } from '../features/contacts/contacts'
import { useZones } from '../features/zones/lecture-zones'
import { dateDuJour } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; annonces: AnnoncePige[]; vendeurs: Map<string, Contact> }

const VIDE: Record<OngletPige, string> = {
  a_appeler: 'Toutes les annonces ont été appelées.',
  a_rappeler: 'Aucun rappel dû aujourd’hui.',
  en_cours: 'Aucune annonce en cours de suivi.',
  closes: 'Aucune annonce close.',
}

/**
 * Prospection → Pige (étape H.14, maquette r07) : les annonces de particuliers notées à la
 * main, en quatre onglets dans l'adresse (Pas encore appelées, À rappeler, En cours, Closes) ;
 * sans onglet choisi, les rappels dus s'ouvrent d'abord s'il y en a. Chaque ligne dit le
 * bien, le site, le jour où elle a été notée et le refus de démarchage ; « Ouvrir
 * l'annonce » et « Appeler » quand l'appel est permis. La règle du démarchage est rappelée
 * en pied de page.
 */
export default function Pige() {
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  const zones = useZones().lecture
  const campagnes = useOptionsCampagnes().filter((c) => c.type === 'pige')
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [creation, setCreation] = useState(false)
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void lireAnnonces(client).then(async (resultat) => {
      if (!actif) return
      if (!resultat.ok) {
        setLecture({ phase: 'erreur', message: resultat.erreur.message })
        return
      }
      // Sans les fiches des vendeurs, les lignes restent lisibles (sans Appeler).
      const vendeurs = await lireVendeursAnnonces(client, resultat.donnees)
      if (!actif) return
      setLecture({
        phase: 'pret',
        annonces: resultat.donnees,
        vendeurs: vendeurs.ok ? vendeurs.donnees : new Map(),
      })
    })
    return () => {
      actif = false
    }
  }, [tour])

  const listeZones = zones.phase === 'pret' ? zones.zones : []
  const annonces = lecture.phase === 'pret' ? ordonnerAnnonces(lecture.annonces, aujourdhui) : []
  const parOnglet = (onglet: OngletPige) =>
    annonces.filter((a) => ongletDeLAnnonce(a, aujourdhui) === onglet)
  const aRappeler = parOnglet('a_rappeler')
  const enRetard = aRappeler.some((a) => a.rappel_le !== null && a.rappel_le < aujourdhui)

  return (
    <Page
      titre="Pige"
      enTete={
        <EnTetePage
          titre="Pige"
          action={
            lecture.phase === 'pret' ? (
              <Bouton icone="ajouter" onClick={() => setCreation(true)}>
                Noter une annonce
              </Bouton>
            ) : undefined
          }
        />
      }
    >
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
              Noter une annonce
            </Bouton>
          }
        >
          Notez ici chaque annonce de particulier repérée : adresse, prix, lien. Rien n’est collecté
          automatiquement.
        </EtatVide>
      ) : (
        <OngletsPage
          libelle="Annonces de la pige"
          id="pige-onglet"
          defaut={ongletPigeParDefaut(aRappeler.length)}
          options={ONGLETS_PIGE.map((o) => ({
            ...o,
            compteur:
              o.valeur === 'a_appeler' || o.valeur === 'a_rappeler'
                ? parOnglet(o.valeur).length
                : undefined,
            retard: o.valeur === 'a_rappeler' && enRetard,
          }))}
        >
          {(onglet) => {
            const lignes = parOnglet(onglet)
            return lignes.length === 0 ? (
              <p className="rounded-2xl bg-surface p-4 text-base text-encre-douce ring-1 ring-bord">
                {VIDE[onglet]}
              </p>
            ) : (
              <ul
                aria-label={ONGLETS_PIGE.find((o) => o.valeur === onglet)?.libelle}
                className="flex flex-col divide-y divide-bord overflow-hidden rounded-2xl bg-surface ring-1 ring-bord"
              >
                {lignes.map((annonce) => (
                  <LigneAnnonce
                    key={annonce.id}
                    annonce={annonce}
                    vendeur={
                      annonce.contact_id === null
                        ? null
                        : (lecture.vendeurs.get(annonce.contact_id) ?? null)
                    }
                    nomZone={listeZones.find((z) => z.id === annonce.zone_id)?.nom ?? null}
                    aujourdhui={aujourdhui}
                    avecSuivi={onglet !== 'a_appeler'}
                  />
                ))}
              </ul>
            )
          }}
        </OngletsPage>
      )}
      {lecture.phase === 'pret' && <AnnoncesRetirees onRestauree={() => setTour((t) => t + 1)} />}
      <p className="text-sm text-encre-douce">
        <span className="font-semibold text-encre">Règle du démarchage : </span>
        {REGLE_PIGE} La fiche de l’annonce exige le motif avant d’enregistrer un appel sans accord.
      </p>
      <FenetreAnnonce
        ouverte={creation}
        onFermer={() => setCreation(false)}
        zones={listeZones}
        campagnes={campagnes}
        campagneInitiale={campagnes[0]?.valeur ?? ''}
        onEnregistree={(annonce) => {
          setCreation(false)
          navigate(`/pige/${annonce.id}`)
        }}
      />
    </Page>
  )
}
