import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import LienBouton from '../../components/LienBouton'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { copierTexte } from '../../lib/presse-papiers'
import { exigerSupabase, urlSupabase } from '../../lib/supabase'
import { formaterMoment } from '../sauvegarde/rappel-export'
import {
  adresseDuSite,
  adresseFlux,
  adresseWebcal,
  couperFluxAgenda,
  fluxActif,
  lireFluxAgenda,
  regenererJetonAgenda,
  SENS_UNIQUE,
  type FluxAgenda,
} from './agenda'

type Confirmation = 'regenerer' | 'couper' | null

/**
 * Réglages → Agenda du téléphone (étape 2.9) : le lien secret du flux d'agenda auquel le
 * téléphone s'abonne une fois, pour voir tous les rendez-vous à venir. Créer, copier,
 * s'abonner sur cet appareil, régénérer (l'ancien lien cesse de fonctionner) ou couper.
 */
export default function CarteAgenda() {
  const { notifier } = useNotifications()
  const [flux, setFlux] = useState<FluxAgenda | null>(null)
  const [chargement, setChargement] = useState(true)
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation>(null)

  useEffect(() => {
    let actif = true
    void lireFluxAgenda(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (resultat.ok) setFlux(resultat.donnees)
      else setErreurLecture(resultat.erreur.message)
      setChargement(false)
    })
    return () => {
      actif = false
    }
  }, [])

  const adresse =
    fluxActif(flux) && urlSupabase !== null ? adresseFlux(urlSupabase, flux.jeton) : null

  async function creer() {
    setEnvoi(true)
    const site = adresseDuSite(window.location.origin, import.meta.env.BASE_URL)
    const resultat = await regenererJetonAgenda(exigerSupabase(), site)
    setEnvoi(false)
    setConfirmation(null)
    if (!resultat.ok) {
      notifier('erreur', `Le lien n’a pas pu être créé. ${resultat.erreur.message}`)
      return
    }
    const remplace = fluxActif(flux)
    setFlux(resultat.donnees)
    notifier(
      'succes',
      remplace
        ? 'Nouveau lien créé : l’ancien ne fonctionne plus. Abonnez de nouveau vos agendas.'
        : 'Lien d’agenda créé : abonnez-y votre téléphone.',
    )
  }

  async function couper() {
    setEnvoi(true)
    const resultat = await couperFluxAgenda(exigerSupabase())
    setEnvoi(false)
    setConfirmation(null)
    if (!resultat.ok) {
      notifier('erreur', `Le flux n’a pas pu être coupé. ${resultat.erreur.message}`)
      return
    }
    setFlux(resultat.donnees)
    notifier('succes', 'Flux d’agenda coupé : plus aucun lien ne fonctionne.')
  }

  async function copier() {
    if (adresse === null) return
    if (await copierTexte(adresse)) notifier('succes', 'Lien copié')
    else {
      notifier(
        'erreur',
        'Le navigateur a refusé la copie. Sélectionnez le lien en le touchant longuement (ou à la souris), puis copiez-le.',
      )
    }
  }

  return (
    <Carte titre="Agenda du téléphone">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-encre-douce">
          Abonnez l’agenda de votre téléphone (ou de votre ordinateur) à vos rendez-vous : il les
          affiche tous, et se met à jour de lui-même. Le flux ne contient que le titre, l’heure, la
          durée, l’adresse et le lien vers la fiche : ni motif, ni téléphone, ni note.
        </p>
        <Message genre="info">{SENS_UNIQUE}</Message>

        {chargement ? (
          <EtatChargement />
        ) : erreurLecture !== null ? (
          <Message genre="erreur">Le lien d’agenda n’a pas pu être lu. {erreurLecture}</Message>
        ) : adresse === null ? (
          <div className="md:self-start">
            <Bouton icone="calendrier" pleineLargeur disabled={envoi} onClick={() => void creer()}>
              {envoi ? 'Création…' : 'Créer mon lien d’agenda'}
            </Bouton>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-encre" id="lien-agenda">
                Votre lien d’abonnement
              </p>
              <p
                aria-labelledby="lien-agenda"
                className="rounded-lg bg-creux p-3 font-mono text-sm break-all text-encre select-all"
              >
                {adresse}
              </p>
              <p className="text-sm text-encre-douce">
                Il donne accès à vos rendez-vous à qui le connaît : ne le partagez pas. En cas de
                doute, régénérez-le.
              </p>
            </div>
            <div className="flex flex-col gap-1">
              {flux?.jeton_cree_le != null && (
                <p className="text-sm text-encre">
                  <span className="font-semibold">Créé : </span>
                  {formaterMoment(flux.jeton_cree_le)}
                </p>
              )}
              <p className="text-sm text-encre">
                <span className="font-semibold">Dernière lecture par un agenda : </span>
                {flux?.derniere_lecture_le != null
                  ? formaterMoment(flux.derniere_lecture_le)
                  : 'aucune pour l’instant'}
              </p>
            </div>
            <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
              <LienBouton icone="calendrier" variante="principal" href={adresseWebcal(adresse)}>
                S’abonner sur cet appareil
              </LienBouton>
              <Bouton variante="secondaire" icone="copier" onClick={() => void copier()}>
                Copier le lien
              </Bouton>
              <Bouton
                variante="sobre"
                icone="retablir"
                disabled={envoi}
                onClick={() => setConfirmation('regenerer')}
              >
                Régénérer le lien…
              </Bouton>
              <Bouton variante="sobre" disabled={envoi} onClick={() => setConfirmation('couper')}>
                Couper le flux…
              </Bouton>
            </div>
            <p className="text-sm text-encre-douce">
              iPhone et Mac : « S’abonner sur cet appareil ». Android : abonnez Google Agenda depuis
              un ordinateur avec « Copier le lien ». Pas à pas : guide utilisateur, rubrique «
              Agenda du téléphone ». Google Agenda relit le flux quelques fois par jour seulement ;
              Calendrier, à la fréquence choisie dans les réglages du téléphone.
            </p>
          </>
        )}
      </div>

      <FenetreModale
        ouverte={confirmation !== null}
        titre={confirmation === 'couper' ? 'Couper le flux d’agenda ?' : 'Régénérer le lien ?'}
        onFermer={() => setConfirmation(null)}
        feuille
        pied={
          <>
            <Bouton
              variante="danger"
              pleineLargeur
              disabled={envoi}
              onClick={() => void (confirmation === 'couper' ? couper() : creer())}
            >
              {confirmation === 'couper' ? 'Couper le flux' : 'Régénérer le lien'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setConfirmation(null)}>
              Garder le lien actuel
            </Bouton>
          </>
        }
      >
        <p className="text-base text-encre">
          {confirmation === 'couper'
            ? 'Le lien actuel cessera aussitôt de fonctionner : les agendas abonnés ne recevront plus vos rendez-vous. Vous pourrez créer un nouveau lien plus tard.'
            : 'Un nouveau lien remplace l’actuel, qui cessera aussitôt de fonctionner. Il faudra abonner de nouveau chaque agenda (téléphone, ordinateur) avec le nouveau lien.'}
        </p>
      </FenetreModale>
    </Carte>
  )
}
