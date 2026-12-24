import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import EtatChargement from '../components/EtatChargement'
import LienAction from '../components/LienAction'
import Message from '../components/Message'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import SectionProjetsAcquereurs from '../features/acquereurs/SectionProjetsAcquereurs'
import SectionJournal from '../features/activites/SectionJournal'
import { cartesDeLAppareil } from '../features/aujourdhui/journee'
import { listerBiensDuContact, type BienDuContact } from '../features/biens/proprietaires'
import BiensContact from '../features/contacts/BiensContact'
import { lireCompteursContact, type CompteursContact } from '../features/contacts/compteurs-fiche'
import {
  droitAppel,
  listerAppelsSansAccord,
  mentionOpposition,
  type AppelSansAccord,
} from '../features/contacts/consentement'
import {
  lireContact,
  nomAvecCivilite,
  nomComplet,
  type Contact,
} from '../features/contacts/contacts'
import EnTeteContact from '../features/contacts/EnTeteContact'
import FenetreAppelSansAccord from '../features/contacts/FenetreAppelSansAccord'
import {
  dernierEchangeEnTete,
  LIBELLES_ONGLETS,
  ONGLETS_CONTACT,
  type OngletContact,
} from '../features/contacts/fiche-contact'
import { adresseListeMemorisee } from '../features/contacts/filtres'
import { lirePageContacts } from '../features/contacts/lecture-contacts'
import { estPortable, lienAppel, lienSms } from '../features/contacts/telephone'
import VueEnsembleContact from '../features/contacts/VueEnsembleContact'
import { lienDeFiche } from '../features/liens/fiche-origine'
import EcrireAuContact from '../features/messages/EcrireAuContact'
import SectionProjetsVendeurs from '../features/projets/SectionProjetsVendeurs'
import { brouillonEnAttente, ficheEchange } from '../features/saisie/echange'
import { useFenetreEchange } from '../features/saisie/fenetre-echange'
import { ficheDeContact } from '../features/saisie/fiches-consultees'
import InviteEchange from '../features/saisie/InviteEchange'
import { useConsultation } from '../features/saisie/recents'
import SectionTaches from '../features/taches/SectionTaches'
import { dateDuJour, formaterDate } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import {
  useOngletFiche,
  useParcoursFiche,
  useRaccourcisFiche,
  useTitreChargement,
} from '../lib/fiche'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      contact: Contact
      recommandePar: Contact | null
      fusionneDans: Contact | null
      /** Les appels passés sans accord, les plus récents d'abord. */
      appels: AppelSansAccord[]
      /** Les biens dont le contact est propriétaire. */
      biens: BienDuContact[]
    }

/** « ‹ Contacts » : la liste telle qu'on l'a laissée, onglet et page compris (étape H.7). */
function retourListe() {
  return { vers: adresseListeMemorisee(), libelle: 'Contacts' }
}

/**
 * Nombre de tâches « À venir » de l'onglet Activité, après la prochaine action (les autres
 * sont dans Tâches) : deux sur téléphone et tablette, trois sur ordinateur.
 */
const TACHES_DANS_ACTIVITE = { petit: 2, ordinateur: 3 }

/**
 * Fiche d'un contact (étape H.8, maquettes c02 et c03) : un en-tête sur toute la largeur
 * (identité, température, gestes, menu « … »), puis des onglets gardés dans l'adresse
 * (`?onglet=activite`) : Vue d'ensemble, Activité, Projets, Tâches, Biens (touches 1 à 5).
 * Depuis la liste des contacts, sur ordinateur, « 12 sur 48 » et deux flèches (touches K et
 * J) passent au contact voisin. Au téléphone, l'en-tête est compact, les onglets défilent de
 * côté et Appeler, SMS et Consigner sont en bas de l'écran.
 */
export default function FicheContact() {
  const { id = '' } = useParams()
  // Pendant la lecture : le titre de la ligne touchée, sinon « Contact ».
  const titreChargement = useTitreChargement('Contact')
  const taille = useTailleEcran()
  const ordinateur = taille === 'ordinateur'
  const telephone = taille === 'telephone'
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  // Numéro pour lequel un motif vient d'être enregistré : l'appel est rétabli pour cette visite.
  const [appelLibere, setAppelLibere] = useState<string | null>(null)
  // « Appeler » sans accord : l'avertissement et le motif.
  const [motifAppel, setMotifAppel] = useState(false)
  // Change après chaque geste sur les tâches ou le journal : toutes les rubriques se relisent.
  const [version, setVersion] = useState(0)
  const [compteurs, setCompteurs] = useState<CompteursContact | null>(null)
  const [cartes] = useState(() => cartesDeLAppareil(navigator.userAgent))
  // « Consigner un échange » : la fenêtre en trois étapes (étape H.4).
  const echange = useFenetreEchange(() => toutRelire())
  useConsultation(etat.phase === 'pret' ? ficheDeContact(etat.contact) : null)

  const [onglet, choisirOnglet] = useOngletFiche(ONGLETS_CONTACT)
  // Le parcours de la liste : seulement pour une fiche ouverte depuis la liste des contacts.
  const parcours = useParcoursFiche({
    domaine: 'contacts',
    id,
    actif: ordinateur,
    chemin: (voisin) => `/contacts/${voisin}`,
    lirePage: lirePageContacts,
    echec: "Le contact suivant n'a pas pu être lu.",
  })
  useRaccourcisFiche({ onglets: ONGLETS_CONTACT, choisir: choisirOnglet, parcours })

  useEffect(() => {
    let actif = true
    async function charger() {
      const client = exigerSupabase()
      // Les appels sans accord et les biens ne demandent que l'identifiant : lus en même temps
      // que la fiche, ils n'ajoutent pas d'aller-retour (recette D.8). Un échec de leur part
      // n'empêche pas d'afficher la fiche.
      const [resultat, historique, possedes] = await Promise.all([
        lireContact(client, id),
        listerAppelsSansAccord(client, id),
        listerBiensDuContact(client, id),
      ])
      if (!resultat.ok) return { phase: 'erreur', message: resultat.erreur.message } as const
      const contact = resultat.donnees
      const [origine, reprise] = await Promise.all([
        contact.recommande_par_id === null ? null : lireContact(client, contact.recommande_par_id),
        // Fiche fusionnée dans une autre : on affichera le lien vers celle qui a tout repris.
        contact.fusionne_dans_id === null ? null : lireContact(client, contact.fusionne_dans_id),
      ])
      return {
        phase: 'pret',
        contact,
        recommandePar: origine !== null && origine.ok ? origine.donnees : null,
        fusionneDans: reprise !== null && reprise.ok ? reprise.donnees : null,
        appels: historique.ok ? historique.donnees : [],
        biens: possedes.ok ? possedes.donnees : [],
      } as const
    }
    void charger().then((suivant) => {
      if (actif) setEtat(suivant)
    })
    return () => {
      actif = false
      setEtat({ phase: 'chargement' })
      setAppelLibere(null)
      setMotifAppel(false)
    }
  }, [id])

  // Les compteurs des onglets et le dernier échange, relus après chaque geste.
  useEffect(() => {
    let actif = true
    void lireCompteursContact(exigerSupabase(), id).then((lus) => {
      if (actif) setCompteurs(lus)
    })
    return () => {
      actif = false
    }
  }, [id, version])

  if (etat.phase === 'chargement') {
    return (
      <Page fiche titre={titreChargement} retour={retourListe()}>
        <EtatChargement silhouettes="fiche" />
      </Page>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Page fiche titre="Contact" retour={retourListe()}>
        <Message genre="erreur">La fiche n'a pas pu être ouverte. {etat.message}</Message>
      </Page>
    )
  }

  const { contact, recommandePar, fusionneDans, appels, biens } = etat
  const aujourdhui = dateDuJour()
  const droit = droitAppel(contact)
  const appelPermis = droit.autorise || appelLibere !== null
  const archive = contact.archived_at !== null
  const fusionnee = contact.fusionne_dans_id !== null
  const lectureSeule = archive || fusionnee
  const numero = contact.telephones[0]
  const portable = contact.telephones.find(estPortable) ?? numero
  const dernierEchange =
    compteurs === null || compteurs.dernier === undefined
      ? undefined
      : dernierEchangeEnTete(compteurs.dernier, aujourdhui)

  /** La fiche relue ou renvoyée par un enregistrement (température, archivage). */
  function remplacerContact(suivant: Contact) {
    setEtat((actuel) => (actuel.phase === 'pret' ? { ...actuel, contact: suivant } : actuel))
  }

  async function relireContact() {
    const relue = await lireContact(exigerSupabase(), contact.id)
    if (!relue.ok) return
    setEtat((actuel) =>
      actuel.phase === 'pret' && actuel.contact.id === relue.donnees.id
        ? { ...actuel, contact: relue.donnees }
        : actuel,
    )
  }

  /**
   * Une tâche ou une activité a changé : la prochaine action, les tâches, le journal, les
   * projets et les compteurs se relisent, et la fiche aussi (dernier contact, température).
   */
  function toutRelire() {
    setVersion((v) => v + 1)
    void relireContact()
  }

  /** Un motif vient d'être enregistré : l'appel est rétabli et la fiche relue (dernier contact). */
  function noterAppel(appel: AppelSansAccord) {
    setAppelLibere(appel.telephone)
    setEtat((actuel) =>
      actuel.phase === 'pret' ? { ...actuel, appels: [appel, ...actuel.appels] } : actuel,
    )
    void relireContact()
  }

  function consigner() {
    echange.ouvrir({ fiche: { contact } })
  }

  const messages = (
    <>
      {fusionnee && (
        <Message genre="info">
          Cette fiche a été fusionnée
          {fusionneDans !== null && (
            <>
              {' '}
              dans{' '}
              <Link to={`/contacts/${fusionneDans.id}`} className="underline underline-offset-2">
                {nomComplet(fusionneDans)}
              </Link>
            </>
          )}
          , qui a repris toutes ses informations. Elle est conservée ici telle qu'elle était, pour
          mémoire.
        </Message>
      )}
      {archive && !fusionnee && (
        <Message genre="info">
          Cette fiche est archivée depuis le {formaterDate(contact.archived_at)} : elle n'apparaît
          plus dans la liste des contacts. « Restaurer la fiche » est dans le menu « … ».
        </Message>
      )}
    </>
  )

  function contenuOnglet(choisi: OngletContact): ReactNode {
    switch (choisi) {
      case 'vue':
        return (
          <VueEnsembleContact
            contact={contact}
            recommandePar={recommandePar}
            appels={appels}
            appelPermis={appelPermis}
            lectureSeule={lectureSeule}
            etendue={!telephone}
            cartes={cartes}
            version={version}
            onChangement={toutRelire}
            onOnglet={choisirOnglet}
          />
        )
      case 'activite':
        return (
          <>
            {!lectureSeule && (
              <InviteEchange
                contact={contact}
                brouillon={brouillonEnAttente(ficheEchange(lienDeFiche({ contact })))}
                onOuvrir={(type) => echange.ouvrir({ fiche: { contact }, type })}
              />
            )}
            <SectionTaches
              contact={contact}
              version={version}
              onChangement={toutRelire}
              titre="À venir"
              limite={ordinateur ? TACHES_DANS_ACTIVITE.ordinateur : TACHES_DANS_ACTIVITE.petit}
              // La prochaine action est dans la Vue d'ensemble : ici, « À venir » la montre
              // aussi, en tête, pour qui ouvre directement l'onglet Activité.
              onVoirTout={() => choisirOnglet('taches')}
            />
            <SectionJournal
              contact={contact}
              version={version}
              onChangement={toutRelire}
              historique
              lies={{ biens: biens.map((possede) => possede.bien) }}
              actionEnTete={
                lectureSeule ? undefined : (
                  <EcrireAuContact contact={contact} onChangement={toutRelire} />
                )
              }
            />
          </>
        )
      case 'projets':
        return (
          <>
            <SectionProjetsVendeurs contact={contact} lectureSeule={lectureSeule} avecEtapes />
            <SectionProjetsAcquereurs contact={contact} lectureSeule={lectureSeule} avecEtapes />
          </>
        )
      case 'taches':
        return <SectionTaches contact={contact} version={version} onChangement={toutRelire} />
      case 'biens':
        return <BiensContact biens={biens} />
    }
  }

  const compteurDe: Record<OngletContact, number | null | undefined> = {
    vue: undefined,
    activite: compteurs?.activites,
    projets: compteurs?.projets,
    taches: compteurs?.taches,
    biens: biens.length,
  }

  return (
    <Page
      fiche
      titre={nomAvecCivilite(contact)}
      enTete={
        <EnTeteContact
          contact={contact}
          retourListe={adresseListeMemorisee()}
          parcours={parcours}
          {...(dernierEchange === undefined ? {} : { dernierEchange })}
          droit={droit}
          appelLibere={appelLibere}
          avecActions={!telephone}
          lectureSeule={lectureSeule}
          onChange={remplacerContact}
          onAppelBloque={() => setMotifAppel(true)}
          onConsigner={consigner}
        >
          <Onglets
            libelle="Rubriques de la fiche"
            forme="soulignee"
            options={ONGLETS_CONTACT.map((valeur) => ({
              valeur,
              libelle: LIBELLES_ONGLETS[valeur],
              compteur: compteurDe[valeur],
            }))}
            valeur={onglet}
            onChange={choisirOnglet}
            panneau="onglets-fiche-contact"
          />
        </EnTeteContact>
      }
    >
      {messages}
      <div
        id="onglets-fiche-contact"
        role="tabpanel"
        aria-labelledby={`onglets-fiche-contact-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {contenuOnglet(onglet)}
      </div>
      {telephone && (
        <BarreActionsFiche
          libelle={`Actions sur ${nomComplet(contact)}`}
          avertissement={mentionOpposition(contact)}
        >
          <div className="flex flex-[2]">
            {numero !== undefined && !appelPermis ? (
              <LienAction
                libelle="Appeler"
                icone="telephone"
                annonce="Appeler : pas d'accord enregistré, le motif sera demandé"
                onClick={() => setMotifAppel(true)}
              />
            ) : (
              <LienAction
                libelle="Appeler"
                icone="telephone"
                href={
                  numero === undefined
                    ? undefined
                    : lienAppel(appelLibere !== null && appelLibere !== '' ? appelLibere : numero)
                }
                {...(numero === undefined ? { annonce: 'Appeler : aucun numéro' } : {})}
              />
            )}
          </div>
          <LienAction
            libelle="SMS"
            icone="sms"
            variante="secondaire"
            href={portable === undefined ? undefined : lienSms(portable)}
          />
          <LienAction
            libelle="Consigner"
            icone="journal"
            variante="secondaire"
            {...(lectureSeule ? {} : { onClick: consigner })}
          />
        </BarreActionsFiche>
      )}
      {motifAppel && !droit.autorise && (
        <FenetreAppelSansAccord
          contact={contact}
          raison={droit.raison}
          avecAvertissement
          onFermer={() => setMotifAppel(false)}
          onEnregistre={noterAppel}
        />
      )}
      {echange.fenetre}
    </Page>
  )
}
