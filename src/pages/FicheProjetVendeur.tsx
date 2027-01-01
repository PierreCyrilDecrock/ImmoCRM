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
import EnTetePage from '../components/EnTetePage'
import LienBouton from '../components/LienBouton'
import type { ElementMenu } from '../components/MenuActions'
import Onglets from '../components/Onglets'
import Message from '../components/Message'
import ResumeHistorique from '../components/ResumeHistorique'
import SuiteChangements from '../components/SuiteChangements'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import SectionJournal from '../features/activites/SectionJournal'
import { cartesDeLAppareil } from '../features/aujourdhui/journee'
import { libelleType } from '../features/biens/biens'
import DerniersEchanges from '../features/contacts/DerniersEchanges'
import { nomComplet } from '../features/contacts/contacts'
import { mentionOpposition } from '../features/contacts/consentement'
import { estPortable, lienSms } from '../features/contacts/telephone'
import { appelFiche } from '../features/liens/appel-fiche'
import { lireCompteursFiche, type CompteursFiche } from '../features/liens/compteurs-fiche'
import { CarteBienProjet, CarteContactsProjet } from '../features/liens/CartesProjet'
import {
  anciensOngletsProjet,
  enTeteProjetVendeur,
  LIBELLES_ONGLETS_PROJET,
  ongletsProjet,
  pastilleEtatProjet,
  ALERTE_PROJET,
  PLANIFIER_PROJET,
  videTachesProjet,
  type OngletProjet,
} from '../features/liens/fiche-projet'
import { useSuiteProjet } from '../features/liens/suite-projet'
import BandeauDiffusion from '../features/mandats/BandeauDiffusion'
import CarteMandat from '../features/mandats/CarteMandat'
import { useMandatsLies } from '../features/mandats/mandats-lies'
import { useChangementEtape } from '../features/projets/changement-etape'
import { LIGNE_DELAI, lignesLeProjet } from '../features/projets/fiche-projet-vendeur'
import FormulaireProjetVendeur from '../features/projets/FormulaireProjetVendeur'
import {
  aideEtapeSuivante,
  ancienneteFrise,
  estEtapeVendeur,
  estRenseignable,
  ETAPES_VENDEUR,
  libelleEtape,
  libelleMotifPerte,
  libelleTypeMandat,
  resumeEtat,
  type InfoRenseignable,
} from '../features/projets/pipeline-vendeur'
import {
  archiverProjetVendeur,
  completerProjets,
  lireProjetVendeur,
  reprendreProjetVendeur,
  type ProjetVendeurAffiche,
} from '../features/projets/projets-vendeurs'
import SortieProjet from '../features/projets/SortieProjet'
import EtapesVecues from '../features/historique/EtapesVecues'
import EvolutionEstimation from '../features/historique/EvolutionEstimation'
import { suiviDepuisCreation } from '../features/historique/passages'
import { reportsEcheance } from '../features/historique/suites'
import { useHistorique } from '../features/historique/use-historique'
import { avecDurees, vieProjet } from '../features/historique/vie'
import { lienDeFiche } from '../features/liens/fiche-origine'
import InviteEchange from '../features/saisie/InviteEchange'
import { useFenetreEchange } from '../features/saisie/fenetre-echange'
import { brouillonEnAttente, ficheEchange } from '../features/saisie/echange'
import { ficheDeProjetVendeur } from '../features/saisie/fiches-consultees'
import { useConsultation } from '../features/saisie/recents'
import ProchaineTacheFiche from '../features/taches/ProchaineTacheFiche'
import SectionTaches from '../features/taches/SectionTaches'
import { dateDuJour, formaterDate } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { etatsEtapes, titrePassage } from '../lib/etapes'
import {
  ligneDatesFiche,
  useOngletFiche,
  useParcoursFiche,
  useRaccourcisFiche,
  useTitreChargement,
} from '../lib/fiche'
import { formaterPrix } from '../lib/nombres'
import { cleDeLEtat } from '../lib/parcours'
import { texteMotifVente } from '../lib/propositions'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; affiche: ProjetVendeurAffiche }

const RETOUR = { vers: '/projets?onglet=vendeurs', libelle: 'Projets' }

/** Nombre de tâches à venir montrées dans l'onglet Activité (les autres sont dans Tâches). */
const TACHES_DANS_ACTIVITE = 3

const ONGLETS = ongletsProjet('vendeur')
const ANCIENS_ONGLETS = anciensOngletsProjet('vendeur')

const CHAMPS_HISTORIQUE = [
  'etape',
  'sortie',
  'estimation',
  'prix_espere',
  'echeance_souhaitee',
  'avis_remis_le',
]

const prix = (montant: number | null) => (montant === null ? null : formaterPrix(montant))

/**
 * Fiche d'un projet de vente (étape H.12, maquette p02). En-tête sur toute la largeur : le
 * fil « Projets › Vendeurs › vendeur » et, depuis le pipeline sur ordinateur, « 2 sur 3 dans
 * « Estimation » » avec deux flèches (K, J) ; « Projet de vente · vendeur » au-dessus du bien
 * en titre ; Appeler, « Consigner un échange » (le bouton bleu) et le menu « … » (À
 * recontacter…, Perdu…, Remettre dans le pipeline, Modifier le projet, Archiver). Dessous, la
 * frise des étapes avec la durée de l'étape en cours, « Pour passer à Suivi : » et ses
 * critères, « Passer à Suivi ». Puis les onglets, gardés dans l'adresse (touches 1 à 4) : Vue
 * d'ensemble (prochaine action, contact, bien, le projet, derniers échanges), Activité,
 * Tâches, Détails et notes. Au téléphone, Appeler, SMS et Consigner sont en bas de l'écran.
 */
export default function FicheProjetVendeur() {
  const { id = '' } = useParams()
  // Pendant la lecture : le titre de la ligne touchée, sinon « Projet de vente ».
  const titreChargement = useTitreChargement('Projet de vente')
  const taille = useTailleEcran()
  const ordinateur = taille === 'ordinateur'
  const telephone = taille === 'telephone'
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [compteurs, setCompteurs] = useState<CompteursFiche | null>(null)
  const [modification, setModification] = useState(false)
  /** Le champ à ouvrir, quand la fenêtre s'ouvre depuis un critère manquant. */
  const [champ, setChamp] = useState<InfoRenseignable | undefined>(undefined)
  const [sortie, setSortie] = useState<'a_recontacter' | 'perdu' | null>(null)
  const [archivage, setArchivage] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [cartes] = useState(() => cartesDeLAppareil(navigator.userAgent))
  const toutRelire = () => setVersion((v) => v + 1)
  // « Consigner un échange » : la fenêtre en trois étapes (étape H.4).
  const echange = useFenetreEchange(toutRelire)
  const changement = useChangementEtape(toutRelire)
  const aujourdhui = dateDuJour()
  // Ce qui est prévu pour le projet, ou pour son contact ailleurs : carte orange ou phrase grise.
  const projetLu = etat.phase === 'pret' ? etat.affiche.projet : null
  const suite = useSuiteProjet({
    lien: { genre: 'vendeur', id },
    contact: etat.phase === 'pret' ? etat.affiche.contact : null,
    actif: projetLu !== null && projetLu.etat === 'actif' && projetLu.archived_at === null,
    aujourdhui,
    version,
    pret: etat.phase === 'pret',
  })
  useConsultation(etat.phase === 'pret' ? ficheDeProjetVendeur(etat.affiche) : null)
  // Ses étapes, ses montants et ses dates d'hier : lus après la fiche, qui ne les attend pas.
  const historique = useHistorique(
    projetLu === null ? null : { objet: 'projets_vendeurs', ids: [id], champs: CHAMPS_HISTORIQUE },
    version,
  )
  // Le mandat du projet : bandeau « Diffusion bloquée » et carte dans l'onglet Détails.
  const mandats = useMandatsLies({ projetId: id }, version)

  const location = useLocation()
  const [onglet, choisirOnglet] = useOngletFiche(ONGLETS, ANCIENS_ONGLETS)
  // Le parcours de la colonne du pipeline d'où l'on vient.
  const parcours = useParcoursFiche({
    domaine: 'projets-vendeurs',
    id,
    actif: ordinateur,
    chemin: (voisin) => `/projets/vendeurs/${voisin}`,
    echec: "Le projet suivant n'a pas pu être lu.",
  })
  useRaccourcisFiche({ onglets: ONGLETS, choisir: choisirOnglet, parcours })

  useEffect(() => {
    let actif = true
    async function charger(): Promise<Etat> {
      const client = exigerSupabase()
      const lu = await lireProjetVendeur(client, id)
      if (!lu.ok) return { phase: 'erreur', message: lu.erreur.message }
      const complet = await completerProjets(client, [lu.donnees])
      if (!complet.ok) return { phase: 'erreur', message: complet.erreur.message }
      const affiche = complet.donnees[0]
      return affiche === undefined
        ? { phase: 'erreur', message: 'Projet introuvable.' }
        : { phase: 'pret', affiche }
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
    void lireCompteursFiche(exigerSupabase(), { projetVendeurId: id }).then((lus) => {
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
      <Page fiche titre="Projet de vente" retour={RETOUR}>
        <Message genre="erreur">Le projet n'a pas pu être ouvert. {etat.message}</Message>
      </Page>
    )
  }

  const { affiche } = etat
  const { projet, contact, bien } = affiche
  const archive = projet.archived_at !== null
  const actif = projet.etat === 'actif' && !archive
  const dansLePipeline = (projet.etat === 'actif' || projet.etat === 'gagne') && !archive
  const aide = actif ? aideEtapeSuivante(projet, contact?.source ?? null) : null
  const origine = { lien: { genre: 'vendeur' as const, id: projet.id }, contact, bien }
  const titre = bien === null ? 'Projet de vente' : `Vente — ${bien.adresse}`
  const vendeur = contact === null ? null : nomComplet(contact)
  // « Maison, 80 avenue du Test » : le type du bien devant son adresse (maquette p02).
  const enTete = enTeteProjetVendeur(
    bien === null ? null : `${libelleType(bien.type)}, ${bien.adresse}`,
    vendeur,
  )
  const pastille = pastilleEtatProjet({
    etat: projet.etat,
    archive,
    recontacterLe: projet.recontacter_le,
    gagne: resumeEtat(projet),
  })
  const appel = appelFiche(contact === null ? [] : [contact], 'contact introuvable')
  const portable = contact?.telephones.find(estPortable) ?? contact?.telephones[0]
  const lignes = historique.phase === 'pret' ? historique.lignes : []
  const vie = vieProjet('vente', lignes, projet, aujourdhui)
  const echeance = reportsEcheance(lignes, suiviDepuisCreation(lignes), aujourdhui)
  const horsDuPipeline = (projet.etat === 'a_recontacter' || projet.etat === 'perdu') && !archive
  // « 2 sur 3 dans « Estimation » » : la colonne du pipeline d'où l'on vient.
  const colonne = cleDeLEtat(location.state)
  const position =
    parcours === null
      ? null
      : colonne !== null && estEtapeVendeur(colonne)
        ? `${parcours.position} dans « ${libelleEtape(colonne)} »`
        : parcours.position

  function modifier(info?: InfoRenseignable) {
    setChamp(info)
    setModification(true)
  }

  async function reprendre() {
    setEnvoi(true)
    const resultat = await reprendreProjetVendeur(exigerSupabase(), projet.id)
    setEnvoi(false)
    if (!resultat.ok) {
      notifier('erreur', `La reprise a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', `Projet repris, à l’étape « ${libelleEtape(projet.etape)} »`)
    toutRelire()
  }

  async function archiver() {
    setEnvoi(true)
    const resultat = await archiverProjetVendeur(exigerSupabase(), projet.id)
    setEnvoi(false)
    setArchivage(false)
    if (!resultat.ok) {
      notifier('erreur', `L'archivage a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Projet archivé')
    toutRelire()
  }

  const informations: [string, string | null][] = [
    ['Motif de la vente', texteMotifVente(projet) || null],
    [
      'Vendu idéalement avant le',
      projet.echeance_souhaitee === null ? null : formaterDate(projet.echeance_souhaitee),
    ],
    ['Prix espéré par le vendeur', prix(projet.prix_espere)],
    [
      'Estimation',
      projet.estimation_basse === null && projet.estimation_haute === null
        ? null
        : `${prix(projet.estimation_basse) ?? '?'} à ${prix(projet.estimation_haute) ?? '?'}${
            projet.estimation_le === null ? '' : `, le ${formaterDate(projet.estimation_le)}`
          }`,
    ],
    [
      'Avis de valeur remis le',
      projet.avis_remis_le === null ? null : formaterDate(projet.avis_remis_le),
    ],
    [
      'Autres agences consultées',
      projet.agences_consultees === '' ? null : projet.agences_consultees,
    ],
    [
      'Mandat signé ailleurs',
      projet.mandat_ailleurs
        ? projet.mandat_ailleurs_fin === null
          ? 'Oui'
          : `Oui, jusqu’au ${formaterDate(projet.mandat_ailleurs_fin)}`
        : null,
    ],
    [
      'Mandat',
      // Le mandat suivi par le CRM a sa carte ; ce résumé reste pour un projet sans mandat noté.
      projet.mandat_type === null || (mandats.phase === 'pret' && mandats.actif !== null)
        ? null
        : `${libelleTypeMandat(projet.mandat_type)}${projet.mandat_le === null ? '' : `, signé le ${formaterDate(projet.mandat_le)}`}`,
    ],
  ]
  const renseignees = informations.filter((info): info is [string, string] => info[1] !== null)

  const message = (
    <>
      {archive && (
        <Message genre="info">
          Ce projet est archivé depuis le {formaterDate(projet.archived_at)} : il n'apparaît plus
          dans le pipeline ni sur les fiches.
        </Message>
      )}
      {mandats.phase === 'pret' && mandats.actif !== null && (
        <BandeauDiffusion
          mandat={mandats.actif}
          aujourdhui={aujourdhui}
          onChangement={toutRelire}
          lectureSeule={archive}
        />
      )}
    </>
  )

  // Le menu « … » (maquette p02) : sortir du pipeline ou y revenir, modifier, archiver.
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
                onChoisir: () => void reprendre(),
              },
            ]
          : []),
        { libelle: 'Modifier le projet', icone: 'modifier', onChoisir: () => modifier() },
        { libelle: 'Archiver', icone: 'archiver', onChoisir: () => setArchivage(true) },
      ]

  // La frise des étapes, ce qu'il faut pour la suivante et le bouton qui y fait passer.
  const etapes = dansLePipeline && (
    <div className="rounded-2xl bg-creux/60 p-4 ring-1 ring-bord md:p-5">
      <BarreEtapes
        etapes={avecDurees(
          etatsEtapes(ETAPES_VENDEUR, projet.etape, projet.etat === 'gagne'),
          vie?.durees,
        )}
        anciennete={
          projet.etat === 'actif'
            ? ancienneteFrise(projet.etape_le, aujourdhui, vie?.joursEnCours)
            : undefined
        }
        passage={
          aide === null
            ? undefined
            : { titre: titrePassage(libelleEtape(aide.suivante)), criteres: aide.criteres }
        }
        suivante={
          aide === null
            ? undefined
            : {
                libelle: libelleEtape(aide.suivante),
                onPasser: () => changement.demander(affiche, aide.suivante),
                desactive: changement.enCours !== null,
                principal: true,
              }
        }
        choix={{
          onChoisir: (valeur) => {
            if (estEtapeVendeur(valeur)) changement.demander(affiche, valeur)
          },
          desactive: changement.enCours !== null,
        }}
        // « Renseigner le motif de la vente › » : la fenêtre du projet, le champ prêt.
        onRenseigner={
          archive
            ? undefined
            : (info) => {
                if (estRenseignable(info)) modifier(info)
              }
        }
      />
      <EtapesVecues key={projet.id} etat={historique} vie={vie} aujourdhui={aujourdhui} />
    </div>
  )

  const horsPipeline = horsDuPipeline && (
    <Carte titre="Hors du pipeline">
      <dl className="divide-y divide-bord">
        <Information nom="Étape atteinte">{libelleEtape(projet.etape)}</Information>
        {projet.etat === 'perdu' && (
          <Information nom="Motif">
            {libelleMotifPerte(projet.motif_perte)}
            {projet.motif_perte_detail !== '' && (
              <span className="block text-sm text-encre-douce">{projet.motif_perte_detail}</span>
            )}
          </Information>
        )}
      </dl>
      <EtapesVecues key={projet.id} etat={historique} vie={vie} aujourdhui={aujourdhui} />
      <div className="mt-4">
        <Bouton variante="secondaire" disabled={envoi} onClick={() => void reprendre()}>
          {envoi ? 'Reprise…' : 'Remettre dans le pipeline'}
        </Bouton>
      </div>
    </Carte>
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
  const leProjet = lignesLeProjet(projet, contact, aujourdhui)

  function contenuOnglet(choisi: OngletProjet): ReactNode {
    switch (choisi) {
      case 'vue':
      case 'biens':
      case 'recherche':
        return (
          <>
            {telephone && prochaineAction}
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
              {!telephone && prochaineAction}
              <CarteContactsProjet contact={contact} />
              {bien !== null ? (
                <CarteBienProjet bien={bien} cartes={cartes} />
              ) : (
                <Carte titre="Bien">
                  <p className="text-sm text-encre-douce">Bien introuvable.</p>
                </Carte>
              )}
            </div>
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <Carte
                titre="Le projet"
                action={
                  <button
                    type="button"
                    onClick={() => choisirOnglet('details')}
                    className="inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
                  >
                    Détails ›
                  </button>
                }
              >
                {leProjet.length === 0 ? (
                  <p className="text-sm text-encre-douce">
                    Rien de noté pour l'instant : le motif, le délai et l'estimation se notent avec
                    « Modifier le projet », dans le menu « … ».
                  </p>
                ) : (
                  <dl className="divide-y divide-bord">
                    {leProjet.map(([nom, valeur]) => (
                      <Information
                        key={nom}
                        nom={nom}
                        suite={
                          nom === LIGNE_DELAI && echeance !== null ? (
                            <ResumeHistorique key={projet.id} phrase={echeance.resume}>
                              <SuiteChangements lignes={echeance.suite} aujourdhui={aujourdhui} />
                            </ResumeHistorique>
                          ) : undefined
                        }
                      >
                        {valeur}
                      </Information>
                    ))}
                  </dl>
                )}
                <EvolutionEstimation
                  key={projet.id}
                  projet={projet}
                  lignes={lignes}
                  aujourdhui={aujourdhui}
                />
              </Carte>
              <DerniersEchanges
                lien={{ projetVendeurId: projet.id }}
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
                contact={origine.contact}
                brouillon={brouillonEnAttente(ficheEchange(lienDeFiche({ projet: origine })))}
                onOuvrir={(type) => echange.ouvrir({ fiche: { projet: origine }, type })}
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
      case 'details':
        return (
          <>
            {(projet.etat === 'gagne' ||
              (mandats.phase === 'pret' &&
                (mandats.actif !== null || mandats.termines.length > 0))) && (
              <CarteMandat
                etat={mandats}
                aujourdhui={aujourdhui}
                projet={{ projet, prixBien: bien?.prix ?? null }}
                onChangement={toutRelire}
                lectureSeule={archive}
              />
            )}
            <Carte
              titre="Le projet"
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
                  Rien de noté pour l'instant. « Modifier » ajoute le motif, le délai, le prix
                  espéré ou la concurrence.
                </p>
              ) : (
                <dl className="divide-y divide-bord">
                  {renseignees.map(([nom, valeur]) => (
                    <Information key={nom} nom={nom}>
                      {valeur}
                    </Information>
                  ))}
                  {projet.notes !== '' && (
                    <Information nom="Notes">
                      <span className="break-words whitespace-pre-wrap">{projet.notes}</span>
                    </Information>
                  )}
                </dl>
              )}
            </Carte>
            {ligneDates}
          </>
        )
    }
  }

  const compteurDe: Partial<Record<OngletProjet, number | null | undefined>> = {
    activite: compteurs?.activites,
    taches: compteurs?.taches,
  }

  const fenetres = (
    <>
      {changement.fenetre}
      {modification && (
        <FormulaireProjetVendeur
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
        <SortieProjet
          projet={projet}
          genre={sortie}
          onFermer={() => setSortie(null)}
          onFait={() => {
            setSortie(null)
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
            <Bouton pleineLargeur disabled={envoi} onClick={() => void archiver()}>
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
          pipeline et des fiches. Pour un projet qui n'aboutit pas, utilisez plutôt « Perdu » ou « À
          recontacter » : le motif est gardé pour les statistiques.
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
            { libelle: 'Vendeurs', vers: RETOUR.vers },
            { libelle: vendeur ?? 'Projet de vente' },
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
                          onClick={() => echange.ouvrir({ fiche: { projet: origine } })}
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
            {/* Un seul bouton bleu : « Passer à … » l'est quand il est là. */}
            <LienAction
              libelle="Appeler"
              icone="telephone"
              variante={aide === null ? 'principal' : 'secondaire'}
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
            onClick={archive ? undefined : () => echange.ouvrir({ fiche: { projet: origine } })}
          />
        </BarreActionsFiche>
      )}
      {fenetres}
      {echange.fenetre}
    </Page>
  )
}
