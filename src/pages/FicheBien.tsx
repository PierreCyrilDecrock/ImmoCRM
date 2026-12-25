import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import Bouton from '../components/Bouton'
import EtatChargement from '../components/EtatChargement'
import FenetreModale from '../components/FenetreModale'
import LienAction from '../components/LienAction'
import type { ElementMenu } from '../components/MenuActions'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import SectionAcquereursDuBien from '../features/acquereurs/SectionAcquereursDuBien'
import SectionJournal from '../features/activites/SectionJournal'
import { cartesDeLAppareil, lienItineraire } from '../features/aujourdhui/journee'
import {
  adresseBien,
  archiverBien,
  lireBien,
  listerPrixBien,
  restaurerBien,
  type Bien,
  type PrixBien,
} from '../features/biens/biens'
import DetailsBien from '../features/biens/DetailsBien'
import EnTeteBien from '../features/biens/EnTeteBien'
import {
  ANCIENS_ONGLETS_BIEN,
  LIBELLES_ONGLETS_BIEN,
  ONGLETS_BIEN,
  RIEN_D_AUTRE_BIEN,
  type OngletBien,
} from '../features/biens/fiche-bien'
import { lirePageBiens } from '../features/biens/lecture-biens'
import { adresseBiensMemorisee } from '../features/biens/liste-biens'
import { type EtatProprietaires } from '../features/biens/ProprietairesBien'
import { listerProprietaires } from '../features/biens/proprietaires'
import VueEnsembleBien from '../features/biens/VueEnsembleBien'
import { appelFiche } from '../features/liens/appel-fiche'
import { lireCompteursBien, type CompteursBien } from '../features/liens/compteurs-fiche'
import { avertissementArchivage } from '../features/biens/dossier-en-cours'
import { useVenteEnCours } from '../features/transactions/use-vente-en-cours'
import { lienDeFiche } from '../features/liens/fiche-origine'
import BandeauDiffusion from '../features/mandats/BandeauDiffusion'
import { useMandatsLies } from '../features/mandats/mandats-lies'
import NouveauProjetVendeur from '../features/projets/NouveauProjetVendeur'
import AcquereursCorrespondants from '../features/rapprochement/AcquereursCorrespondants'
import { brouillonEnAttente, ficheEchange } from '../features/saisie/echange'
import { useFenetreEchange } from '../features/saisie/fenetre-echange'
import { ficheDeBien } from '../features/saisie/fiches-consultees'
import InviteEchange from '../features/saisie/InviteEchange'
import { useConsultation } from '../features/saisie/recents'
import SectionTaches from '../features/taches/SectionTaches'
import FenetreOffre from '../features/transactions/FenetreOffre'
import { useCibleOffreBien } from '../features/transactions/cible-offre-bien'
import OffresDuBien from '../features/transactions/OffresDuBien'
import { dateDuJour, formaterDate } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import {
  ligneDatesFiche,
  useOngletFiche,
  useParcoursFiche,
  useRaccourcisFiche,
  useTitreChargement,
} from '../lib/fiche'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  /** `prix` : l'historique, le plus récent d'abord ; `null` s'il n'a pas pu être lu. */
  | { phase: 'pret'; bien: Bien; prix: PrixBien[] | null }

/** « ‹ Biens » ramène à l'onglet laissé (Biens ou Archivés), avec ses filtres gardés. */
function retourListe() {
  return { vers: adresseBiensMemorisee(), libelle: 'Biens' }
}

/** Nombre de tâches à venir montrées dans l'onglet Activité (les autres sont dans Tâches). */
const TACHES_DANS_ACTIVITE = 3

/** Les fenêtres ouvertes depuis le menu « … ». */
type Fenetre = 'archivage' | 'projet' | 'offre'

/**
 * Fiche d'un bien (étape H.10, maquettes b03 à b05) : un en-tête sur toute la largeur
 * (photo principale, adresse, statut et type de mandat, « T4 · 86 m² · 289 000 € », Copier
 * l'adresse, Itinéraire, Ouvrir le mandat, « Consigner un échange », menu « … »), puis des
 * onglets gardés dans l'adresse (`?onglet=acquereurs`) : Vue d'ensemble, Activité, Acquéreurs,
 * Tâches, Détails et photos (touches 1 à 5). Depuis la liste des biens, sur ordinateur,
 * « 3 sur 20 » et deux flèches (touches K et J). Au téléphone, l'en-tête est compact, les
 * onglets défilent de côté et Itinéraire, Appeler (le propriétaire) et Consigner sont en bas.
 */
export default function FicheBien() {
  const { id = '' } = useParams()
  const naviguer = useNavigate()
  // Pendant la lecture : le titre de la ligne touchée, sinon « Bien ».
  const titreChargement = useTitreChargement('Bien')
  const taille = useTailleEcran()
  const ordinateur = taille === 'ordinateur'
  const telephone = taille === 'telephone'
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [proprietaires, setProprietaires] = useState<EtatProprietaires>({ phase: 'chargement' })
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const [envoi, setEnvoi] = useState(false)
  // Change après chaque geste sur les tâches ou le journal : les rubriques se relisent (une
  // tâche faite depuis la fiche inscrit une activité au journal).
  const [version, setVersion] = useState(0)
  // Change après un ajout ou un retrait de propriétaire, ou un changement de photo.
  const [versionProprietaires, setVersionProprietaires] = useState(0)
  const [versionPhotos, setVersionPhotos] = useState(0)
  const [compteurs, setCompteurs] = useState<CompteursBien | null>(null)
  const [cartes] = useState(() => cartesDeLAppareil(navigator.userAgent))
  const toutRelire = () => setVersion((v) => v + 1)
  // « Consigner un échange » : la fenêtre en trois étapes (étape H.4).
  const echange = useFenetreEchange(toutRelire)
  useConsultation(etat.phase === 'pret' ? ficheDeBien(etat.bien) : null)
  // Le mandat du bien : statut de l'en-tête, bandeau « Diffusion bloquée », carte « Mise en
  // vente » (mandat en cours) et carte « Mandat » de l'onglet Détails (avec l'historique).
  const mandats = useMandatsLies({ bienId: id }, version)
  const venteEnCours = useVenteEnCours(id, version)
  // Les acquéreurs à qui une offre peut venir : « Nouvelle offre » du menu « … ».
  const cibleOffre = useCibleOffreBien(id, version)
  const aujourdhui = dateDuJour()

  const [onglet, choisirOnglet] = useOngletFiche(ONGLETS_BIEN, ANCIENS_ONGLETS_BIEN)
  // Le parcours de la liste : seulement pour une fiche ouverte depuis la liste des biens.
  const parcours = useParcoursFiche({
    domaine: 'biens',
    id,
    actif: ordinateur,
    chemin: (voisin) => `/biens/${voisin}`,
    lirePage: lirePageBiens,
    echec: "Le bien suivant n'a pas pu être lu.",
  })
  useRaccourcisFiche({ onglets: ONGLETS_BIEN, choisir: choisirOnglet, parcours })

  useEffect(() => {
    let actif = true
    async function charger(): Promise<Etat> {
      const client = exigerSupabase()
      const resultat = await lireBien(client, id)
      if (!resultat.ok) return { phase: 'erreur', message: resultat.erreur.message }
      // L'historique des prix : son absence n'empêche pas d'afficher la fiche.
      const historique = await listerPrixBien(client, id)
      return {
        phase: 'pret',
        bien: resultat.donnees,
        prix: historique.ok ? historique.donnees : null,
      }
    }
    void charger().then((suivant) => {
      if (actif) setEtat(suivant)
    })
    return () => {
      actif = false
      setEtat({ phase: 'chargement' })
    }
  }, [id])

  // Les propriétaires : la vue d'ensemble, la barre du bas et Consigner s'en servent.
  useEffect(() => {
    let actif = true
    void listerProprietaires(exigerSupabase(), id).then((resultat) => {
      if (!actif) return
      setProprietaires(
        resultat.ok
          ? { phase: 'pret', proprietaires: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [id, versionProprietaires])

  // Les compteurs des onglets, relus après chaque geste.
  useEffect(() => {
    let actif = true
    void lireCompteursBien(exigerSupabase(), id).then((lus) => {
      if (actif) setCompteurs(lus)
    })
    return () => {
      actif = false
    }
  }, [id, version])

  if (etat.phase !== 'pret') {
    return (
      <Page fiche titre={titreChargement} retour={retourListe()}>
        {etat.phase === 'chargement' ? (
          <EtatChargement silhouettes="fiche" />
        ) : (
          <Message genre="erreur">La fiche n'a pas pu être ouverte. {etat.message}</Message>
        )}
      </Page>
    )
  }

  const { bien, prix } = etat
  const archive = bien.archived_at !== null
  const adresse = adresseBien(bien)
  const lesProprietaires =
    proprietaires.phase === 'pret' ? proprietaires.proprietaires.map((p) => p.contact) : []
  const appel = appelFiche(lesProprietaires, 'aucun propriétaire lié')
  const itineraire = lienItineraire(adresse, cartes)
  const mandatActif = mandats.phase === 'pret' ? mandats.actif : null
  const miseEnGarde = archive
    ? null
    : avertissementArchivage({ mandatActif: mandatActif !== null, venteEnCours })

  function consigner() {
    echange.ouvrir({ fiche: { bien }, contacts: lesProprietaires })
  }

  async function changerArchivage() {
    setEnvoi(true)
    const client = exigerSupabase()
    const resultat = archive
      ? await restaurerBien(client, bien.id)
      : await archiverBien(client, bien.id)
    setEnvoi(false)
    setFenetre(null)
    if (!resultat.ok) {
      notifier('erreur', `L'action a échoué. ${resultat.erreur.message}`)
      return
    }
    setEtat({ phase: 'pret', bien: resultat.donnees, prix })
    notifier('succes', archive ? 'Bien restauré' : 'Bien archivé')
  }

  // Le menu « … » (maquette b03) : Modifier, Archiver (ou Restaurer), Nouveau projet de
  // vente, Nouvelle offre. Une fiche archivée garde Modifier et Restaurer.
  const menu: ElementMenu[] = [
    {
      libelle: 'Modifier',
      icone: 'modifier',
      onChoisir: () => void naviguer(`/biens/${bien.id}/modifier`),
    },
    ...(archive
      ? []
      : [
          {
            libelle: 'Nouveau projet de vente',
            icone: 'ajouter' as const,
            onChoisir: () => setFenetre('projet'),
          },
          {
            libelle: 'Nouvelle offre',
            icone: 'euro' as const,
            onChoisir: () => setFenetre('offre'),
          },
        ]),
    archive
      ? {
          libelle: 'Restaurer la fiche',
          icone: 'archiver',
          desactive: envoi,
          onChoisir: () => void changerArchivage(),
        }
      : { libelle: 'Archiver', icone: 'archiver', onChoisir: () => setFenetre('archivage') },
  ]

  const message = (
    <>
      {archive && (
        <Message genre="info">
          Cette fiche est archivée depuis le {formaterDate(bien.archived_at)} : elle n'apparaît plus
          dans la liste des biens. « Restaurer la fiche » est dans le menu « … ».
        </Message>
      )}
      {mandatActif !== null && (
        <BandeauDiffusion
          mandat={mandatActif}
          aujourdhui={aujourdhui}
          onChangement={toutRelire}
          lectureSeule={archive}
        />
      )}
    </>
  )

  function contenuOnglet(choisi: OngletBien): ReactNode {
    switch (choisi) {
      case 'vue':
        return (
          <VueEnsembleBien
            bien={bien}
            prix={prix}
            proprietaires={proprietaires}
            mandatActif={mandatActif}
            aujourdhui={aujourdhui}
            lectureSeule={archive}
            telephone={telephone}
            version={version}
            onChangement={toutRelire}
            onProprietaires={() => setVersionProprietaires((v) => v + 1)}
            onOnglet={choisirOnglet}
          />
        )
      case 'activite':
        return (
          <>
            {!archive && (
              <InviteEchange
                contact={lesProprietaires[0] ?? null}
                brouillon={brouillonEnAttente(ficheEchange(lienDeFiche({ bien })))}
                onOuvrir={(type) =>
                  echange.ouvrir({ fiche: { bien }, contacts: lesProprietaires, type })
                }
              />
            )}
            <SectionTaches
              bien={bien}
              version={version}
              onChangement={toutRelire}
              titre="À venir"
              limite={TACHES_DANS_ACTIVITE}
              // La prochaine tâche est dans la vue d'ensemble : elle n'est pas répétée, et un
              // bien sans tâche ne le dit qu'une fois, dans cette carte (règle 12).
              sansLaPremiere
              rienDautre={RIEN_D_AUTRE_BIEN}
              vide="masquer"
              onVoirTout={() => choisirOnglet('taches')}
            />
            <SectionJournal
              bien={bien}
              version={version}
              onChangement={toutRelire}
              historique
              // Les propriétaires, une fois lus : le seul ne se répète pas sur chaque carte.
              lies={proprietaires.phase === 'pret' ? { contacts: lesProprietaires } : undefined}
            />
          </>
        )
      case 'acquereurs':
        return (
          <>
            <AcquereursCorrespondants
              bien={bien}
              version={version}
              onChangement={toutRelire}
              lectureSeule={archive}
            />
            <SectionAcquereursDuBien bien={bien} lectureSeule={archive} version={version} />
            <OffresDuBien
              bien={bien}
              lectureSeule={archive}
              version={version}
              onChangement={toutRelire}
            />
          </>
        )
      case 'taches':
        return <SectionTaches bien={bien} version={version} onChangement={toutRelire} />
      case 'details':
        return (
          <DetailsBien
            bien={bien}
            mandats={mandats}
            aujourdhui={aujourdhui}
            lectureSeule={archive}
            onChangement={toutRelire}
            onPhotos={() => setVersionPhotos((v) => v + 1)}
            ligneDates={ligneDatesFiche(bien, aujourdhui)}
          />
        )
    }
  }

  const compteurDe: Record<OngletBien, number | null | undefined> = {
    vue: undefined,
    activite: compteurs?.activites,
    acquereurs: compteurs?.acquereurs,
    taches: compteurs?.taches,
    details: undefined,
  }

  return (
    <Page
      fiche
      titre={bien.adresse}
      enTete={
        <EnTeteBien
          bien={bien}
          adresse={adresse}
          retourListe={adresseBiensMemorisee()}
          parcours={parcours}
          mandatActif={mandatActif}
          itineraire={itineraire}
          versionPhotos={versionPhotos}
          avecActions={!telephone}
          lectureSeule={archive}
          onConsigner={consigner}
          menu={menu}
        >
          <Onglets
            libelle="Rubriques de la fiche"
            forme="soulignee"
            options={ONGLETS_BIEN.map((valeur) => ({
              valeur,
              libelle: LIBELLES_ONGLETS_BIEN[valeur],
              compteur: compteurDe[valeur],
            }))}
            valeur={onglet}
            onChange={choisirOnglet}
            panneau="onglets-fiche-bien"
          />
        </EnTeteBien>
      }
    >
      {message}
      <div
        id="onglets-fiche-bien"
        role="tabpanel"
        aria-labelledby={`onglets-fiche-bien-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {contenuOnglet(onglet)}
      </div>
      {telephone && (
        <BarreActionsFiche libelle={`Actions sur ${adresse}`}>
          <div className="flex flex-[2]">
            <LienAction libelle="Itinéraire" icone="itineraire" nouvelOnglet href={itineraire} />
          </div>
          <LienAction
            libelle="Appeler"
            icone="telephone"
            variante="secondaire"
            href={appel.lien}
            annonce={appel.annonce}
          />
          <LienAction
            libelle="Consigner"
            icone="journal"
            variante="secondaire"
            {...(archive ? {} : { onClick: consigner })}
          />
        </BarreActionsFiche>
      )}
      <FenetreModale
        ouverte={fenetre === 'archivage'}
        titre="Archiver ce bien ?"
        onFermer={() => setFenetre(null)}
        pied={
          <>
            <Bouton pleineLargeur disabled={envoi} onClick={() => void changerArchivage()}>
              {envoi ? 'Archivage…' : 'Archiver'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setFenetre(null)}>
              Annuler
            </Bouton>
          </>
        }
      >
        <p className="text-base text-encre">
          {adresse} quittera la liste des biens. Rien n'est supprimé : la fiche reste dans l'onglet
          « Archivés » et peut être restaurée à tout moment.
        </p>
        {miseEnGarde !== null && <p className="mt-3 text-base text-alerte">{miseEnGarde}</p>}
      </FenetreModale>
      {fenetre === 'projet' && (
        <NouveauProjetVendeur bien={bien} onFermer={() => setFenetre(null)} />
      )}
      {fenetre === 'offre' && (
        <FenetreOffre
          cible={cibleOffre}
          onFermer={() => setFenetre(null)}
          onFait={() => {
            setFenetre(null)
            toutRelire()
          }}
        />
      )}
      {echange.fenetre}
    </Page>
  )
}
