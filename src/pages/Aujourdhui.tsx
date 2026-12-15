import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import EtatChargement from '../components/EtatChargement'
import Onglets from '../components/Onglets'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import {
  enTeteAlertes,
  ligneExport,
  niveauxAlertes,
  retourAlerte,
  sansAlertes,
} from '../features/aujourdhui/alertes'
import AnneauProgression from '../features/aujourdhui/AnneauProgression'
import CarteMaintenant from '../features/aujourdhui/CarteMaintenant'
import { cartesDeLAppareil, qualificationEnRetard } from '../features/aujourdhui/journee'
import { lireJournee, type Alerte, type Journee } from '../features/aujourdhui/lecture-journee'
import { masquerAlerte, publierAlertesEnRetard } from '../features/aujourdhui/reports-alertes'
import { type IssueEcheance } from '../features/aujourdhui/LigneAlerte'
import LigneNouveaute from '../features/aujourdhui/LigneNouveaute'
import LigneRelance from '../features/aujourdhui/LigneRelance'
import LigneRendezVous from '../features/aujourdhui/LigneRendezVous'
import OngletAlertes from '../features/aujourdhui/OngletAlertes'
import {
  ONGLET_PAR_DEFAUT,
  optionsOnglets,
  type OngletJournee,
} from '../features/aujourdhui/onglets-journee'
import PanneauJournee from '../features/aujourdhui/PanneauJournee'
import BiensAProposer from '../features/rapprochement/BiensAProposer'
import {
  aPreparer,
  choisirMaintenant,
  etatRendezVous,
  finDeJournee,
  finDuDernierRendezVous,
  nomDuRendezVous,
  placeDuTrait,
  progression,
  rendezVousCiDessus,
  rendezVousRestants,
  resumeJournee,
  salutation,
  sansAPreparer,
} from '../features/aujourdhui/maintenant'
import {
  basculerRelance,
  compteurRappels,
  echeanceADroite,
  filtrerRappels,
  filtreRappelsMemorise,
  FILTRES_RAPPELS,
  grouperTaches,
  memoriserFiltreRappels,
  parUrgence,
  premieresRelances,
  relanceDeplieeAffichee,
  RELANCES_D_EMBLEE,
  videAutresTaches,
  videRappels,
  type FiltreRappels,
} from '../features/aujourdhui/ordre-journee'
import TraitMaintenant from '../features/aujourdhui/TraitMaintenant'
import TroisActions from '../features/aujourdhui/TroisActions'
import EffortCompact from '../features/tableau-de-bord/EffortCompact'
import type { Contact } from '../features/contacts/contacts'
import FenetreAvenant from '../features/mandats/FenetreAvenant'
import FenetreClotureMandat from '../features/mandats/FenetreClotureMandat'
import type { Mandat } from '../features/mandats/regles-mandat'
import { titreRelance } from '../features/relances/boucle'
import FormulaireTache from '../features/taches/FormulaireTache'
import ReportTache from '../features/taches/ReportTache'
import { useNotifications } from '../components/notifications-contexte'
import { useGestesTache } from '../features/taches/gestes-tache'
import LigneTache from '../features/taches/LigneTache'
import {
  dateDuJour,
  formaterJourCourt,
  formaterJourEtSemaine,
  heureDuMoment,
  minutesDuJour,
} from '../lib/dates'
import type { Resultat } from '../lib/donnees'
import { useSurvolPossible } from '../lib/ecran'
import { useMaintenant } from '../lib/horloge'
import { exigerSupabase } from '../lib/supabase'

/** Au retour sur l'écran après ce délai (application remise au premier plan), il se relit. */
const RELIRE_APRES_MS = 60_000

const CLASSES_LIEN =
  'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent-texte underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte'

/** Le nombre d'éléments d'un bloc lu, ou `null` s'il n'est pas (encore) connu. */
function compteur<D extends { total: number }>(bloc: Resultat<D> | undefined): number | null {
  return bloc !== undefined && bloc.ok ? bloc.donnees.total : null
}

function erreurDe(bloc: Resultat<unknown> | undefined): string | null {
  return bloc !== undefined && !bloc.ok ? bloc.erreur.message : null
}

/** « Voir les 42 » quand le bloc n'affiche qu'une partie de ses éléments. */
function VoirTout({
  affiches,
  total,
  vers,
  libelle,
  onClick,
}: {
  affiches: number
  total: number
  vers: string
  libelle: string
  onClick?: () => void
}) {
  if (total <= affiches) return null
  return (
    <p className="mt-1 text-sm text-encre-douce">
      {affiches} affichés sur {total}.{' '}
      <Link to={vers} onClick={onClick} className={CLASSES_LIEN}>
        {libelle}
      </Link>
    </p>
  )
}

/**
 * Écran « Aujourd'hui », page d'accueil : qui contacter aujourd'hui, et pourquoi (étape H.5,
 * maquettes q01 et q02 : le tout de suite en haut, les listes en onglets).
 *
 * En tête, la date et la semaine, « Bonjour » et le nom (l'anneau de progression à sa
 * droite, dès le premier geste), une ligne courte (fin du dernier rendez-vous, « 3 sur 11
 * faits ») et la ligne d'effort compacte de la semaine (étape 3.2, hors maquette).
 *
 * Puis le haut de page, deux colonnes à partir de 1200 px : à gauche la carte « Maintenant »
 * (le rendez-vous en cours ou le prochain ; après le dernier, la première relance), à droite
 * les trois actions du jour puis l'agenda du jour en frise. Au téléphone et à la tablette, une
 * colonne dans le même ordre.
 *
 * Enfin cinq onglets, chacun avec son chiffre (qui remplace les compteurs de l'en-tête) : À
 * rappeler, Nouvelles demandes, Tâches, Alertes (urgentes en rouge, à surveiller en gris),
 * Biens à proposer. L'onglet choisi est dans l'adresse (`?onglet=alertes`, où mène la
 * pastille de la navigation) ; en changer ne relit rien : tout vient de la même lecture
 * bornée (`lireJournee`). L'écran suit l'heure à la minute (temps restant, trait
 * « maintenant ») sans relire la base.
 */
export default function Aujourdhui() {
  const maintenant = useMaintenant()
  const aujourdhui = dateDuJour(maintenant)
  const heure = heureDuMoment(maintenant)
  const minutes = minutesDuJour(heure) ?? 0
  const [journee, setJournee] = useState<Journee | null>(null)
  const [lecture, setLecture] = useState(true)
  const [version, setVersion] = useState(0)
  const [aPlanifier, setAPlanifier] = useState<Contact | null>(null)
  // Une issue d'un mandat qui arrive à échéance, en cours de saisie.
  const [issue, setIssue] = useState<{ mandat: Mandat; issue: IssueEcheance } | null>(null)
  const [filtreRappels, setFiltreRappels] = useState<FiltreRappels>(filtreRappelsMemorise)
  const [toutesRelances, setToutesRelances] = useState(false)
  // Sur écran tactile, une seule relance dépliée à la fois.
  const [relanceTouchee, setRelanceTouchee] = useState<string | null>(null)
  // De même, un seul rendez-vous de l'agenda déplié à la fois.
  const [rendezVousTouche, setRendezVousTouche] = useState<string | null>(null)
  const survol = useSurvolPossible()
  const derniereLecture = useRef(0)
  const [cartes] = useState(() => cartesDeLAppareil(navigator.userAgent))
  // Alertes traitées ou reportées depuis la dernière lecture : retirées sans attendre.
  const [masquees, setMasquees] = useState<ReadonlySet<string>>(() => new Set())
  // Une alerte à reporter à une date choisie dans le calendrier.
  const [alerteAReporter, setAlerteAReporter] = useState<{ alerte: Alerte; titre: string } | null>(
    null,
  )
  const [reportEnCours, setReportEnCours] = useState(false)
  const { notifier } = useNotifications()

  const relire = useCallback(() => {
    setLecture(true)
    setVersion((v) => v + 1)
  }, [])
  const gestes = useGestesTache({ aujourdhui, onChangement: relire })

  useEffect(() => {
    let actif = true
    void lireJournee(exigerSupabase(), aujourdhui).then((lue) => {
      if (!actif) return
      derniereLecture.current = Date.now()
      setJournee(lue)
      setMasquees(new Set())
      setLecture(false)
    })
    return () => {
      actif = false
    }
  }, [aujourdhui, version])

  // L'écran reste ouvert toute la journée : il se relit quand on y revient.
  useEffect(() => {
    function auRetour() {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - derniereLecture.current > RELIRE_APRES_MS
      ) {
        relire()
      }
    }
    document.addEventListener('visibilitychange', auRetour)
    return () => document.removeEventListener('visibilitychange', auRetour)
  }, [relire])

  function choisirFiltreRappels(filtre: FiltreRappels) {
    setFiltreRappels(filtre)
    memoriserFiltreRappels(filtre)
  }

  /**
   * Traite (jusqu'à demain) ou reporte une alerte : elle disparaît aussitôt et ne revient pas
   * avant le jour dit. « Annuler » la fait revenir.
   */
  async function remettre(alerte: Alerte, jour: string | 'traitee') {
    const retour = retourAlerte(jour, aujourdhui)
    const motif = jour === 'traitee' ? 'traitee' : 'reportee'
    setReportEnCours(true)
    const resultat = await masquerAlerte(exigerSupabase(), alerte.cle, retour, motif)
    setReportEnCours(false)
    if (!resultat.ok) {
      notifier('erreur', `Le report de l’alerte a échoué. ${resultat.erreur.message}`)
      return
    }
    setAlerteAReporter(null)
    setMasquees((avant) => new Set([...avant, alerte.cle]))
    // Une alerte traitée par un appel : l'appel se passe, pas besoin d'un message.
    if (motif === 'traitee') return
    notifier('succes', `Alerte reportée au ${formaterJourCourt(retour, aujourdhui)}`, {
      libelle: 'Annuler',
      onAction: () => {
        void masquerAlerte(exigerSupabase(), alerte.cle, aujourdhui, 'reportee').then((annule) => {
          if (!annule.ok) {
            notifier('erreur', `L’annulation a échoué. ${annule.erreur.message}`)
            return
          }
          relire()
        })
      },
    })
  }

  const agenda = journee?.agenda
  const relances = journee?.relances
  const taches = journee?.taches
  const alertesLues = journee?.alertes
  const alertes: Resultat<ReturnType<typeof sansAlertes>> | undefined =
    alertesLues === undefined || !alertesLues.ok
      ? alertesLues
      : { ok: true, donnees: sansAlertes(alertesLues.donnees, masquees, aujourdhui) }
  const nouveautes = journee?.nouveautes
  const rapprochements = journee?.rapprochements
  const aProposer = rapprochements?.ok ? rapprochements.donnees : null
  // Les deux niveaux de l'onglet Alertes ; « urgentes » est aussi la pastille de la navigation.
  const niveaux = alertes?.ok === true ? niveauxAlertes(alertes.donnees, aujourdhui) : null
  const alertesUrgentes = niveaux?.nombreUrgentes ?? null
  // La pastille de l'entrée Aujourd'hui suit ce que montre l'écran.
  useEffect(() => {
    if (alertesUrgentes !== null) publierAlertesEnRetard(alertesUrgentes)
  }, [alertesUrgentes])
  const totalAlertes = niveaux === null ? null : niveaux.nombreUrgentes + niveaux.nombreASurveiller
  const lignesDemandes = nouveautes?.ok ? nouveautes.donnees.lignes : []

  // Tout ce qui suit se calcule sur les données déjà lues : aucune requête de plus.
  const lignesAgenda = agenda?.ok ? agenda.donnees.lignes : []
  const lignesRelances = relances?.ok ? relances.donnees.lignes : []
  const lignesTaches = taches?.ok ? taches.donnees.lignes : []
  const choix = agenda?.ok ? choisirMaintenant(lignesAgenda, lignesRelances, minutes) : null
  const fin = finDuDernierRendezVous(lignesAgenda.map((affichee) => affichee.tache))
  // Lu par les lecteurs d'écran : la journée en une phrase.
  const resume =
    agenda?.ok && relances?.ok
      ? resumeJournee({
          rendezVous: agenda.donnees.total,
          rappels: relances.donnees.total,
          fin,
          minutes,
        })
      : null
  const ligneFin = agenda?.ok ? finDeJournee(fin, agenda.donnees.total, minutes) : null
  const avancement =
    agenda?.ok && relances?.ok && taches?.ok && journee?.faitesDuJour.ok
      ? progression(
          agenda.donnees.total + relances.donnees.total + taches.donnees.total,
          journee.faitesDuJour.donnees,
        )
      : null
  const placeTrait = placeDuTrait(lignesAgenda, minutes)
  const rappelsAffiches = filtrerRappels(parUrgence(lignesRelances), filtreRappels)
  const compteRappels = relances?.ok
    ? compteurRappels(
        filtreRappels,
        relances.donnees.total,
        lignesRelances.length,
        rappelsAffiches.length,
      )
    : null
  const { affichees: relancesMontrees, reste: relancesRepliees } = premieresRelances(
    rappelsAffiches,
    toutesRelances,
  )
  const relanceDepliee = relanceDeplieeAffichee(relanceTouchee, relancesMontrees)
  const rendezVousDeplie = relanceDeplieeAffichee(rendezVousTouche, lignesAgenda)
  const ciDessus = rendezVousCiDessus(choix)
  const preparees =
    choix !== null && choix.genre === 'rendez_vous'
      ? aPreparer(choix.affichee, [...lignesTaches, ...lignesRelances])
      : []
  // Règle 12 : une tâche « À préparer » dans la carte n'est pas répétée dans l'onglet Tâches.
  const autresTaches = sansAPreparer(lignesTaches, preparees)
  const tachesMasquees = lignesTaches.length - autresTaches.length
  const compteurTaches = taches?.ok ? taches.donnees.total - tachesMasquees : null
  const groupesTaches = grouperTaches(autresTaches, aujourdhui)
  // Vide, l'onglet Tâches situe ce qui reste ailleurs ; le vert attend une journée finie.
  const videTaches = videAutresTaches({
    relances: relances?.ok ? relances.donnees.total : 0,
    rendezVous: rendezVousRestants(lignesAgenda, minutes),
    aPreparer:
      choix !== null && choix.genre === 'rendez_vous'
        ? { nombre: tachesMasquees, pour: nomDuRendezVous(choix.affichee.tache) }
        : undefined,
  })
  // Le chiffre de chaque onglet remplace les compteurs de l'en-tête (q01).
  const options = optionsOnglets({
    rappels: compteur(relances),
    rappelsEnRetard: lignesRelances.some((relance) => relance.tache.echeance < aujourdhui),
    demandes: compteur(nouveautes),
    demandesEnRetard: lignesDemandes.some((nouveaute) =>
      qualificationEnRetard(nouveaute.recueLe, maintenant),
    ),
    taches: compteurTaches,
    tachesEnRetard: autresTaches.some((affichee) => affichee.tache.echeance < aujourdhui),
    urgentes: niveaux?.nombreUrgentes ?? null,
    aSurveiller: niveaux?.nombreASurveiller ?? null,
    aProposer: compteur(rapprochements),
  })

  /** Le contenu d'un onglet : une carte, ou la lecture en cours. */
  function rendreOnglet(onglet: OngletJournee) {
    if (journee === null) return <EtatChargement libelle="Lecture de la journée…" />
    switch (onglet) {
      case 'a_rappeler':
        return (
          <PanneauJournee
            titre="À rappeler"
            sousTitre={
              compteRappels !== null && compteRappels.nombre > 0
                ? `${compteRappels.nombre}${compteRappels.partiel ? '+' : ''} ${
                    compteRappels.nombre > 1 ? 'relances' : 'relance'
                  } · la plus urgente en premier`
                : undefined
            }
            aDroite={
              relances?.ok === true && relances.donnees.total > 0 ? (
                <Onglets
                  libelle="Qui rappeler"
                  options={FILTRES_RAPPELS}
                  valeur={filtreRappels}
                  onChange={choisirFiltreRappels}
                />
              ) : undefined
            }
            erreur={erreurDe(relances)}
            estVide={rappelsAffiches.length === 0}
            vide={{
              ...videRappels(
                relances?.ok === true && relances.donnees.total > 0 ? filtreRappels : 'tous',
              ),
              ton: 'neutre',
            }}
            attenue={lecture}
            pied={
              journee.dernierExport != null && (
                // Une ligne calme : la sauvegarde n'est une alerte qu'après 7 jours sans export.
                <p className="border-t border-bord pt-3 text-sm text-encre-douce">
                  {ligneExport(journee.dernierExport.jours)} ·{' '}
                  <Link to="/reglages/donnees" className={CLASSES_LIEN}>
                    Exporter
                    <span className="sr-only"> vos données (Réglages)</span>
                  </Link>
                </p>
              )
            }
          >
            <ul className="-mx-4 divide-y divide-bord md:-mx-5">
              {relancesMontrees.map((relance) => (
                <LigneRelance
                  key={relance.id}
                  relance={relance}
                  aujourdhui={aujourdhui}
                  occupee={gestes.occupee === relance.id}
                  survol={survol}
                  depliee={relance.id === relanceDepliee}
                  onBasculer={() => setRelanceTouchee(basculerRelance(relanceDepliee, relance.id))}
                  onConsigner={() => gestes.cocher(relance)}
                  onReporter={() => gestes.reporter(relance)}
                  onReporterA={(echeance) => gestes.reporterA(relance, echeance)}
                  onOuvrir={() => gestes.ouvrir(relance)}
                />
              ))}
            </ul>
            {/* Le bouton reste en place une fois la liste dépliée : le clavier ne se perd pas. */}
            {(relancesRepliees > 0 ||
              (toutesRelances && rappelsAffiches.length > RELANCES_D_EMBLEE)) && (
              <button
                type="button"
                aria-expanded={toutesRelances}
                onClick={() => setToutesRelances((toutes) => !toutes)}
                className={`${CLASSES_LIEN} self-start`}
              >
                {toutesRelances
                  ? `N’afficher que les ${RELANCES_D_EMBLEE} premières`
                  : `Afficher ${relancesRepliees === 1 ? 'l’autre' : `les ${relancesRepliees} autres`}`}
              </button>
            )}
            {relances?.ok && (
              <VoirTout
                affiches={relances.donnees.lignes.length}
                total={relances.donnees.total}
                vers="/taches?vue=en_retard"
                libelle="Voir les tâches en retard"
              />
            )}
          </PanneauJournee>
        )
      case 'demandes':
        return (
          <PanneauJournee
            titre="Nouvelles demandes"
            sousTitre="À qualifier dans l’heure"
            erreur={erreurDe(nouveautes)}
            estVide={lignesDemandes.length === 0}
            vide={{
              titre: 'Aucune nouvelle demande.',
              texte: 'Toutes les demandes entrantes sont qualifiées.',
            }}
            attenue={lecture}
          >
            <ul className="-mx-4 divide-y divide-bord md:-mx-5">
              {lignesDemandes.map((nouveaute) => (
                <LigneNouveaute
                  key={nouveaute.projet.id}
                  nouveaute={nouveaute}
                  maintenant={maintenant}
                />
              ))}
            </ul>
            {nouveautes?.ok && (
              <VoirTout
                affiches={nouveautes.donnees.lignes.length}
                total={nouveautes.donnees.total}
                vers="/projets?onglet=acquereurs"
                libelle="Ouvrir les projets acquéreurs"
              />
            )}
          </PanneauJournee>
        )
      case 'taches':
        return (
          <PanneauJournee
            titre="Tâches"
            sousTitre="Hors relances et rendez-vous"
            erreur={erreurDe(taches)}
            estVide={compteurTaches === 0}
            vide={videTaches}
            attenue={lecture}
          >
            <div className="flex flex-col gap-2">
              {groupesTaches.map((groupe) => (
                <section key={groupe.cle} aria-label={groupe.titre}>
                  <h3
                    className={`text-sm font-semibold ${groupe.cle === 'en_retard' ? 'text-danger' : 'text-encre-douce'}`}
                  >
                    {groupe.titre} ({groupe.lignes.length})
                  </h3>
                  <ul className="-mx-4 divide-y divide-bord md:-mx-5">
                    {groupe.lignes.map((affichee) => (
                      <LigneTache
                        key={affichee.id}
                        affichee={affichee}
                        aujourdhui={aujourdhui}
                        occupee={gestes.occupee === affichee.id}
                        onCocher={() => gestes.cocher(affichee)}
                        onReporter={() => gestes.reporter(affichee)}
                        onOuvrir={() => gestes.ouvrir(affichee)}
                        onRouvrir={() => gestes.rouvrir(affichee)}
                        onReporterA={(echeance) => gestes.reporterA(affichee, echeance)}
                        echeanceADroite={echeanceADroite(affichee.tache, aujourdhui)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            {compteurTaches !== null && (
              <VoirTout
                affiches={autresTaches.length}
                total={compteurTaches}
                vers="/taches?vue=en_retard"
                libelle="Voir les tâches en retard"
              />
            )}
          </PanneauJournee>
        )
      case 'alertes':
        return (
          <PanneauJournee
            titre="Alertes"
            sousTitre={
              niveaux !== null && totalAlertes !== null && totalAlertes > 0 ? (
                <span className="flex flex-wrap gap-1.5 pt-1">
                  {enTeteAlertes(niveaux).map((morceau) => (
                    <span
                      key={morceau.texte}
                      className={`rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap tabular-nums ${
                        morceau.urgent ? 'bg-danger-doux text-danger' : 'bg-creux text-encre-douce'
                      }`}
                    >
                      {morceau.texte}
                    </span>
                  ))}
                </span>
              ) : undefined
            }
            erreur={erreurDe(alertes)}
            estVide={totalAlertes === 0}
            vide={{
              titre: 'Aucune alerte.',
              texte:
                'Aucun délai de rétractation ni aucune échéance de vente n’approche, aucun mandat n’arrive à échéance, chaque mise en vente est à jour, chaque vendeur a des nouvelles, chaque projet avance et chaque contact a sa prochaine action.',
              ton: 'succes',
            }}
            attenue={lecture}
          >
            {niveaux !== null && (
              <OngletAlertes
                niveaux={niveaux}
                aujourdhui={aujourdhui}
                onPlanifier={setAPlanifier}
                onIssueMandat={(mandat, choisie) => setIssue({ mandat, issue: choisie })}
                onReporter={(alerte, jour) => void remettre(alerte, jour)}
                onAutreDate={(alerte, titreGroupe) =>
                  setAlerteAReporter({ alerte, titre: titreGroupe })
                }
              />
            )}
          </PanneauJournee>
        )
      case 'a_proposer':
        return (
          <PanneauJournee
            titre="Biens à proposer"
            sousTitre="Entrés en mandat ou baissés de prix depuis 14 jours"
            erreur={erreurDe(rapprochements)}
            estVide={aProposer !== null && aProposer.groupes.length === 0}
            vide={{
              titre: 'Aucun bien à proposer.',
              texte: 'Aucun bien n’attend d’être proposé à un acquéreur.',
            }}
            attenue={lecture}
          >
            {aProposer !== null && (
              <BiensAProposer
                groupes={aProposer.groupes}
                total={aProposer.total}
                onChangement={relire}
              />
            )}
          </PanneauJournee>
        )
    }
  }

  // L'agenda du jour, en frise : dans la colonne de droite sur ordinateur.
  const agendaDuJour =
    journee === null ? null : (
      <PanneauJournee
        titre="Agenda du jour"
        aDroite={
          <Link to="/taches?mode=semaine" className={CLASSES_LIEN}>
            Semaine
            <span aria-hidden="true">›</span>
            <span className="sr-only"> (Tâches et agenda)</span>
          </Link>
        }
        erreur={erreurDe(agenda)}
        estVide={lignesAgenda.length === 0}
        vide={{
          titre: 'Aucun rendez-vous aujourd’hui.',
          texte: 'Du temps libre pour prospecter ou rappeler vos contacts.',
        }}
        attenue={lecture}
      >
        {/* La frise déborde sur la marge de la carte : le titre gagne une trentaine de lettres. */}
        <ul className="-mx-2 divide-y divide-bord">
          {lignesAgenda.map((affichee, rang) => (
            <Fragment key={affichee.id}>
              {rang === placeTrait && <TraitMaintenant heure={heure} />}
              <LigneRendezVous
                affichee={affichee}
                cartes={cartes}
                occupee={gestes.occupee === affichee.id}
                onCocher={() => gestes.cocher(affichee)}
                onOuvrir={() => gestes.ouvrir(affichee)}
                survol={survol}
                depliee={affichee.id === rendezVousDeplie}
                onBasculer={() =>
                  setRendezVousTouche(basculerRelance(rendezVousDeplie, affichee.id))
                }
                passe={etatRendezVous(affichee.tache, minutes) === 'passe'}
                ciDessus={affichee.id === ciDessus}
              />
            </Fragment>
          ))}
          {placeTrait === lignesAgenda.length && <TraitMaintenant heure={heure} />}
        </ul>
      </PanneauJournee>
    )

  const titre = salutation(journee?.nomAffiche ?? '')

  return (
    <Page
      titre={titre}
      titreOnglet="Aujourd'hui"
      large
      surtitre={
        <p className="text-base font-medium text-encre-douce">
          {formaterJourEtSemaine(aujourdhui)}
        </p>
      }
      enTete={
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-titre leading-tight font-bold tracking-tight break-words text-encre md:text-4xl">
            {titre}
          </h1>
          {avancement?.anneau === true && <AnneauProgression progression={avancement} />}
        </div>
      }
    >
      <div className="-mt-3 flex flex-col gap-1.5">
        {/* Les lecteurs d'écran entendent la journée en une phrase. */}
        {resume !== null && <p className="sr-only">{resume}</p>}
        {(ligneFin !== null || avancement?.anneau === true) && (
          <p aria-hidden="true" className="text-sm text-encre-douce">
            {/* Chaque morceau passe à la ligne d'un bloc : jamais « faits. » seul (recette D.8). */}
            {[avancement?.anneau === true ? avancement.phrase : null, ligneFin]
              .filter((morceau) => morceau !== null)
              .flatMap((morceau, rang) => [
                rang > 0 ? ' ' : null,
                <span key={morceau} className="inline-block">
                  {morceau}
                </span>,
              ])}
          </p>
        )}
        {/* Le compteur d'effort de la semaine, très compact (étape 3.2, hors maquette). */}
        <EffortCompact aujourdhui={aujourdhui} version={version} />
        {/* L'avancement, annoncé quand il change. */}
        <p className="sr-only" aria-live="polite">
          {avancement?.annonce ?? ''}
        </p>
      </div>

      {/* Le tout de suite : deux colonnes à partir de 1200 px, une seule en dessous. */}
      <div className="flex flex-col gap-4 min-[1200px]:grid min-[1200px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] min-[1200px]:items-start min-[1200px]:gap-6">
        {choix !== null ? (
          <>
            <CarteMaintenant
              choix={choix}
              minutes={minutes}
              aujourdhui={aujourdhui}
              aPreparer={preparees}
              cartes={cartes}
              occupee={gestes.occupee}
              onCocher={gestes.cocher}
              onOuvrir={gestes.ouvrir}
            />
            <div className="flex min-w-0 flex-col gap-4">
              <TroisActions key={aujourdhui} jour={aujourdhui} />
              {agendaDuJour}
            </div>
          </>
        ) : (
          // Sans carte « Maintenant » : les trois actions à gauche, l'agenda à droite.
          <>
            <div className="min-w-0">
              <TroisActions key={aujourdhui} jour={aujourdhui} />
            </div>
            <div className="min-w-0">{agendaDuJour}</div>
          </>
        )}
      </div>

      {/* Les cinq listes, en onglets ; la rangée défile de côté au téléphone. */}
      <OngletsPage
        libelle="Listes de la journée"
        options={options}
        defaut={ONGLET_PAR_DEFAUT}
        id="journee-onglets"
      >
        {rendreOnglet}
      </OngletsPage>

      {gestes.fenetres}

      {issue !== null && issue.issue !== 'cloturer' && (
        <FenetreAvenant
          mandat={issue.mandat}
          nature={issue.issue === 'renouveler' ? 'prolongation' : 'prix'}
          onFermer={() => setIssue(null)}
          onFait={() => {
            setIssue(null)
            relire()
          }}
        />
      )}
      {issue?.issue === 'cloturer' && (
        <FenetreClotureMandat
          mandat={issue.mandat}
          onFermer={() => setIssue(null)}
          onFait={() => {
            setIssue(null)
            relire()
          }}
        />
      )}

      {alerteAReporter !== null && (
        <ReportTache
          tache={{ titre: alerteAReporter.titre, echeance: aujourdhui }}
          aujourdhui={aujourdhui}
          envoi={reportEnCours}
          onReporter={(jour) => void remettre(alerteAReporter.alerte, jour)}
          onFermer={() => setAlerteAReporter(null)}
        />
      )}

      {aPlanifier !== null && (
        <FormulaireTache
          aujourdhui={aujourdhui}
          depart={{ titre: titreRelance(aPlanifier), contact: aPlanifier }}
          onFermer={() => setAPlanifier(null)}
          onChangement={relire}
        />
      )}
    </Page>
  )
}
