import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Message from '../components/Message'
import {
  JOURS_COMPTE_RENDU,
  lireVendeursSansCompteRendu,
  type VendeurSansCompteRendu,
} from '../features/tableau-de-bord/hygiene'
import PageIndicateur, {
  LigneDossier,
  ListeDossiers,
} from '../features/tableau-de-bord/PageIndicateur'
import { lirePeriode } from '../features/tableau-de-bord/pilotage'
import { dateDuJour, depuisQuand, ecartJours, formaterDateCourte } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; vendeurs: VendeurSansCompteRendu[] }

/**
 * Onglet Hygiène (étape 3.4 ; nouvelle interface, étape H.15, maquette t02) : les vendeurs
 * sans compte rendu depuis quinze jours, le plus ancien d'abord. Un cas des dossiers d'un
 * indicateur : chaque ligne ouvre directement le compte rendu à envoyer ; une fois l'envoi
 * consigné, le vendeur sort de la liste.
 */
export default function VendeursSansCompteRendu() {
  const aujourdhui = dateDuJour()
  const [parametres] = useSearchParams()
  const periode = lirePeriode(parametres.get('periode'))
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
    <PageIndicateur
      onglet="hygiene"
      periode={periode}
      titre={`Vendeurs sans compte rendu depuis ${JOURS_COMPTE_RENDU} jours`}
      nombre={lecture.phase === 'pret' ? lecture.vendeurs.length : undefined}
      sousTitre="Doit tendre vers zéro. Chaque ligne ouvre directement le compte rendu à envoyer."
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
        <ListeDossiers>
          {lecture.vendeurs.map((v) => (
            <LigneDossier
              key={v.mandatId}
              personne={v.vendeur}
              titre={`${v.vendeur ?? 'Vendeur non renseigné'} · ${v.titre}`}
              detail={`Dernier envoi ou début du mandat le ${formaterDateCourte(v.dernierLe, aujourdhui)} · ${depuisQuand(ecartJours(v.dernierLe, aujourdhui))}`}
              vers={`/mandats/${v.mandatId}/compte-rendu`}
              geste="Préparer le compte rendu"
              icone="document"
            />
          ))}
        </ListeDossiers>
      )}
    </PageIndicateur>
  )
}
