import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import BarreEtapes from '../components/BarreEtapes'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import FenetreModale from '../components/FenetreModale'
import Information from '../components/Information'
import LienAction from '../components/LienAction'
import LienBouton from '../components/LienBouton'
import EnTetePage from '../components/EnTetePage'
import type { ElementMenu } from '../components/MenuActions'
import Onglets from '../components/Onglets'
import Message from '../components/Message'
import ResumeHistorique from '../components/ResumeHistorique'
import SuiteChangements from '../components/SuiteChangements'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import BiensProposes from '../features/acquereurs/BiensProposes'
import {
  compterVisitesProjet,
  listerBiensProposes,
  type BienProposeAffiche,
} from '../features/acquereurs/biens-proposes'
import { useChangementEtapeAcquereur } from '../features/acquereurs/changement-etape-acquereur'
import FormulaireRecherche from '../features/acquereurs/FormulaireRecherche'
import {
  aideEtapeSuivanteAcquereur,
  criteresOffre,
  estEtapeAcquereur,
  estInfoPassageAcquereur,
  ETAPES_ACQUEREUR,
  libelleBudget,
  libelleEtapeAcquereur,
  libelleFinancement,
  libelleMotifPerteAcquereur,
  libelleTypesRecherches,
  libelleUrgence,
  resumeEtatAcquereur,
  resumeOrigine,
  resumeRecherche,
  type InfoPassageAcquereur,
} from '../features/acquereurs/pipeline-acquereur'
import {
  archiverProjetAcquereur,
  changerCoAcquereur,
  lireProjetAcquereurAffiche,
  reprendreProjetAcquereur,
  type ProjetAcquereurAffiche,
} from '../features/acquereurs/projets-acquereurs'
import SortieProjetAcquereur from '../features/acquereurs/SortieProjetAcquereur'
import SectionJournal from '../features/activites/SectionJournal'
import { cartesDeLAppareil } from '../features/aujourdhui/journee'
import { adresseBien, libelleType } from '../features/biens/biens'
import DerniersEchanges from '../features/contacts/DerniersEchanges'
import { nomComplet, type Contact } from '../features/contacts/contacts'
import SelecteurContact from '../features/contacts/SelecteurContact'
import FenetreAcceptation from '../features/transactions/FenetreAcceptation'
import FenetreOffre from '../features/transactions/FenetreOffre'
import SectionOffres from '../features/transactions/SectionOffres'
import { offreOuverte, type Transaction } from '../features/transactions/regles-transaction'
import {
  listerOffres,
  listerTransactionsLiees,
  type OffreAffichee,
} from '../features/transactions/transactions'
import { mentionOpposition } from '../features/contacts/consentement'
import { estPortable, lienSms } from '../features/contacts/telephone'
import { appelFiche } from '../features/liens/appel-fiche'
import { lireCompteursFiche, type CompteursFiche } from '../features/liens/compteurs-fiche'
import { CarteBienProjet, CarteContactsProjet } from '../features/liens/CartesProjet'
import {
  anciensOngletsProjet,
  enTeteProjetAcquereur,
  LIBELLES_ONGLETS_PROJET,
  ongletsProjet,
  rechercheEnBref,
  pastilleEtatProjet,
  ALERTE_PROJET,
  PLANIFIER_PROJET,
  videTachesProjet,
  type OngletProjet,
} from '../features/liens/fiche-projet'
import { useSuiteProjet } from '../features/liens/suite-projet'
import { ancienneteFrise } from '../features/projets/pipeline-vendeur'
import EtapesVecues from '../features/historique/EtapesVecues'
import { DEBUT_HISTORIQUE } from '../features/historique/lecture'
import { suiviDepuisCreation } from '../features/historique/passages'
import { mentionDebut } from '../features/historique/phrases'
import { CHAMPS_RECHERCHE, versionsRecherche } from '../features/historique/recherche'
import { suiteSorties } from '../features/historique/suites'
import { useHistorique } from '../features/historique/use-historique'
import { avecDurees, vieProjet } from '../features/historique/vie'
import { lienDeFiche } from '../features/liens/fiche-origine'
import InviteEchange from '../features/saisie/InviteEchange'
import { useFenetreEchange } from '../features/saisie/fenetre-echange'
import { brouillonEnAttente, ficheEchange } from '../features/saisie/echange'
import { ficheDeProjetAcquereur } from '../features/saisie/fiches-consultees'
import { useConsultation } from '../features/saisie/recents'
import ProchaineTacheFiche from '../features/taches/ProchaineTacheFiche'
import SectionTaches from '../features/taches/SectionTaches'
import { dateDuJour, formaterDate, formaterHeure, heureDuMoment } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { etatsEtapes, titrePassage } from '../lib/etapes'
import {
  ligneDatesFiche,
  useOngletFiche,
  useParcoursFiche,
  useRaccourcisFiche,
  useTitreChargement,
} from '../lib/fiche'
import { formaterNombre, formaterPrix, montantCourt } from '../lib/nombres'
import { cleDeLEtat } from '../lib/parcours'
import BiensCorrespondants from '../features/rapprochement/BiensCorrespondants'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      affiche: ProjetAcquereurAffiche
      proposes: BienProposeAffiche[]
      nbVisites: number
      /** La vente ouverte par l'offre acceptée (la plus récente), s'il y en a une. */
      transaction: Transaction | null
      /** Les offres qui attendent une réponse (« Offre acceptée… » de la frise). */
      offresOuvertes: OffreAffichee[]
    }

const RETOUR = { vers: '/projets?onglet=acquereurs', libelle: 'Projets' }

/** Nombre de tâches à venir montrées dans l'onglet Activité (les autres sont dans Tâches). */
const TACHES_DANS_ACTIVITE = 3

const ONGLETS = ongletsProjet('acquereur')
const ANCIENS_ONGLETS = anciensOngletsProjet('acquereur')

const CHAMPS_HISTORIQUE = ['etape', 'sortie', ...CHAMPS_RECHERCHE]

/** « mar. 17 nov. 2026 à 14 h 30 » : l'instant de réception, à l'heure de Paris. */
function momentReception(instant: string): string {
  const date = new Date(instant)
  return `${formaterDate(instant)} à ${formaterHeure(heureDuMoment(date))}`
}

/**
 * Fiche d'un projet d'achat (étape H.12, maquette p03). En-tête sur toute la largeur : le fil
 * « Projets › Acquéreurs › acquéreur » et, depuis le pipeline sur ordinateur, « 2 sur 5 dans
 * « Visites » » (K, J) ; « Projet d'achat · co-acquéreur : … » au-dessus de l'acquéreur et de
 * sa recherche en bref ; Appeler, « Consigner un échange » et le menu « … ». Dessous, la frise
 * des étapes et ses critères ; aux visites, « Pour noter une offre acceptée : » et « Offre
 * acceptée… » (l'acceptation ouvre la vente, comme avant). Puis les onglets, gardés dans
 * l'adresse (touches 1 à 5) : Vue d'ensemble, Activité, Biens proposés (offres, sélection,
 * biens correspondants), Tâches, Sa recherche. Au téléphone, Appeler, SMS et Consigner sont en
 * bas de l'écran.
 */
export default function FicheProjetAcquereur() {
  const { id = '' } = useParams()
  // Pendant la lecture : le titre de la ligne touchée, sinon « Projet d'achat ».
  const titreChargement = useTitreChargement("Projet d'achat")
  const taille = useTailleEcran()
  const ordinateur = taille === 'ordinateur'
  const telephone = taille === 'telephone'
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [compteurs, setCompteurs] = useState<CompteursFiche | null>(null)
  const [modification, setModification] = useState(false)
  /** Le champ à ouvrir, quand la fenêtre s'ouvre depuis un critère manquant. */
  const [champ, setChamp] = useState<InfoPassageAcquereur | undefined>(undefined)
  const [sortie, setSortie] = useState<'a_recontacter' | 'perdu' | null>(null)
  const [offre, setOffre] = useState(false)
  /** L'offre à accepter, ouverte par « Offre acceptée… » de la frise. */
  const [acceptation, setAcceptation] = useState<OffreAffichee | null>(null)
  const [archivage, setArchivage] = useState(false)
  const [coAcquereur, setCoAcquereur] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [cartes] = useState(() => cartesDeLAppareil(navigator.userAgent))
  const toutRelire = () => setVersion((v) => v + 1)
  // « Consigner un échange » : la fenêtre en trois étapes (étape H.4).
  const echange = useFenetreEchange(toutRelire)
  const changement = useChangementEtapeAcquereur(toutRelire)
  const aujourdhui = dateDuJour()
  // Ce qui est prévu pour le projet, ou pour son contact ailleurs : carte orange ou phrase grise.
  const projetLu = etat.phase === 'pret' ? etat.affiche.projet : null
  const suite = useSuiteProjet({
    lien: { genre: 'acquereur', id },
    contact: etat.phase === 'pret' ? etat.affiche.contact : null,
    actif: projetLu !== null && projetLu.etat === 'actif' && projetLu.archived_at === null,
    aujourdhui,
    version,
    pret: etat.phase === 'pret',
  })
  useConsultation(etat.phase === 'pret' ? ficheDeProjetAcquereur(etat.affiche) : null)
  // Ses étapes et ses critères d'hier : lus après la fiche, qui ne les attend pas.
  const historique = useHistorique(
    projetLu === null
      ? null
      : { objet: 'projets_acquereurs', ids: [id], champs: CHAMPS_HISTORIQUE },
    version,
  )

  const location = useLocation()
  const [onglet, choisirOnglet] = useOngletFiche(ONGLETS, ANCIENS_ONGLETS)
  // Le parcours de la colonne du pipeline d'où l'on vient.
  const parcours = useParcoursFiche({
    domaine: 'projets-acquereurs',
    id,
    actif: ordinateur,
    chemin: (voisin) => `/projets/acquereurs/${voisin}`,
    echec: "Le projet suivant n'a pas pu être lu.",
  })
  useRaccourcisFiche({ onglets: ONGLETS, choisir: choisirOnglet, parcours })

  useEffect(() => {
    let actif = true
    async function charger(): Promise<Etat> {
      const client = exigerSupabase()
      const [lu, proposes, visites, transactions, offres] = await Promise.all([
        lireProjetAcquereurAffiche(client, id),
        listerBiensProposes(client, id),
        compterVisitesProjet(client, id),
        listerTransactionsLiees(client, { projetAcquereurIds: [id] }),
        listerOffres(client, { projetAcquereurIds: [id] }),
      ])
      if (!lu.ok) return { phase: 'erreur', message: lu.erreur.message }
      if (!proposes.ok) return { phase: 'erreur', message: proposes.erreur.message }
      return {
        phase: 'pret',
        affiche: lu.donnees,
        proposes: proposes.donnees,
        nbVisites: visites.ok ? visites.donnees : 0,
        transaction: transactions.ok ? (transactions.donnees[0] ?? null) : null,
        offresOuvertes: offres.ok ? offres.donnees.filter((lue) => offreOuverte(lue.offre)) : [],
      }
    }
    void charger().then((suivant) => {
      if (actif) setEtat(suivant)
    })
    return () => {
      actif = false
    }
  }, [id, version])

  // Les compteurs des onglets, relus après chaque geste.
  useEffect(() => {
    let actif = true
    void lireCompteursFiche(exigerSupabase(), { projetAcquereurId: id }).then((lus) => {
      if (actif) setCompteurs(lus)
    })
    return () => {
      actif = false
    }
  }, [id, version])

  if (etat.phase === 'chargement') {
    return (
      <Page fiche titre={titreChargement} retour={RETOUR}>
        <EtatChargement silhouettes="fiche" />
      </Page>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Page fiche titre="Projet d'achat" retour={RETOUR}>
        <Message genre="erreur">Le projet n'a pas pu être ouvert. {etat.message}</Message>
      </Page>
    )
  }

  const { affiche, proposes, nbVisites, transaction, offresOuvertes } = etat
  const { projet, contact, bienOrigine } = affiche
  const archive = projet.archived_at !== null
  const actif = projet.etat === 'actif' && !archive
  const dansLePipeline = (projet.etat === 'actif' || projet.etat === 'gagne') && !archive
  const aide = actif ? aideEtapeSuivanteAcquereur(projet, proposes.length) : null
  const origine = {
    lien: { genre: 'acquereur' as const, id: projet.id },
    contact,
    bien: null,
  }
  const offreBien = proposes.find((p) => p.propose.bien_id === projet.offre_bien_id)?.bien ?? null
  // Les biens de la sélection qui peuvent recevoir une offre (ceux que l'acquéreur n'a pas refusés).
  const cibleOffre = {
    genre: 'projet' as const,
    projetId: projet.id,
    biens: proposes.flatMap((p) =>
      p.bien === null || p.propose.reaction === 'refuse'
        ? []
        : [{ valeur: p.propose.bien_id, libelle: adresseBien(p.bien) }],
    ),
  }
  const titre = contact === null ? "Projet d'achat" : `Achat — ${nomComplet(contact)}`
  const acquereur = contact === null ? null : nomComplet(contact)
  // « Thomas Moreau · T4 Rennes centre, 300 k€ » : l'acquéreur et sa recherche en bref.
  const enTete = enTeteProjetAcquereur(
    acquereur,
    affiche.coAcquereur === null ? null : nomComplet(affiche.coAcquereur),
    rechercheEnBref({
      types: projet.types_biens.map(libelleType),
      secteurs: projet.secteurs,
      budgetMax: projet.budget_max === null ? null : montantCourt(projet.budget_max),
    }),
  )
  const pastille = pastilleEtatProjet({
    etat: projet.etat,
    archive,
    recontacterLe: projet.recontacter_le,
    gagne: resumeEtatAcquereur(projet),
  })
  const personnes = [contact, affiche.coAcquereur].filter(
    (personne): personne is Contact => personne !== null,
  )
  const appel = appelFiche(personnes, 'contact introuvable')
  const portable = contact?.telephones.find(estPortable) ?? contact?.telephones[0]
  const lignes = historique.phase === 'pret' ? historique.lignes : []
  const vie = vieProjet('achat', lignes, projet, aujourdhui)
  const etapesVecues = (
    <EtapesVecues
      key={projet.id}
      etat={historique}
      vie={vie}
      aujourdhui={aujourdhui}
      suite={suiteSorties(lignes, aujourdhui)}
    />
  )
  const versions = versionsRecherche(lignes, aujourdhui)
  const horsDuPipeline = (projet.etat === 'a_recontacter' || projet.etat === 'perdu') && !archive
  // « 2 sur 5 dans « Visites » » : la colonne du pipeline d'où l'on vient.
  const colonne = cleDeLEtat(location.state)
  const position =
    parcours === null
      ? null
      : colonne !== null && estEtapeAcquereur(colonne)
        ? `${parcours.position} dans « ${libelleEtapeAcquereur(colonne)} »`
        : parcours.position

  function modifier(info?: InfoPassageAcquereur) {
    setChamp(info)
    setModification(true)
  }

  /**
   * « Offre acceptée… » de la frise : une seule offre en attente, sa fenêtre d'acceptation
   * (la vente s'ouvre) ; plusieurs, l'onglet Biens proposés où elles sont ; aucune, la saisie
   * d'une offre, qui s'accepte ensuite.
   */
  function offreAcceptee() {
    const [seule, ...autres] = offresOuvertes
    if (seule !== undefined && autres.length === 0) setAcceptation(seule)
    else if (seule !== undefined) choisirOnglet('biens')
    else setOffre(true)
  }

  async function executer(action: () => Promise<{ ok: boolean; message?: string }>) {
    setEnvoi(true)
    const resultat = await action()
    setEnvoi(false)
    if (resultat.ok) toutRelire()
  }

  function reprendre() {
    void executer(async () => {
      const resultat = await reprendreProjetAcquereur(exigerSupabase(), projet.id)
      if (!resultat.ok) notifier('erreur', `La reprise a échoué. ${resultat.erreur.message}`)
      else notifier('succes', `Projet repris, à l’étape « ${libelleEtapeAcquereur(projet.etape)} »`)
      return resultat
    })
  }

  function archiver() {
    void executer(async () => {
      const resultat = await archiverProjetAcquereur(exigerSupabase(), projet.id)
      setArchivage(false)
      if (!resultat.ok) notifier('erreur', `L'archivage a échoué. ${resultat.erreur.message}`)
      else notifier('succes', 'Projet archivé')
      return resultat
    })
  }

  function choisirCoAcquereur(choisi: Contact | null) {
    setCoAcquereur(false)
    void executer(async () => {
      const resultat = await changerCoAcquereur(exigerSupabase(), projet.id, choisi?.id ?? null)
      if (!resultat.ok) notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
      else notifier('succes', choisi === null ? 'Co-acquéreur retiré' : 'Co-acquéreur ajouté')
      return resultat
    })
  }

  const recherche: [string, string | null][] = [
    ['Types de biens', libelleTypesRecherches(projet) || null],
    ['Secteurs', projet.secteurs.length === 0 ? null : projet.secteurs.join(', ')],
    ['Budget', libelleBudget(projet.budget_min, projet.budget_max) || null],
    [
      'Surface minimum',
      projet.surface_min === null ? null : `${formaterNombre(projet.surface_min)} m²`,
    ],
    ['Pièces minimum', projet.pieces_min === null ? null : String(projet.pieces_min)],
    ['Indispensable', projet.criteres_indispensables || null],
    ['Souhaité', projet.criteres_souhaites || null],
    ['Urgence', projet.urgence === null ? null : libelleUrgence(projet.urgence)],
    [
      'Financement',
      projet.financement === null
        ? null
        : `${libelleFinancement(projet.financement)}${
            projet.financement === 'pret'
              ? projet.accord_principe
                ? ', accord de principe obtenu'
                : ', sans accord de principe'
              : ''
          }`,
    ],
    ['Apport', projet.apport === null ? null : formaterPrix(projet.apport)],
    ['Bien à vendre avant', projet.bien_a_vendre ? 'Oui' : null],
  ]
  const renseignees = recherche.filter((info): info is [string, string] => info[1] !== null)

  const message = archive && (
    <Message genre="info">
      Ce projet est archivé depuis le {formaterDate(projet.archived_at)} : il n'apparaît plus dans
      le pipeline ni sur les fiches.
    </Message>
  )

  // Le menu « … » : sortir du pipeline ou y revenir, modifier la recherche, archiver.
  const menu: ElementMenu[] = archive
    ? []
    : [
        ...(actif
          ? [
              {
                libelle: 'À recontacter…',
                icone: 'horloge' as const,
                onChoisir: () => setSortie('a_recontacter'),
              },
              { libelle: 'Perdu…', icone: 'fermer' as const, onChoisir: () => setSortie('perdu') },
            ]
          : []),
        ...(horsDuPipeline
          ? [
              {
                libelle: 'Remettre dans le pipeline',
                icone: 'retablir' as const,
                desactive: envoi,
                onChoisir: reprendre,
              },
            ]
          : []),
        { libelle: 'Modifier la recherche', icone: 'modifier', onChoisir: () => modifier() },
        { libelle: 'Archiver', icone: 'archiver', onChoisir: () => setArchivage(true) },
      ]

  // La frise des étapes, ce qu'il faut pour la suivante et le bouton qui y fait passer ; aux
  // visites, ce que demande l'offre acceptée et « Offre acceptée… » ; l'offre acceptée notée.
  const offrePossible = actif && aide === null
  const etapes = dansLePipeline && (
    <div className="rounded-2xl bg-creux/60 p-4 ring-1 ring-bord md:p-5">
      <BarreEtapes
        etapes={avecDurees(
          etatsEtapes(ETAPES_ACQUEREUR, projet.etape, projet.etat === 'gagne'),
          vie?.durees,
        )}
        anciennete={
          projet.etat === 'actif'
            ? ancienneteFrise(projet.etape_le, aujourdhui, vie?.joursEnCours)
            : undefined
        }
        passage={
          aide !== null
            ? {
                titre: titrePassage(libelleEtapeAcquereur(aide.suivante)),
                criteres: aide.criteres,
              }
            : offrePossible
              ? {
                  titre: 'Pour noter une offre acceptée',
                  criteres: criteresOffre(nbVisites, offresOuvertes.length),
                }
              : undefined
        }
        suivante={
          aide === null
            ? undefined
            : {
                libelle: libelleEtapeAcquereur(aide.suivante),
                onPasser: () => changement.demander(affiche, aide.suivante),
                desactive: changement.enCours !== null,
                principal: true,
              }
        }
        choix={
          actif
            ? {
                onChoisir: (valeur) => {
                  if (estEtapeAcquereur(valeur)) changement.demander(affiche, valeur)
                },
                desactive: changement.enCours !== null,
              }
            : undefined
        }
        // « Renseigner le budget › » ouvre la recherche, le champ prêt ; « Proposer un bien › »
        // mène à l'onglet Biens proposés.
        onRenseigner={(info) => {
          if (!estInfoPassageAcquereur(info)) return
          if (info === 'biens_proposes') {
            choisirOnglet('biens')
            return
          }
          modifier(info)
        }}
      />
      {etapesVecues}
      {offrePossible && (
        <div className="mt-3">
          <Bouton onClick={offreAcceptee}>Offre acceptée…</Bouton>
        </div>
      )}
      {projet.etat === 'gagne' && (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-base text-encre">
            {offreBien === null ? '' : `Bien retenu : ${adresseBien(offreBien)}. `}
            {transaction !== null && transaction.etat === 'en_cours'
              ? 'Le compromis, le financement et l’acte se suivent dans le dossier de vente ; une vente annulée rouvre ce projet.'
              : 'L’offre est acceptée.'}
          </p>
          <div>
            {transaction !== null ? (
              <LienBouton variante="secondaire" icone="document" vers={`/ventes/${transaction.id}`}>
                Dossier de vente
              </LienBouton>
            ) : (
              <Bouton variante="secondaire" disabled={envoi} onClick={reprendre}>
                {envoi ? 'Reprise…' : 'Annuler l’offre et reprendre la recherche'}
              </Bouton>
            )}
          </div>
        </div>
      )}
    </div>
  )

  const horsPipeline = horsDuPipeline && (
    <Carte titre="Hors du pipeline">
      <dl className="divide-y divide-bord">
        <Information nom="Étape atteinte">{libelleEtapeAcquereur(projet.etape)}</Information>
        {projet.etat === 'perdu' && (
          <Information nom="Motif">
            {libelleMotifPerteAcquereur(projet.motif_perte)}
            {projet.motif_perte_detail !== '' && (
              <span className="block text-sm text-encre-douce">{projet.motif_perte_detail}</span>
            )}
          </Information>
        )}
      </dl>
      {etapesVecues}
      <div className="mt-4">
        <Bouton variante="secondaire" disabled={envoi} onClick={reprendre}>
          {envoi ? 'Reprise…' : 'Remettre dans le pipeline'}
        </Bouton>
      </div>
    </Carte>
  )

  // Contact : l'acquéreur, le co-acquéreur (ajouter, retirer), l'origine de la demande.
  const contacts = (
    <CarteContactsProjet contact={contact} coAcquereur={affiche.coAcquereur}>
      {!archive && contact !== null && (
        <div className="flex flex-wrap gap-2">
          {affiche.coAcquereur === null ? (
            <Bouton variante="discret" icone="ajouter" onClick={() => setCoAcquereur(true)}>
              Ajouter un co-acquéreur
            </Bouton>
          ) : (
            <Bouton variante="discret" disabled={envoi} onClick={() => choisirCoAcquereur(null)}>
              Retirer le co-acquéreur
            </Bouton>
          )}
        </div>
      )}
      {coAcquereur && contact !== null && (
        <div className="flex flex-col gap-2">
          <SelecteurContact
            libelle="Chercher le co-acquéreur"
            sauf={contact.id}
            autoFocus
            onChoisir={choisirCoAcquereur}
          />
          <div>
            <Bouton variante="discret" onClick={() => setCoAcquereur(false)}>
              Fermer la recherche
            </Bouton>
          </div>
        </div>
      )}
      {(projet.origine !== null || projet.portail !== '' || projet.recue_le !== null) && (
        <dl className="divide-y divide-bord border-t border-bord">
          {(projet.origine !== null || projet.portail !== '') && (
            <Information nom="Origine">{resumeOrigine(projet)}</Information>
          )}
          {projet.recue_le !== null && (
            <Information nom="Reçue le">{momentReception(projet.recue_le)}</Information>
          )}
        </dl>
      )}
    </CarteContactsProjet>
  )

  const prochaineAction =
    suite.forme === 'phrase' ? (
      // Rien pour ce projet, mais le contact a une action ailleurs : une phrase grise.
      <Carte titre="Prochaine action">
        <p className="text-sm text-encre-douce">{suite.phrase}</p>
      </Carte>
    ) : (
      <ProchaineTacheFiche
        fiche={{ projet: origine }}
        version={version}
        onChangement={toutRelire}
        libelle="Prochaine action"
        vide={ALERTE_PROJET}
        alerte={actif}
        masquerSiVide={suite.forme !== 'alerte'}
        libelleCreer={PLANIFIER_PROJET}
        etendue={!telephone}
        lectureSeule={archive}
      />
    )
  const ligneDates = (
    <p className="text-sm text-encre-douce">{ligneDatesFiche(projet, aujourdhui, true)}</p>
  )
  const lienOnglet = (cible: OngletProjet, texte: string) => (
    <button
      type="button"
      onClick={() => choisirOnglet(cible)}
      className="inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
    >
      {texte}
    </button>
  )
  const resume = resumeRecherche(projet)

  function contenuOnglet(choisi: OngletProjet): ReactNode {
    switch (choisi) {
      case 'vue':
      case 'details':
        return (
          <>
            {telephone && prochaineAction}
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
              {!telephone && prochaineAction}
              {contacts}
              {bienOrigine !== null ? (
                <CarteBienProjet titre="Bien concerné" bien={bienOrigine} cartes={cartes} />
              ) : (
                <Carte titre="Sélection" action={lienOnglet('biens', 'Voir ›')}>
                  <p className="text-sm text-encre-douce">
                    {proposes.length === 0
                      ? 'Aucun bien proposé pour l’instant.'
                      : `${proposes.length} ${proposes.length > 1 ? 'biens proposés' : 'bien proposé'}.`}
                  </p>
                </Carte>
              )}
            </div>
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <Carte titre="Sa recherche" action={lienOnglet('recherche', 'Tout voir ›')}>
                {resume === '' ? (
                  <p className="text-sm text-encre-douce">
                    Rien de noté pour l'instant : le budget, les critères et le financement se
                    notent avec « Modifier la recherche », dans le menu « … ».
                  </p>
                ) : (
                  <p className="text-base text-encre">{resume}</p>
                )}
                {projet.financement !== null && (
                  <p className="mt-1 text-sm text-encre-douce">
                    {libelleFinancement(projet.financement)}
                  </p>
                )}
              </Carte>
              <DerniersEchanges
                lien={{ projetAcquereurId: projet.id }}
                version={version}
                onToutVoir={() => choisirOnglet('activite')}
              />
            </div>
          </>
        )
      case 'activite':
        return (
          <>
            {!archive && (
              <InviteEchange
                contact={personnes[0] ?? null}
                brouillon={brouillonEnAttente(ficheEchange(lienDeFiche({ projet: origine })))}
                onOuvrir={(type) =>
                  echange.ouvrir({ fiche: { projet: origine }, contacts: personnes, type })
                }
              />
            )}
            <SectionTaches
              projet={origine}
              version={version}
              onChangement={toutRelire}
              titre="À venir"
              limite={TACHES_DANS_ACTIVITE}
              // La prochaine action est dans la Vue d'ensemble : elle n'est pas répétée.
              sansLaPremiere
              onVoirTout={() => choisirOnglet('taches')}
              vide={videTachesProjet(suite, 'a_venir', archive)}
              libelleAjout={PLANIFIER_PROJET}
            />
            <SectionJournal
              projet={origine}
              version={version}
              onChangement={toutRelire}
              historique
            />
          </>
        )
      case 'biens':
        // Maquette p03 : les offres d'abord, puis la sélection et les biens correspondants.
        return (
          <>
            <SectionOffres
              cible={cibleOffre}
              lectureSeule={!actif}
              version={version}
              onChangement={toutRelire}
            />
            <BiensProposes
              titre="Sélection"
              projetId={projet.id}
              proposes={proposes}
              lectureSeule={!actif}
              onChangement={toutRelire}
            />
            <BiensCorrespondants
              projet={projet}
              contact={contact}
              version={version}
              onChangement={toutRelire}
              lectureSeule={!actif}
            />
          </>
        )
      case 'taches':
        return (
          <SectionTaches
            projet={origine}
            version={version}
            onChangement={toutRelire}
            vide={videTachesProjet(suite, 'taches', archive)}
            libelleAjout={PLANIFIER_PROJET}
          />
        )
      case 'recherche':
        return (
          <>
            <Carte
              titre="Sa recherche"
              action={
                archive ? undefined : (
                  <Bouton variante="discret" icone="modifier" onClick={() => modifier()}>
                    Modifier
                  </Bouton>
                )
              }
            >
              {renseignees.length === 0 && projet.notes === '' ? (
                <p className="text-sm text-encre-douce">
                  Rien de noté pour l'instant. « Modifier » indique le budget, les critères et le
                  financement.
                </p>
              ) : (
                <dl className="divide-y divide-bord">
                  {renseignees.map(([nom, valeur]) => (
                    <Information key={nom} nom={nom}>
                      <span className="break-words whitespace-pre-wrap">{valeur}</span>
                    </Information>
                  ))}
                  {projet.notes !== '' && (
                    <Information nom="Notes">
                      <span className="break-words whitespace-pre-wrap">{projet.notes}</span>
                    </Information>
                  )}
                </dl>
              )}
              {versions !== null && (
                <ResumeHistorique key={projet.id} phrase={versions.resume}>
                  <SuiteChangements
                    lignes={versions.suite}
                    aujourdhui={aujourdhui}
                    mention={suiviDepuisCreation(lignes) ? null : mentionDebut(DEBUT_HISTORIQUE)}
                  />
                </ResumeHistorique>
              )}
            </Carte>
            {ligneDates}
          </>
        )
    }
  }

  const compteurDe: Partial<Record<OngletProjet, number | null | undefined>> = {
    activite: compteurs?.activites,
    biens: proposes.length,
    taches: compteurs?.taches,
  }

  const fenetres = (
    <>
      {changement.fenetre}
      {modification && (
        <FormulaireRecherche
          projet={projet}
          champ={champ}
          onFermer={() => setModification(false)}
          onEnregistre={() => {
            setModification(false)
            toutRelire()
          }}
        />
      )}
      {sortie !== null && (
        <SortieProjetAcquereur
          projetId={projet.id}
          genre={sortie}
          onFermer={() => setSortie(null)}
          onFait={() => {
            setSortie(null)
            toutRelire()
          }}
        />
      )}
      {offre && (
        <FenetreOffre
          cible={cibleOffre}
          onFermer={() => setOffre(false)}
          onFait={() => {
            setOffre(false)
            toutRelire()
          }}
        />
      )}
      {acceptation !== null && (
        // Comme depuis la rubrique Offres : la vente s'ouvre, puis sa fiche.
        <FenetreAcceptation
          offre={acceptation.offre}
          tours={acceptation.tours}
          onFermer={() => setAcceptation(null)}
          onFait={() => {
            setAcceptation(null)
            toutRelire()
          }}
        />
      )}
      <FenetreModale
        ouverte={archivage}
        titre="Archiver ce projet ?"
        onFermer={() => setArchivage(false)}
        pied={
          <>
            <Bouton pleineLargeur disabled={envoi} onClick={archiver}>
              {envoi ? 'Archivage…' : 'Archiver'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setArchivage(false)}>
              Annuler
            </Bouton>
          </>
        }
      >
        <p className="text-base text-encre">
          L'archivage sert à retirer un projet saisi par erreur ou en double : il disparaît du
          pipeline et des fiches. Pour une recherche qui n'aboutit pas, utilisez plutôt « Perdu » ou
          « À recontacter » : le motif est gardé pour les statistiques.
        </p>
      </FenetreModale>
    </>
  )

  return (
    <Page
      fiche
      titre={titre}
      enTete={
        <EnTetePage
          fil={[
            { libelle: 'Projets', vers: '/projets' },
            { libelle: 'Acquéreurs', vers: RETOUR.vers },
            { libelle: acquereur ?? 'Projet d’achat' },
          ]}
          {...(parcours === null || position === null
            ? {}
            : {
                parcours: {
                  position,
                  quoi: 'la colonne du pipeline',
                  enCours: parcours.enCours,
                  ...(parcours.onPrecedent === undefined
                    ? {}
                    : { onPrecedent: parcours.onPrecedent }),
                  ...(parcours.onSuivant === undefined ? {} : { onSuivant: parcours.onSuivant }),
                },
              })}
          surtitre={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {pastille !== null && <Etiquette genre={pastille.genre}>{pastille.texte}</Etiquette>}
              <span>{enTete.surtitre}</span>
            </span>
          }
          titre={enTete.titre}
          {...(telephone
            ? {}
            : {
                autresActions: (
                  <LienBouton
                    icone="telephone"
                    variante="secondaire"
                    href={appel.lien}
                    aria-label={appel.annonce}
                  >
                    Appeler
                  </LienBouton>
                ),
                ...(archive
                  ? {}
                  : {
                      action: (
                        <Bouton
                          icone="journal"
                          onClick={() =>
                            echange.ouvrir({ fiche: { projet: origine }, contacts: personnes })
                          }
                        >
                          Consigner un échange
                        </Bouton>
                      ),
                    }),
              })}
          {...(menu.length === 0
            ? {}
            : { menu: { libelle: 'Autres actions sur le projet', elements: menu } })}
        >
          {etapes}
          <Onglets
            libelle="Rubriques du projet"
            forme="soulignee"
            options={ONGLETS.map((valeur) => ({
              valeur,
              libelle: LIBELLES_ONGLETS_PROJET[valeur],
              compteur: compteurDe[valeur],
            }))}
            valeur={onglet}
            onChange={choisirOnglet}
            panneau="onglets-fiche-projet"
          />
        </EnTetePage>
      }
    >
      {message}
      {horsPipeline}
      <div
        id="onglets-fiche-projet"
        role="tabpanel"
        aria-labelledby={`onglets-fiche-projet-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {contenuOnglet(onglet)}
      </div>
      {telephone && (
        <BarreActionsFiche
          libelle={`Actions sur ${titre}`}
          avertissement={mentionOpposition(contact)}
        >
          <div className="flex flex-[2]">
            {/* Un seul bouton bleu : « Passer à … » ou « Offre acceptée… » l'est quand il est là. */}
            <LienAction
              libelle="Appeler"
              icone="telephone"
              variante={actif ? 'secondaire' : 'principal'}
              href={appel.lien}
              annonce={appel.annonce}
            />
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
            onClick={
              archive
                ? undefined
                : () => echange.ouvrir({ fiche: { projet: origine }, contacts: personnes })
            }
          />
        </BarreActionsFiche>
      )}
      {fenetres}
      {echange.fenetre}
    </Page>
  )
}
