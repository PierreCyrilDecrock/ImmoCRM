import { useEffect, useState } from 'react'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import Page from '../components/Page'
import {
  JOURS_COMPTE_RENDU,
  lireVendeursSansCompteRendu,
  type VendeurSansCompteRendu,
} from '../features/tableau-de-bord/hygiene'
import { dateDuJour, depuisQuand, ecartJours, formaterDateCourte } from '../lib/dates'
import { accorder } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; vendeurs: VendeurSansCompteRendu[] }

/**
 * Volet Hygiène (étape 3.4) : la liste des vendeurs sans compte rendu récent. Chaque ligne
 * mène à la préparation du compte rendu de son mandat ; une fois l'envoi consigné, le vendeur
 * sort de la liste.
 */
export default function VendeursSansCompteRendu() {
  const aujourdhui = dateDuJour()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    void lireVendeursSansCompteRendu(exigerSupabase()).then((resultat) => {
      if (!actif) return
      setLecture(
        resultat.ok
          ? { phase: 'pret', vendeurs: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [])

  return (
    <Page
      titre="Vendeurs sans compte rendu"
      retour={{ vers: '/plus/tableau-de-bord', libelle: 'Tableau de bord' }}
    >
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">La liste n’a pas pu être lue. {lecture.message}</Message>
      ) : lecture.vendeurs.length === 0 ? (
        <EtatVide icone="succes" titre="Tous vos vendeurs sont à jour">
          Chaque mandat actif a reçu son compte rendu depuis moins de {JOURS_COMPTE_RENDU} jours.
        </EtatVide>
      ) : (
        <>
          <p className="text-sm text-encre-douce">
            {accorder(lecture.vendeurs.length, 'mandat actif', 'mandats actifs')} sans compte rendu
            au vendeur depuis {JOURS_COMPTE_RENDU} jours ou plus, le plus ancien d’abord.
          </p>
          <Liste>
            {lecture.vendeurs.map((v) => (
              <LigneListe
                key={v.mandatId}
                icone="document"
                titre={v.vendeur ?? 'Vendeur non renseigné'}
                detail={v.titre}
                finDetail={`Dernier envoi ou début : ${formaterDateCourte(v.dernierLe, aujourdhui)}`}
                fin={
                  <span className="text-sm font-medium whitespace-nowrap text-alerte">
                    {depuisQuand(ecartJours(v.dernierLe, aujourdhui))}
                  </span>
                }
                vers={`/plus/mandats/${v.mandatId}/compte-rendu`}
              />
            ))}
          </Liste>
        </>
      )}
    </Page>
  )
}
