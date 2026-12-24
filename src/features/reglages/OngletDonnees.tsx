import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import Etiquette from '../../components/Etiquette'
import Liste from '../../components/Liste'
import LigneListe from '../../components/LigneListe'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { lireDatesSauvegarde, noterExport, type DatesSauvegarde } from './reglages'
import CarteUsageSupabase from './CarteUsageSupabase'
import FenetreViderTest from './FenetreViderTest'
import {
  assemblerExport,
  LIBELLES_TABLES,
  lireToutesLesDonnees,
  nombreDeLignes,
  nomFichierExport,
  type Avancement,
} from '../sauvegarde/export-complet'
import {
  joursDeRetardSauvegarde,
  ancienneteExport,
  exportARappeler,
  formaterMoment,
  joursDepuisExport,
} from '../sauvegarde/rappel-export'
import {
  JEU_ACTIVITE_SIMULEE,
  NOMBRE_BIENS_SIMULES,
  NOMBRE_CONTACTS_SIMULES,
} from '../../lib/activite-simulee'
import { controlerAccesAnonyme, type BilanAccesAnonyme } from '../../lib/controle-acces-anonyme'
import { TABLES } from '../../lib/donnees'
import {
  insererDonneesFictives,
  JEU_AUJOURDHUI_CHARGE,
  JEUX_FICTIFS,
  NOMBRE_BIENS_FICTIFS,
  NOMBRE_CONTACTS_FICTIFS,
  NOMBRE_TACHES_FICTIVES,
  personnesFictives,
} from '../../lib/donnees-fictives'
import { dateDuJour } from '../../lib/dates'
import { accorder, formaterNombre } from '../../lib/nombres'
import { creerClientAnonyme, environnement, exigerSupabase } from '../../lib/supabase'
import { telechargerJson } from '../../lib/telechargement'
import { VERSION } from '../../lib/version'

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
        {!test && (
          <p className="text-sm text-encre-douce">
            Les outils de test (données fictives, simuler une activité) n'apparaissent que sur le
            projet de test.
          </p>
        )}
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
          toutes vos fiches, archives comprises. Les photos et les justificatifs n'y sont pas.
          Rangez-le hors de cet appareil (clé USB, espace de stockage personnel) : il contient des
          données personnelles de vos clients.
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
        {dates !== null &&
          joursDeRetardSauvegarde(dates.derniere_sauvegarde_le, dateDuJour()) !== null && (
            <Message genre="erreur">
              La sauvegarde automatique a plus d’une semaine de retard. Sur GitHub, onglet Actions,
              « Sauvegarde » : réactivez le workflow ou lisez l’erreur (voir le guide des
              sauvegardes).
            </Message>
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

/**
 * Réglages → Données et sauvegarde (étape H.17) : l'export complet et les dates des
 * sauvegardes, l'usage de l'offre gratuite de Supabase, le projet connecté (TEST ou RÉEL),
 * le contrôle d'accès sans connexion ; sur le projet de test seulement, les outils de test
 * (données fictives, activité simulée, vider le projet).
 */
export default function OngletDonnees() {
  return (
    <>
      <CarteSauvegarde />
      <CarteUsageSupabase />
      <CarteProjet />
      <CarteSecurite />
      {environnement === 'test' && <CarteDonneesFictives />}
    </>
  )
}
