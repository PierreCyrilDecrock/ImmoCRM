import { useEffect, useRef, useState } from 'react'
import BarreEnregistrement from '../../components/BarreEnregistrement'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixSegmente from '../../components/ChoixSegmente'
import ConfirmationDepart from '../../components/ConfirmationDepart'
import EtatChargement from '../../components/EtatChargement'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import { libelleVersion, VERSION } from '../../lib/version'
import {
  phraseBarreReglages,
  phrasePerteReglages,
  validerAutomatisations,
} from '../automatisations/regles'
import { seDeconnecter } from '../connexion/deconnexion'
import { useSession } from '../connexion/session-contexte'
import { DUREES_INACTIVITE, dureeLisible } from '../hygiene/fiches-inactives'
import {
  CHAMP_MENTION_AGENT,
  enregistrerReglages,
  lireReglages,
  LONGUEUR_MAX_MENTION_AGENT,
  LONGUEUR_MAX_NOM_AFFICHE,
  validerMentionAgent,
  validerNomAffiche,
  type Reglages,
} from './reglages'
import { reglagesGeneraux, versSaisieGenerale, type SaisieGenerale } from './reglages-generaux'

/** Le compte connecté, la version et la déconnexion (venus de l'ancienne page « Plus », H.2). */
function CarteCompte() {
  const { session } = useSession()
  const [deconnexion, setDeconnexion] = useState(false)
  const courriel = session?.user.email

  function deconnecter() {
    setDeconnexion(true)
    // En cas de succès, l'écran de connexion remplace l'application.
    void seDeconnecter().finally(() => setDeconnexion(false))
  }

  return (
    <Carte titre="Compte">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1 text-sm text-encre-douce">
          <p>{libelleVersion(VERSION)}</p>
          {courriel !== undefined && <p className="break-words">Connecté : {courriel}</p>}
        </div>
        <div>
          <Bouton variante="secondaire" disabled={deconnexion} onClick={deconnecter}>
            {deconnexion ? 'Déconnexion…' : 'Se déconnecter'}
          </Bouton>
        </div>
      </div>
    </Carte>
  )
}

/**
 * Réglages → onglet Général (étape H.17) : votre nom, la mention du statut d'agent commercial
 * (obligatoire dans les annonces ; « L'ajouter », sur la fiche d'un mandat, y mène avec
 * `?champ=mention` : le curseur se place dans le champ), la marge acceptée au-dessus du budget
 * d'un acquéreur, le délai des fiches inactives, puis le compte. Une seule barre
 * d'enregistrement, qui apparaît dès qu'une valeur change ; quitter sans enregistrer demande
 * confirmation.
 */
export default function OngletGeneral({ versMention }: { versMention: boolean }) {
  const { notifier } = useNotifications()
  const [enregistres, setEnregistres] = useState<Reglages | null>(null)
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [saisie, setSaisie] = useState<SaisieGenerale>({
    nom: '',
    mention: '',
    marge: '',
    mois: '36',
  })
  const [erreurs, setErreurs] = useState<Partial<Record<keyof SaisieGenerale, string>>>({})
  const [envoi, setEnvoi] = useState(false)
  const zoneMention = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (resultat.ok) {
        setEnregistres(resultat.donnees)
        setSaisie(versSaisieGenerale(resultat.donnees))
      } else setErreurLecture(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [])

  // « L'ajouter » : la mention est amenée à l'écran une fois la page lue.
  const prete = enregistres !== null
  useEffect(() => {
    if (prete && versMention) zoneMention.current?.scrollIntoView({ block: 'center' })
  }, [prete, versMention])

  const modifications =
    enregistres === null
      ? 0
      : (Object.keys(saisie) as (keyof SaisieGenerale)[]).filter(
          (cle) => saisie[cle].trim() !== versSaisieGenerale(enregistres)[cle].trim(),
        ).length

  function changer(valeurs: Partial<SaisieGenerale>) {
    setSaisie((actuelle) => ({ ...actuelle, ...valeurs }))
  }

  function annuler() {
    if (enregistres === null) return
    setSaisie(versSaisieGenerale(enregistres))
    setErreurs({})
  }

  async function enregistrer() {
    if (enregistres === null) return
    const trouvees: Partial<Record<keyof SaisieGenerale, string>> = {}
    const erreurNom = validerNomAffiche(saisie.nom)
    if (erreurNom !== null) trouvees.nom = erreurNom
    const erreurMention = validerMentionAgent(saisie.mention)
    if (erreurMention !== null) trouvees.mention = erreurMention
    const { automatisations, mois } = reglagesGeneraux(enregistres, saisie)
    const erreurMarge = validerAutomatisations(automatisations).rapprochement?.marge
    if (erreurMarge !== undefined) trouvees.marge = erreurMarge
    setErreurs(trouvees)
    if (Object.keys(trouvees).length > 0) return
    setEnvoi(true)
    const resultat = await enregistrerReglages(exigerSupabase(), {
      nom_affiche: saisie.nom,
      mention_agent_commercial: saisie.mention,
      automatisations,
      inactives_mois: mois,
    })
    setEnvoi(false)
    if (resultat.ok) {
      setEnregistres(resultat.donnees)
      setSaisie(versSaisieGenerale(resultat.donnees))
      notifier('succes', 'Réglages enregistrés')
    } else {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
    }
  }

  if (erreurLecture !== null) {
    return <Message genre="erreur">Les réglages n'ont pas pu être lus. {erreurLecture}</Message>
  }
  if (enregistres === null) return <EtatChargement />

  const barre = phraseBarreReglages(modifications)
  return (
    <>
      <Carte titre="Vous">
        <div className="flex flex-col gap-4">
          <ChampSaisie
            libelle="Votre nom"
            aide="Pour le salut d'Aujourd'hui, tel qu'il apparaîtra dans l'application."
            erreur={erreurs.nom}
            value={saisie.nom}
            onChange={(evenement) => changer({ nom: evenement.target.value })}
            maxLength={LONGUEUR_MAX_NOM_AFFICHE}
            autoComplete="name"
            autoCapitalize="words"
          />
          <div ref={zoneMention}>
            <ChampTexteLong
              libelle="Mention de votre statut d'agent commercial"
              aide="Obligatoire dans vos annonces : par exemple « Agent commercial immobilier indépendant, immatriculé au RSAC de … sous le n° …, mandataire du réseau … ». Sans elle, aucune annonce ne peut être dite prête."
              erreur={erreurs.mention}
              rows={3}
              autoFocus={versMention}
              name={CHAMP_MENTION_AGENT}
              value={saisie.mention}
              onChange={(evenement) => changer({ mention: evenement.target.value })}
              maxLength={LONGUEUR_MAX_MENTION_AGENT}
            />
          </div>
        </div>
      </Carte>

      <Carte titre="Préférences">
        <div className="flex flex-col gap-4">
          <div className="md:max-w-xs">
            <ChampSaisie
              libelle="Marge acceptée au-dessus du budget d'un acquéreur (%)"
              aide="Un bien un peu plus cher que le budget reste proposé. Vaut pour les acquéreurs correspondants, au rapprochement."
              erreur={erreurs.marge}
              type="number"
              inputMode="numeric"
              min={0}
              max={30}
              step={1}
              value={saisie.marge}
              onChange={(evenement) => changer({ marge: evenement.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-base font-semibold text-encre">
              Fiches inactives : sans échange depuis
            </h3>
            <ChoixSegmente
              libelle="Fiches inactives : sans échange depuis"
              options={DUREES_INACTIVITE}
              valeur={dureeLisible(Number(saisie.mois))}
              onChange={(mois) => changer({ mois })}
            />
            <p className="text-sm text-encre-douce">
              Une fiche sans échange depuis cette durée est proposée au tri trimestriel. Le repère
              de la CNIL pour un prospect est de 3 ans.
            </p>
          </div>
        </div>
      </Carte>

      <CarteCompte />

      {barre !== null && (
        <BarreEnregistrement
          texte={barre}
          envoi={envoi}
          onAnnuler={annuler}
          onEnregistrer={() => void enregistrer()}
        />
      )}
      <ConfirmationDepart
        actif={modifications > 0}
        explication={phrasePerteReglages(modifications)}
      />
    </>
  )
}
