import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import ChampChoix from '../../components/ChampChoix'
import EtatChargement from '../../components/EtatChargement'
import Interrupteur from '../../components/Interrupteur'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase, urlSupabase } from '../../lib/supabase'
import { adresseDuSite } from '../agenda/agenda'
import { formaterMoment } from '../sauvegarde/rappel-export'
import { courrielMatin, type ResumeMatin } from './courriel-matin'
import {
  demanderEssaiRappel,
  enregistrerRappelMatin,
  etatRappel,
  heureChoisie,
  HEURES_RAPPEL,
  lireRappelMatin,
  type RappelMatin,
} from './rappel-matin'

/** Un exemple de résumé, pour l'aperçu : des nombres inventés, aucune fiche lue. */
function exempleResume(): ResumeMatin {
  return {
    adresse_site: adresseDuSite(window.location.origin, import.meta.env.BASE_URL),
    jour: dateDuJour(),
    essai: false,
    rendez_vous: [
      { heure: '09:30', categorie: 'visite', duree: 45 },
      { heure: '14:00', categorie: 'estimation', duree: 60 },
    ],
    relances: 5,
    taches: 3,
    alertes_urgentes: 1,
  }
}

/**
 * Réglages → Rappel du matin (étape 4.6) : un courriel chaque matin, à l'heure choisie, qui
 * résume l'écran Aujourd'hui (rendez-vous, relances, alertes urgentes) sans aucun détail
 * confidentiel, avec un lien vers l'application. L'envoi demande une clé du service Resend,
 * rangée dans les secrets de Supabase : guide docs/rappel-matin.md.
 */
export default function CarteRappelMatin() {
  const { notifier } = useNotifications()
  const [rappel, setRappel] = useState<RappelMatin | null>(null)
  const [chargement, setChargement] = useState(true)
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [apercu, setApercu] = useState(false)

  useEffect(() => {
    let actif = true
    void lireRappelMatin(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (resultat.ok) setRappel(resultat.donnees)
      else setErreurLecture(resultat.erreur.message)
      setChargement(false)
    })
    return () => {
      actif = false
    }
  }, [])

  const heure = heureChoisie(rappel?.heure)
  const adresseSite = adresseDuSite(window.location.origin, import.meta.env.BASE_URL)
  const etat = etatRappel(rappel)

  async function enregistrer(valeurs: { actif: boolean; heure: string }) {
    if (urlSupabase === null) return
    setEnvoi(true)
    const resultat = await enregistrerRappelMatin(exigerSupabase(), {
      ...valeurs,
      adresseSite,
      urlSupabase,
    })
    setEnvoi(false)
    if (!resultat.ok) {
      notifier('erreur', `Le réglage n’a pas pu être enregistré. ${resultat.erreur.message}`)
      return
    }
    setRappel(resultat.donnees)
    const libelle = HEURES_RAPPEL.find((h) => h.valeur === valeurs.heure)?.libelle ?? ''
    notifier(
      'succes',
      valeurs.actif
        ? `Rappel du matin activé, chaque jour à ${libelle}.`
        : 'Rappel du matin coupé.',
    )
  }

  async function essayer() {
    if (urlSupabase === null) return
    setEnvoi(true)
    const resultat = await demanderEssaiRappel(exigerSupabase(), {
      heure,
      adresseSite,
      urlSupabase,
    })
    setEnvoi(false)
    if (!resultat.ok) {
      notifier('erreur', `L’essai n’a pas pu être demandé. ${resultat.erreur.message}`)
      return
    }
    setRappel(resultat.donnees)
    notifier('succes', 'Essai demandé : le courriel part dans les 5 minutes.')
  }

  async function actualiser() {
    const resultat = await lireRappelMatin(exigerSupabase())
    if (resultat.ok) setRappel(resultat.donnees)
  }

  const exemple = apercu ? courrielMatin(exempleResume()) : null

  return (
    <Carte titre="Rappel du matin">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-encre-douce">
          Un courriel chaque matin, à l’adresse de connexion, qui résume l’écran Aujourd’hui :
          l’heure et le genre des rendez-vous, le nombre de relances et de tâches, les alertes
          urgentes, et un lien vers l’application. Aucun nom, aucune adresse, aucune note : une
          messagerie lue par d’autres n’apprend rien de vos clients.
        </p>

        {chargement ? (
          <EtatChargement />
        ) : erreurLecture !== null ? (
          <Message genre="erreur">Le réglage n’a pas pu être lu. {erreurLecture}</Message>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-base font-semibold text-encre">Recevoir le rappel du matin</p>
              <Interrupteur
                libelle="Recevoir le rappel du matin"
                actif={rappel?.actif ?? false}
                disabled={envoi}
                onChange={(actif) => void enregistrer({ actif, heure })}
              />
            </div>
            <div className="md:max-w-xs">
              <ChampChoix
                libelle="Heure d’envoi"
                aide="Heure de Paris. Le courriel part dans le quart d’heure qui suit."
                options={HEURES_RAPPEL}
                value={heure}
                disabled={envoi}
                onChange={(evenement) =>
                  void enregistrer({ actif: rappel?.actif ?? false, heure: evenement.target.value })
                }
              />
            </div>

            {etat.genre === 'essai_en_attente' && (
              <Message genre="info">
                Essai demandé : le courriel part dans les 5 minutes. Actualisez ensuite pour voir le
                résultat.
              </Message>
            )}
            {etat.genre === 'parti' && (
              <p className="text-sm text-encre">
                <span className="font-semibold">Dernier envoi : </span>
                {formaterMoment(etat.le)}
              </p>
            )}
            {etat.genre === 'echec' && (
              <Message genre="erreur">
                Le dernier envoi ({formaterMoment(etat.le)}) a échoué. {etat.message}
              </Message>
            )}

            <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
              <Bouton
                variante="secondaire"
                icone="courriel"
                disabled={envoi || etat.genre === 'essai_en_attente'}
                onClick={() => void essayer()}
              >
                Envoyer un essai
              </Bouton>
              {etat.genre === 'essai_en_attente' && (
                <Bouton variante="sobre" icone="retablir" onClick={() => void actualiser()}>
                  Actualiser
                </Bouton>
              )}
              <Bouton variante="sobre" onClick={() => setApercu((ouvert) => !ouvert)}>
                {apercu ? 'Masquer l’exemple' : 'Voir un exemple'}
              </Bouton>
            </div>

            {exemple !== null && (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-encre">Objet : {exemple.objet}</p>
                <pre className="rounded-lg bg-creux p-3 font-sans text-sm whitespace-pre-wrap text-encre">
                  {exemple.texte}
                </pre>
              </div>
            )}

            <p className="text-sm text-encre-douce">
              L’envoi passe par le service Resend : une clé à créer une fois et à ranger dans les
              secrets de Supabase, jamais dans l’application. Pas à pas : guide « Rappel du matin »
              (docs/rappel-matin.md).
            </p>
          </>
        )}
      </div>
    </Carte>
  )
}
