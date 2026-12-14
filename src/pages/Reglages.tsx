import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampSaisie from '../components/ChampSaisie'
import ChampTexteLong from '../components/ChampTexteLong'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import Liste from '../components/Liste'
import LigneListe from '../components/LigneListe'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  CHAMP_MENTION_AGENT,
  enregistrerReglages,
  lireDatesSauvegarde,
  lireReglages,
  LONGUEUR_MAX_MENTION_AGENT,
  LONGUEUR_MAX_NOM_AFFICHE,
  noterExport,
  validerMentionAgent,
  validerNomAffiche,
  type DatesSauvegarde,
} from '../features/reglages/reglages'
import {
  assemblerExport,
  LIBELLES_TABLES,
  lireToutesLesDonnees,
  nombreDeLignes,
  nomFichierExport,
  type Avancement,
} from '../features/sauvegarde/export-complet'
import {
  ancienneteExport,
  exportARappeler,
  formaterMoment,
  joursDepuisExport,
} from '../features/sauvegarde/rappel-export'
import FenetreViderTest from '../features/reglages/FenetreViderTest'
import CarteAgenda from '../features/agenda/CarteAgenda'
import { seDeconnecter } from '../features/connexion/deconnexion'
import { useSession } from '../features/connexion/session-contexte'
import CarteUsageSupabase from '../features/reglages/CarteUsageSupabase'
import CarteModelesChecklists from '../features/checklists/CarteModelesChecklists'
import {
  JEU_ACTIVITE_SIMULEE,
  NOMBRE_BIENS_SIMULES,
  NOMBRE_CONTACTS_SIMULES,
} from '../lib/activite-simulee'
import { controlerAccesAnonyme, type BilanAccesAnonyme } from '../lib/controle-acces-anonyme'
import { TABLES } from '../lib/donnees'
import {
  insererDonneesFictives,
  JEU_AUJOURDHUI_CHARGE,
  JEUX_FICTIFS,
  NOMBRE_BIENS_FICTIFS,
  NOMBRE_CONTACTS_FICTIFS,
  NOMBRE_TACHES_FICTIVES,
  personnesFictives,
} from '../lib/donnees-fictives'
import { dateDuJour } from '../lib/dates'
import { accorder, formaterNombre } from '../lib/nombres'
import { creerClientAnonyme, environnement, exigerSupabase } from '../lib/supabase'
import { telechargerJson } from '../lib/telechargement'
import { VERSION } from '../lib/version'

/** Dit, de façon impossible à manquer, sur quel projet Supabase l'application est branchée. */
function CarteProjet() {
  const test = environnement === 'test'
  return (
    <Carte titre="Projet connecté">
      <div className="flex flex-col items-start gap-3">
        <span
          className={`rounded-xl px-4 py-2 text-2xl font-extrabold tracking-widest ring-2 ring-inset ${
            test
              ? 'bg-alerte-doux text-alerte ring-alerte'
              : 'bg-succes-doux text-succes ring-succes'
          }`}
        >
          {test ? 'TEST' : 'RÉEL'}
        </span>
        <p className="text-sm text-encre-douce">
          {test
            ? "L'application est branchée sur le projet de test. N'y saisissez que des données fictives : aucune vraie fiche client."
            : "L'application est branchée sur le projet réel : ce que vous saisissez ici, ce sont vos vraies fiches."}
        </p>
      </div>
    </Carte>
  )
}

/** Une date de sauvegarde : le moment et son ancienneté, ou ce qu'il faut savoir sans elle. */
function LigneDate({
  libelle,
  date,
  absente,
}: {
  libelle: string
  date: string | null
  absente: string
}) {
  const jours = joursDepuisExport(date, dateDuJour())
  return (
    <p className="text-sm text-encre">
      <span className="font-semibold">{libelle} : </span>
      {date === null || jours === null
        ? absente
        : `${formaterMoment(date)} (${ancienneteExport(jours)})`}
    </p>
  )
}

/**
 * Export complet des données, et dates des sauvegardes. L'offre gratuite de Supabase n'en
 * fait aucune : ce fichier et la sauvegarde automatique chiffrée (docs/sauvegarde.md) sont
 * les seules copies du fichier clients.
 */
function CarteSauvegarde() {
  const { notifier } = useNotifications()
  const [dates, setDates] = useState<DatesSauvegarde | null>(null)
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [avancement, setAvancement] = useState<Avancement | null>(null)
  const [enCours, setEnCours] = useState(false)

  useEffect(() => {
    let actif = true
    void lireDatesSauvegarde(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (resultat.ok) setDates(resultat.donnees)
      else setErreurLecture(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [])

  async function exporter() {
    setEnCours(true)
    const client = exigerSupabase()
    const lues = await lireToutesLesDonnees(client, setAvancement)
    setAvancement(null)
    if (!lues.ok) {
      setEnCours(false)
      notifier('erreur', `L'export a échoué : aucun fichier n'a été créé. ${lues.erreur.message}`)
      return
    }
    const maintenant = new Date()
    const fichier = assemblerExport(lues.donnees, {
      maintenant,
      version: VERSION,
      projet: environnement,
    })
    telechargerJson(
      nomFichierExport(dateDuJour(maintenant), environnement),
      JSON.stringify(fichier, null, 2),
    )
    const note = await noterExport(client, maintenant)
    setEnCours(false)
    if (note.ok) setDates(note.donnees)
    notifier(
      note.ok ? 'succes' : 'erreur',
      note.ok
        ? `Export terminé : ${accorder(nombreDeLignes(fichier), 'ligne')} dans le fichier`
        : `Le fichier est créé, mais la date de l'export n'a pas pu être notée. ${note.erreur.message}`,
    )
  }

  const enRetard = dates !== null && exportARappeler(dates.dernier_export_le, dateDuJour())

  return (
    <Carte titre="Sauvegarde de vos données">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-encre-douce">
          L'offre gratuite de Supabase ne fait aucune sauvegarde. Exportez vos données chaque
          semaine : un seul fichier, au format JSON (lisible par la plupart des logiciels), avec
          toutes vos fiches, archives comprises. Les photos n'y sont pas. Rangez-le hors de cet
          appareil (clé USB, espace de stockage personnel) : il contient des données personnelles de
          vos clients.
        </p>
        {erreurLecture !== null ? (
          <Message genre="erreur">
            Les dates des sauvegardes n'ont pas pu être lues. {erreurLecture}
          </Message>
        ) : dates === null ? (
          <EtatChargement />
        ) : (
          <div className="flex flex-col gap-1">
            <LigneDate
              libelle="Dernier export"
              date={dates.dernier_export_le}
              absente="aucun pour l'instant"
            />
            <LigneDate
              libelle="Dernière sauvegarde automatique"
              date={dates.derniere_sauvegarde_le}
              absente="aucune enregistrée (voir le guide des sauvegardes)"
            />
          </div>
        )}
        {enRetard && !enCours && (
          <Message genre="info">
            {dates?.dernier_export_le === null
              ? 'Faites un premier export dès maintenant.'
              : 'Votre dernier export a plus de 7 jours : pensez à en faire un nouveau.'}
          </Message>
        )}
        {avancement !== null && (
          <p className="text-sm text-encre-douce" role="status">
            Lecture {avancement.rang} sur {avancement.total} : {LIBELLES_TABLES[avancement.table]}
            {avancement.lignes > 0 ? ` (${formaterNombre(avancement.lignes)} lignes)` : ''}…
          </p>
        )}
        <div className="md:self-start">
          <Bouton icone="document" pleineLargeur disabled={enCours} onClick={() => void exporter()}>
            {enCours ? 'Export en cours…' : 'Exporter toutes mes données'}
          </Bouton>
        </div>
      </div>
    </Carte>
  )
}

/**
 * Préférences : le nom affiché et la mention du statut d'agent commercial, obligatoire dans
 * les annonces (sans elle, aucune annonce ne peut être dite « prête »). Avec `versMention`
 * (« L'ajouter », depuis la checklist d'un mandat), le curseur se place dans la mention et la
 * page défile jusqu'à elle.
 */
function CartePreferences({ versMention }: { versMention: boolean }) {
  const { notifier } = useNotifications()
  const [chargement, setChargement] = useState(true)
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [nom, setNom] = useState('')
  const [mention, setMention] = useState('')
  /** Les valeurs enregistrées : « Enregistrer » ne passe au bleu qu'après un changement. */
  const [enregistre, setEnregistre] = useState({ nom: '', mention: '' })
  const [erreurNom, setErreurNom] = useState<string | null>(null)
  const [erreurMention, setErreurMention] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (resultat.ok) {
        setNom(resultat.donnees.nom_affiche)
        setMention(resultat.donnees.mention_agent_commercial)
        setEnregistre({
          nom: resultat.donnees.nom_affiche,
          mention: resultat.donnees.mention_agent_commercial,
        })
      } else setErreurLecture(resultat.erreur.message)
      setChargement(false)
    })
    return () => {
      actif = false
    }
  }, [])

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const erreur = validerNomAffiche(nom)
    const erreurM = validerMentionAgent(mention)
    setErreurNom(erreur)
    setErreurMention(erreurM)
    if (erreur !== null || erreurM !== null) return
    setEnvoi(true)
    const resultat = await enregistrerReglages(exigerSupabase(), {
      nom_affiche: nom,
      mention_agent_commercial: mention,
    })
    setEnvoi(false)
    if (resultat.ok) {
      setNom(resultat.donnees.nom_affiche)
      setMention(resultat.donnees.mention_agent_commercial)
      setEnregistre({
        nom: resultat.donnees.nom_affiche,
        mention: resultat.donnees.mention_agent_commercial,
      })
      notifier('succes', 'Réglages enregistrés')
    } else {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
    }
  }

  const change =
    nom.trim() !== enregistre.nom.trim() || mention.trim() !== enregistre.mention.trim()

  return (
    <Carte titre="Préférences">
      {chargement ? (
        <EtatChargement />
      ) : erreurLecture !== null ? (
        <Message genre="erreur">Les réglages n'ont pas pu être lus. {erreurLecture}</Message>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={(evenement) => void enregistrer(evenement)}>
          <ChampSaisie
            libelle="Votre nom"
            aide="Tel qu'il apparaîtra dans l'application."
            erreur={erreurNom ?? undefined}
            value={nom}
            onChange={(evenement) => setNom(evenement.target.value)}
            maxLength={LONGUEUR_MAX_NOM_AFFICHE}
            autoComplete="name"
            autoCapitalize="words"
          />
          <ChampTexteLong
            libelle="Mention de votre statut d'agent commercial"
            aide="Obligatoire dans vos annonces : par exemple « Agent commercial immobilier indépendant, immatriculé au RSAC de … sous le n° …, mandataire du réseau … ». Sans elle, aucune annonce ne peut être dite prête."
            erreur={erreurMention ?? undefined}
            rows={3}
            autoFocus={versMention}
            value={mention}
            onChange={(evenement) => setMention(evenement.target.value)}
            maxLength={LONGUEUR_MAX_MENTION_AGENT}
          />
          <div className="md:self-start">
            <Bouton
              type="submit"
              variante={change ? 'principal' : 'secondaire'}
              pleineLargeur
              disabled={envoi}
            >
              {envoi ? 'Enregistrement…' : 'Enregistrer'}
            </Bouton>
          </div>
        </form>
      )}
    </Carte>
  )
}

/** Contrôle de sécurité : ce que voit un inconnu qui n'a que la clé publique du site. */
function CarteSecurite() {
  const [enCours, setEnCours] = useState(false)
  const [bilan, setBilan] = useState<BilanAccesAnonyme | null>(null)

  async function controler() {
    setEnCours(true)
    setBilan(await controlerAccesAnonyme(creerClientAnonyme(), Object.keys(TABLES)))
    setEnCours(false)
  }

  return (
    <Carte titre="Sécurité">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-encre-douce">
          Vérifie qu'une personne non connectée ne peut lire aucune ligne de la base. Le contrôle
          interroge chaque table sans votre session, comme le ferait un inconnu.
        </p>
        {bilan !== null && (
          <Message genre={bilan.protege ? 'succes' : 'erreur'}>{bilan.message}</Message>
        )}
        <div className="md:self-start">
          <Bouton
            variante="secondaire"
            pleineLargeur
            disabled={enCours}
            onClick={() => void controler()}
          >
            {enCours ? 'Contrôle en cours…' : "Vérifier l'accès sans connexion"}
          </Bouton>
        </div>
      </div>
    </Carte>
  )
}

/** Visible uniquement sur le projet de test : remplir la base de données fictives, ou la vider. */
function CarteDonneesFictives() {
  const { notifier } = useNotifications()
  const [envoi, setEnvoi] = useState<'activite' | 'tout' | 'aujourdhui' | null>(null)
  const [viderOuvert, setViderOuvert] = useState(false)

  async function ajouter(lot: 'activite' | 'tout' | 'aujourdhui') {
    if (environnement === null) return
    setEnvoi(lot)
    const bilan = await insererDonneesFictives(
      exigerSupabase(),
      environnement,
      lot === 'activite'
        ? [JEU_ACTIVITE_SIMULEE]
        : lot === 'aujourdhui'
          ? [JEU_AUJOURDHUI_CHARGE]
          : JEUX_FICTIFS,
    )
    setEnvoi(null)
    if (bilan.ok) notifier('succes', `${formaterNombre(bilan.lignes)} fiches fictives ajoutées`)
    else notifier('erreur', `L'ajout a échoué. ${bilan.message}`)
  }

  return (
    <Carte titre="Données fictives">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Etiquette genre="alerte">Projet de test uniquement</Etiquette>
        </div>
        <p className="text-sm text-encre-douce">
          Des personnes inventées servent à remplir le projet de test : noms factices, ville
          inexistante, numéros de téléphone réservés aux fictions. En voici trois.
        </p>
        <Liste>
          {personnesFictives(3).map((personne) => (
            <LigneListe
              key={personne.courriel}
              titre={`${personne.prenom} ${personne.nom}`}
              detail={`${personne.telephone} · ${personne.adresse}, ${personne.codePostal} ${personne.ville}`}
            />
          ))}
        </Liste>

        <h3 className="text-base font-semibold text-encre">Simuler une activité</h3>
        <p className="text-sm text-encre-douce">
          Quatre mois d'activité d'un mandataire, comme si l'application servait tous les jours :{' '}
          {NOMBRE_CONTACTS_SIMULES} contacts (vendeurs, acquéreurs, prescripteurs, notaires,
          prospects), {NOMBRE_BIENS_SIMULES} biens, des projets à toutes les étapes des deux
          pipelines (mandats signés, offre acceptée, projets perdus ou à recontacter), environ 160
          échanges au journal, une journée chargée (estimation, visite, signature chez le notaire),
          quelques relances en retard et les semaines à venir. À faire de préférence sur une base
          vide : videz-la d'abord.
        </p>
        <div className="md:self-start">
          <Bouton
            variante="secondaire"
            pleineLargeur
            disabled={envoi !== null}
            onClick={() => void ajouter('activite')}
          >
            {envoi === 'activite' ? 'Simulation en cours…' : 'Simuler une activité'}
          </Bouton>
        </div>

        <h3 className="text-base font-semibold text-encre">Cas d'essai</h3>
        <p className="text-sm text-encre-douce">
          Chaque appui ajoute {NOMBRE_CONTACTS_FICTIFS} contacts, {NOMBRE_BIENS_FICTIFS} biens (dont
          deux en mandat) et {NOMBRE_TACHES_FICTIVES} tâches fictifs (datées à partir
          d'aujourd'hui), même s'ils existent déjà : pratique pour essayer les doublons, à éviter
          sinon.
        </p>
        <div className="md:self-start">
          <Bouton
            variante="secondaire"
            pleineLargeur
            disabled={envoi !== null}
            onClick={() => void ajouter('tout')}
          >
            {envoi === 'tout' ? 'Ajout en cours…' : 'Ajouter des données fictives'}
          </Bouton>
        </div>
        <p className="text-sm text-encre-douce">
          Cas d'essai de l'écran Aujourd'hui : 6 contacts (vendeurs, acquéreurs, un prospect), leur
          dernier échange, et 22 tâches : 17 en retard (8 relances, qui vont dans « À rappeler », et
          9 autres, dans le bloc Tâches) et 5 aujourd'hui (un rendez-vous à 14 h 30, 2 relances, 2
          tâches).
        </p>
        <div className="md:self-start">
          <Bouton
            variante="secondaire"
            pleineLargeur
            disabled={envoi !== null}
            onClick={() => void ajouter('aujourdhui')}
          >
            {envoi === 'aujourdhui' ? 'Ajout en cours…' : "Remplir l'écran Aujourd'hui"}
          </Bouton>
        </div>

        <h3 className="text-base font-semibold text-encre">Repartir de zéro</h3>
        <p className="text-sm text-encre-douce">
          Efface toutes les fiches du projet de test (contacts, biens, photos, projets, tâches,
          journal) pour essayer l'application depuis une base vide. Les réglages sont gardés.
        </p>
        <div className="md:self-start">
          <Bouton
            variante="danger"
            pleineLargeur
            disabled={envoi !== null}
            onClick={() => setViderOuvert(true)}
          >
            Vider le projet de test…
          </Bouton>
        </div>
      </div>
      {viderOuvert && (
        <FenetreViderTest
          onFermer={() => setViderOuvert(false)}
          onVide={(lignes) => {
            setViderOuvert(false)
            notifier('succes', `Projet de test vidé : ${formaterNombre(lignes)} lignes effacées`)
          }}
        />
      )}
    </Carte>
  )
}

/** Le compte connecté et la déconnexion (venus de l'ancienne page « Plus », étape H.2). */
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
        {courriel !== undefined && (
          <p className="text-sm break-words text-encre-douce">Connecté : {courriel}</p>
        )}
        <div>
          <Bouton variante="secondaire" disabled={deconnexion} onClick={deconnecter}>
            {deconnexion ? 'Déconnexion…' : 'Se déconnecter'}
          </Bouton>
        </div>
      </div>
    </Carte>
  )
}

/** Section de la page à montrer à l'ouverture (`/reglages/agenda`, `/reglages/donnees`). */
export type SectionReglages = 'agenda' | 'donnees'

/**
 * Réglages de l'application : automatisations, modèles de messages, apparence, projet
 * connecté, sauvegarde, agenda du téléphone, préférences, rythme des relances, modèles de
 * checklist, usage de Supabase, contrôle de sécurité, compte. Tant que l'étape H.17 n'a pas
 * découpé la page en onglets, `/reglages/agenda` et `/reglages/donnees` l'ouvrent sur leur
 * section (`section`).
 */
export default function Reglages({ section }: { section?: SectionReglages }) {
  const [parametres] = useSearchParams()
  const versMention = parametres.get('champ') === CHAMP_MENTION_AGENT
  useEffect(() => {
    if (section === undefined) return
    // Après le premier affichage : la section existe et la page a sa hauteur.
    const minuteur = window.setTimeout(() => {
      document.getElementById(`reglages-${section}`)?.scrollIntoView({ block: 'start' })
    }, 0)
    return () => window.clearTimeout(minuteur)
  }, [section])
  return (
    <Page titre="Réglages">
      <CarteProjet />
      <Liste>
        <LigneListe
          icone="automatique"
          titre="Automatisations"
          detailSurDeuxLignes
          detail="Tâches créées d'elles-mêmes, alertes et relances : activer, désactiver, ajuster les délais"
          vers="/reglages/automatisations"
        />
        <LigneListe
          icone="sms"
          titre="Modèles de messages"
          detailSurDeuxLignes
          detail="SMS et courriels préremplis avec les données de la fiche : créer, modifier, voir l'aperçu"
          vers="/reglages/modeles"
        />
        <LigneListe
          icone="palette"
          titre="Apparence"
          detailSurDeuxLignes
          detail="Mode clair ou sombre, zoom ; thèmes : couleurs, police, taille, arrondis"
          vers="/reglages/apparence"
        />
      </Liste>
      <div id="reglages-donnees" className="scroll-mt-4">
        <CarteSauvegarde />
      </div>
      <div id="reglages-agenda" className="scroll-mt-4">
        <CarteAgenda />
      </div>
      <CartePreferences versMention={versMention} />
      <CarteModelesChecklists />
      <CarteUsageSupabase />
      <CarteSecurite />
      {environnement === 'test' && <CarteDonneesFictives />}
      <CarteCompte />
    </Page>
  )
}
