import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, dateDuJour, instantDeParis } from '../../lib/dates'
import {
  appeler,
  compter,
  listerPage,
  type Filtre,
  type PageLignes,
  type Resultat,
} from '../../lib/donnees'
import type { Activite } from '../activites/activites'
import type { ProjetAcquereur } from '../acquereurs/pipeline-acquereur'
import type { Bien } from '../biens/biens'
import type { AnnoncePige } from '../campagnes/campagnes'
import { rappelsDePige } from '../campagnes/liste-pige'
import type { Contact } from '../contacts/contacts'
import { ordreSansAction } from '../contacts/jamais-contactes'
import { finRetractation, type Mandat } from '../mandats/regles-mandat'
import { JOURS_SANS_NOUVELLES } from '../mandats/suivi-vendeur'
import { revueSansActionActive } from '../automatisations/moteur'
import { lireReglagesEtSauvegardes } from '../reglages/reglages'
import { joursDeRetardSauvegarde, joursDepuisExport } from '../sauvegarde/rappel-export'
import { listerFichesInactives, triAFaire } from '../hygiene/fiches-inactives'
import { fichesDe, lireFiches, type AvecLiens, type FichesLues } from '../liens/fiches-liees'
import {
  grouperParBien,
  type BienAProposer,
  type LigneRapprochementNouveau,
} from '../rapprochement/rapprochement'
import type { Tache, TacheAffichee } from '../taches/taches'
import {
  limiteRappels,
  listerEcheances,
  palierEcheance,
  type EcheancePro,
  type PalierEcheance,
} from '../obligations/echeances-pro'
import {
  compteurFormation,
  formationEnRetard,
  listerFormations,
  type CompteurFormation,
} from '../obligations/formations'
import { JOURS_ECHEANCE_PROCHE } from '../transactions/echeancier'
import { exportDansAlertes, hierarchiser, type CleGroupe } from './alertes'
import {
  assembler,
  conditionsAgenda,
  conditionsRelances,
  conditionsTaches,
  joursDepuis,
  JOURS_SANS_ACTIVITE,
  LIMITES,
  type ContenuBloc,
} from './journee'

/**
 * Lecture de l'écran Aujourd'hui. Toutes les requêtes sont bornées (voir `LIMITES`) et
 * partent ensemble, en deux vagues : d'abord les lignes de chaque bloc, puis, en une fois,
 * les fiches liées (contacts, biens) et la dernière activité des contacts à relancer.
 * Un bloc qui n'a pas pu être lu affiche son erreur sans empêcher les autres.
 */

/**
 * Une relance : la tâche, ses fiches et la dernière activité du contact (`null` : aucune
 * activité au journal ; `undefined` : la lecture a échoué, on n'en dit rien).
 */
export type Relance = TacheAffichee & { derniere: Activite | null | undefined }

/** Un projet en cours sans activité récente (vendeur ou acquéreur). */
export type ProjetCalme = {
  genre: 'vendeur' | 'acquereur'
  projetId: string
  etape: string
  /** Jour de la dernière activité, ou de l'entrée dans l'étape si elle est plus récente. */
  calmeDepuis: string
  contact: Contact | null
  bien: Bien | null
}

/** Un mandat qui approche de son terme (30 jours, 15 jours) ou qui est échu. */
export type MandatAEcheance = {
  mandat: Mandat
  jours: number
  /** Premier palier, second palier (30 et 15 jours conseillés, réglables) ou 0 (échu). */
  palier: number
  /** Au premier palier : alerte orange ; au second ou échu : rouge. */
  premier: boolean
  contact: Contact | null
  bien: Bien | null
}

/** Un mandat actif dont le vendeur n'a pas eu de nouvelles depuis 15 jours. */
export type VendeurSansNouvelles = {
  mandatId: string
  /** Jour de la dernière nouvelle, ou du début du mandat s'il est plus récent. */
  depuis: string
  /** Jour du dernier échange avec le vendeur, `null` s'il n'y en a eu aucun. */
  derniere: string | null
  contact: Contact | null
  bien: Bien | null
}

/**
 * Une échéance du dossier d'une vente en cours (rétractation, prêt, condition suspensive,
 * acte) à 7 jours ou moins, ou dépassée.
 */
export type EcheanceVenteProche = {
  echeanceId: string
  transactionId: string
  nature: string
  libelle: string
  echeanceLe: string
  /** Jours avant l'échéance ; négatif si elle est dépassée. */
  jours: number
  /** L'acquéreur principal de la vente. */
  contact: Contact | null
  bien: Bien | null
}

/** Une alerte. Chaque genre a son affichage. */
export type Alerte =
  | {
      /** La sauvegarde automatique hebdomadaire ne se fait plus. */
      genre: 'sauvegarde_en_retard'
      cle: string
      /** Jours depuis la dernière sauvegarde réussie. */
      jours: number
    }
  | {
      genre: 'export_a_faire'
      cle: string
      /** Jours depuis le dernier export, ou `null` s'il n'y en a jamais eu. */
      jours: number | null
    }
  | {
      genre: 'contact_sans_action'
      cle: string
      contact: Contact
      /** Aucune activité au journal ; `undefined` : la lecture a échoué, on n'en dit rien. */
      /** Date du dernier échange, `null` sans échange, `undefined` si non lue. */
      dernierEchangeLe: string | null | undefined
    }
  | { genre: 'projet_sans_activite'; cle: string; projet: ProjetCalme }
  | { genre: 'mandat_echeance'; cle: string; echeance: MandatAEcheance }
  | { genre: 'vendeur_sans_nouvelles'; cle: string; suivi: VendeurSansNouvelles }
  | { genre: 'echeance_vente'; cle: string; echeance: EcheanceVenteProche }
  | { genre: 'retractation_mandat'; cle: string; retractation: RetractationMandat }
  | { genre: 'checklist_retard'; cle: string; retard: MiseEnVenteEnRetard }
  | {
      genre: 'echeance_pro'
      cle: string
      echeance: EcheancePro
      /** 60 ou 30 : premier ou second rappel ; 0 : dépassée. */
      palier: PalierEcheance
    }
  | { genre: 'formation_retard'; cle: string; compteur: CompteurFormation }
  | {
      genre: 'tri_inactives'
      cle: string
      /** Fiches sans échange depuis la durée choisie (au moins une). */
      nombre: number
      /** Jour du dernier tri noté ; `null` : jamais. */
      triLe: string | null
    }

/**
 * Un mandat signé hors établissement dont le délai de rétractation du vendeur finit dans
 * 7 jours ou moins : la diffusion reste bloquée jusque-là (sauf demande expresse).
 */
export type RetractationMandat = {
  mandat: Mandat
  /** Dernier jour du délai. */
  fin: string
  contact: Contact | null
  bien: Bien | null
}

/** Un mandat actif dont des étapes datées de la mise en vente ne sont pas faites à temps. */
export type MiseEnVenteEnRetard = {
  mandatId: string
  /** La plus ancienne date dépassée. */
  premiereEcheance: string
  nombre: number
  /** Les étapes en retard, la plus ancienne d'abord. */
  libelles: string[]
  contact: Contact | null
  bien: Bien | null
}

/** Un groupe d'alertes, avec son nombre total et le nombre de ses alertes en retard. */
export type GroupeAlertes = {
  cle: CleGroupe
  titre: string
  alertes: Alerte[]
  total: number
  enRetard: number
}

/** Une demande entrante non qualifiée (projet acquéreur à l'étape « Demande »). */
export type Nouveaute = {
  projet: ProjetAcquereur
  /** Moment de réception (ou, à défaut, de saisie) de la demande. */
  recueLe: string
  contact: Contact | null
  bien: Bien | null
}

/** Une annonce de pige à rappeler, avec la fiche du vendeur. */
export type RappelPige = {
  annonce: AnnoncePige
  vendeur: Contact | null
  /** Le nom de la zone, lu seulement pour une annonce sans adresse. */
  nomZone: string | null
}

export type Journee = {
  /** Les annonces de pige à rappeler aujourd'hui ou en retard, avec les relances. */
  rappelsPige: Resultat<RappelPige[]>
  agenda: Resultat<ContenuBloc<TacheAffichee>>
  relances: Resultat<ContenuBloc<Relance>>
  taches: Resultat<ContenuBloc<TacheAffichee>>
  alertes: Resultat<GroupeAlertes[]>
  nouveautes: Resultat<ContenuBloc<Nouveaute>>
  /**
   * Bloc Nouveautés, seconde partie : les biens entrés en mandat ou baissés de prix et les
   * acquéreurs à qui les proposer (étape 2.7). `total` : nombre d'acquéreurs à proposer.
   */
  rapprochements: Resultat<{ groupes: BienAProposer[]; total: number }>
  /** Le nom affiché (Réglages), vide s'il n'est pas indiqué ou n'a pas pu être lu. */
  nomAffiche: string
  /** Le nombre de tâches faites aujourd'hui, pour l'anneau de progression. */
  faitesDuJour: Resultat<number>
  /**
   * Le dernier export, pour la ligne calme du pied de page (étape G.4) : `jours` depuis le
   * dernier export, `null` s'il n'y en a jamais eu. `null` en entier : les réglages n'ont pas
   * pu être lus, la ligne est omise.
   */
  dernierExport: { jours: number | null } | null
}

/** Jours avant la fin de la rétractation du vendeur à partir desquels l'alerte paraît. */
export const JOURS_ALERTE_RETRACTATION = 7

/**
 * Au-delà de ce nombre de jours après la signature, un délai de rétractation de 14 jours
 * (prorogé des week-ends et jours fériés) est forcément fini.
 */
const JOURS_MAX_RETRACTATION = 25

type LigneChecklistRetard = {
  mandat_id: string
  bien_id: string | null
  contact_id: string | null
  premiere_echeance: string
  nombre: number
  libelles: string[]
  total: number
}

/** Les mandats dont la rétractation du vendeur finit dans 7 jours ou moins. */
export function retractationsProches(
  mandats: readonly Mandat[],
  aujourdhui: string,
): { mandat: Mandat; fin: string }[] {
  const limite = ajouterJours(aujourdhui, JOURS_ALERTE_RETRACTATION)
  return mandats.flatMap((mandat) => {
    if (!mandat.hors_etablissement || mandat.demande_expresse || mandat.etat !== 'actif') {
      return []
    }
    const fin = finRetractation(mandat.date_signature)
    return fin >= aujourdhui && fin <= limite ? [{ mandat, fin }] : []
  })
}

/** Ordre des tâches : par jour, puis par heure, priorité et ancienneté. */
const TRI_TACHES = [
  { colonne: 'echeance' },
  { colonne: 'heure' },
  { colonne: 'priorite' },
  { colonne: 'created_at' },
  { colonne: 'id' },
] as const

function lireTaches(client: SupabaseClient, filtres: Filtre<'taches'>[], taille: number) {
  return listerPage(client, 'taches', {
    filtres,
    tri: TRI_TACHES,
    debut: 0,
    taille,
    compter: true,
  })
}

type LigneProjetCalme = {
  genre: string
  projet_id: string
  contact_id: string
  bien_id: string | null
  etape: string
  calme_depuis: string
  total: number
}

type LigneEcheance = {
  mandat_id: string
  bien_id: string | null
  contact_id: string | null
  jours: number
  palier: number
  premier: boolean
  total: number
}

type LigneSansNouvelles = {
  mandat_id: string
  bien_id: string | null
  contact_id: string | null
  derniere_nouvelle_le: string | null
  sans_nouvelles_depuis: string
  total: number
}

type LigneEcheanceVente = {
  echeance_id: string
  transaction_id: string
  nature: string
  libelle: string
  echeance_le: string
  jours: number
  bien_id: string | null
  contact_id: string | null
  total: number
}

/** Réunit deux parties lues (en retard, d'aujourd'hui) en un bloc, si les deux ont réussi. */
function reunir<L>(
  parties: readonly Resultat<PageLignes<L>>[],
  limite: number,
): Resultat<ContenuBloc<L>> {
  const lues: PageLignes<L>[] = []
  for (const partie of parties) {
    if (!partie.ok) return partie
    lues.push(partie.donnees)
  }
  return { ok: true, donnees: assembler(lues, limite) }
}

function afficher(tache: Tache, fiches: FichesLues): TacheAffichee {
  return { id: tache.id, tache, ...fichesDe(tache, fiches) }
}

/** Lit tout l'écran Aujourd'hui. Ne lève jamais d'erreur : chaque bloc porte la sienne. */
export async function lireJournee(client: SupabaseClient, aujourdhui: string): Promise<Journee> {
  // Première vague : les lignes de chaque bloc, toutes en même temps.
  const [
    agenda,
    relancesEnRetard,
    relancesDuJour,
    tachesEnRetard,
    tachesDuJour,
    sansAction,
    calmes,
    demandes,
    reglages,
    faitesDuJour,
    echeances,
    sansNouvelles,
    echeancesVentes,
    rapprochements,
    retardsChecklists,
    retractations,
    masquees,
    premiereFiche,
    echeancesPro,
    formations,
    annoncesDues,
  ] = await Promise.all([
    lireTaches(client, conditionsAgenda(aujourdhui), LIMITES.agenda),
    lireTaches(client, conditionsRelances('en_retard', aujourdhui), LIMITES.relances),
    lireTaches(client, conditionsRelances('du_jour', aujourdhui), LIMITES.relances),
    lireTaches(client, conditionsTaches('en_retard', aujourdhui), LIMITES.taches),
    lireTaches(client, conditionsTaches('du_jour', aujourdhui), LIMITES.taches),
    listerPage(client, 'contacts', {
      filtres: [
        { colonne: 'prochaine_action_le', genre: 'vide' },
        { colonne: 'sans_prochaine_action_le', genre: 'vide' },
      ],
      tri: [{ colonne: 'created_at', croissant: false }, { colonne: 'id' }],
      debut: 0,
      taille: LIMITES.contactsSansAction,
      compter: true,
    }),
    appeler(client, 'projets_sans_activite', {
      p_aujourdhui: aujourdhui,
      p_jours: JOURS_SANS_ACTIVITE,
      p_limite: LIMITES.projetsSansActivite,
    }),
    listerPage(client, 'projets_acquereurs', {
      filtres: [
        { colonne: 'etat', genre: 'egal', valeur: 'actif' },
        { colonne: 'etape', genre: 'egal', valeur: 'demande' },
      ],
      tri: [{ colonne: 'recue_le' }, { colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: LIMITES.nouveautes,
      compter: true,
    }),
    lireReglagesEtSauvegardes(client),
    // Un simple comptage, sans lire de ligne : les tâches faites depuis minuit (Paris).
    compter(client, 'taches', {
      filtres: [
        { colonne: 'etat', genre: 'egal', valeur: 'faite' },
        { colonne: 'cloturee_le', genre: 'min', valeur: instantDeParis(aujourdhui, '00:00') },
      ],
    }),
    appeler(client, 'mandats_a_echeance', {
      p_aujourdhui: aujourdhui,
      p_limite: LIMITES.mandatsEcheance,
    }),
    appeler(client, 'mandats_sans_nouvelles', {
      p_aujourdhui: aujourdhui,
      p_jours: JOURS_SANS_NOUVELLES,
      p_limite: LIMITES.vendeursSansNouvelles,
    }),
    appeler(client, 'transactions_echeances_proches', {
      p_aujourdhui: aujourdhui,
      p_jours: JOURS_ECHEANCE_PROCHE,
      p_limite: LIMITES.echeancesVentes,
    }),
    appeler(client, 'rapprochements_nouveaux', {
      p_aujourdhui: aujourdhui,
      p_limite: LIMITES.rapprochements,
    }),
    appeler(client, 'mandats_checklist_en_retard', {
      p_aujourdhui: aujourdhui,
      p_limite: LIMITES.checklistsEnRetard,
    }),
    // Mandats signés hors établissement il y a peu, sans demande expresse : la fin du délai
    // se calcule ici (jours fériés compris), comme sur la fiche du mandat.
    listerPage(client, 'mandats', {
      filtres: [
        { colonne: 'etat', genre: 'egal', valeur: 'actif' },
        { colonne: 'hors_etablissement', genre: 'egal', valeur: 'true' },
        { colonne: 'demande_expresse', genre: 'egal', valeur: 'false' },
        {
          colonne: 'date_signature',
          genre: 'min',
          valeur: ajouterJours(aujourdhui, -JOURS_MAX_RETRACTATION),
        },
      ],
      tri: [{ colonne: 'date_signature' }, { colonne: 'id' }],
      debut: 0,
      taille: LIMITES.retractations,
    }),
    // Les alertes traitées ou reportées qui ne doivent pas encore revenir.
    listerPage(client, 'alertes_reportees', {
      filtres: [{ colonne: 'jusqu_au', genre: 'min', valeur: ajouterJours(aujourdhui, 1) }],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: LIMITES.alertesReportees,
    }),
    // La première fiche créée : depuis quand la base sert (rappel d'export, étape G.4).
    listerPage(client, 'contacts', {
      archives: 'avec',
      tri: [{ colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: 1,
    }),
    // Obligations personnelles (étape 4.5) : échéances à 60 jours ou moins, formations de l'année.
    listerEcheances(client, limiteRappels(aujourdhui)),
    listerFormations(client, Number(aujourdhui.slice(0, 4)), LIMITES.formations),
    // Les annonces de pige dont le rappel est dû : elles ne sont pas des tâches.
    listerPage(client, 'annonces_pige', {
      filtres: [{ colonne: 'rappel_le', genre: 'max', valeur: aujourdhui }],
      tri: [{ colonne: 'rappel_le' }, { colonne: 'id' }],
      debut: 0,
      taille: LIMITES.rappelsPige,
    }),
  ])
  const annonces = annoncesDues.ok ? annoncesDues.donnees.lignes : []
  const zonesSansAdresse = [
    ...new Set(
      annonces.flatMap((a) => (a.adresse === '' && a.zone_id !== null ? [a.zone_id] : [])),
    ),
  ]
  const sauvegardes = reglages.ok ? reglages.donnees.sauvegardes : null
  const nomAffiche = reglages.ok ? reglages.donnees.reglages.nom_affiche : ''
  const dernierExport =
    sauvegardes === null
      ? null
      : { jours: joursDepuisExport(sauvegardes.dernier_export_le, aujourdhui) }
  const debut = premiereFiche.ok ? premiereFiche.donnees.lignes[0]?.created_at : undefined
  const instantDebut = debut === undefined ? Number.NaN : new Date(debut).getTime()
  const joursDUtilisation = Number.isNaN(instantDebut)
    ? null
    : joursDepuis(dateDuJour(new Date(instantDebut)), aujourdhui)
  const rappelExport =
    dernierExport !== null && exportDansAlertes(dernierExport.jours, joursDUtilisation)

  const blocAgenda = reunir([agenda], LIMITES.agenda)
  const blocRelances = reunir([relancesEnRetard, relancesDuJour], LIMITES.relances)
  const blocTaches = reunir([tachesEnRetard, tachesDuJour], LIMITES.taches)
  const lignesCalmes: LigneProjetCalme[] = calmes.ok ? calmes.donnees : []
  const lignesEcheances: LigneEcheance[] = echeances.ok ? echeances.donnees : []
  const lignesSansNouvelles: LigneSansNouvelles[] = sansNouvelles.ok ? sansNouvelles.donnees : []
  const lignesEcheancesVentes: LigneEcheanceVente[] = echeancesVentes.ok
    ? echeancesVentes.donnees
    : []
  const lignesRapprochements: LigneRapprochementNouveau[] = rapprochements.ok
    ? rapprochements.donnees
    : []
  const lignesRetards: LigneChecklistRetard[] = retardsChecklists.ok
    ? retardsChecklists.donnees
    : []
  const proches = retractations.ok
    ? retractationsProches(retractations.donnees.lignes, aujourdhui)
    : []

  // Seconde vague : les fiches liées à toutes ces lignes, et la dernière activité des
  // contacts à relancer et des contacts sans prochaine action.
  const liees: AvecLiens[] = [
    ...(blocAgenda.ok ? blocAgenda.donnees.lignes : []),
    ...(blocRelances.ok ? blocRelances.donnees.lignes : []),
    ...(blocTaches.ok ? blocTaches.donnees.lignes : []),
    ...lignesCalmes,
    ...lignesEcheances,
    ...lignesSansNouvelles,
    ...lignesEcheancesVentes,
    ...lignesRapprochements,
    ...lignesRetards,
    ...proches.map(({ mandat }) => ({ contact_id: null, bien_id: mandat.bien_id })),
    ...annonces.map((a) => ({ contact_id: a.contact_id, bien_id: null })),
    ...(demandes.ok
      ? demandes.donnees.lignes.map((p) => ({
          contact_id: p.contact_id,
          bien_id: p.bien_origine_id,
        }))
      : []),
  ]
  const contactsARelancer = [
    ...new Set([
      ...(blocRelances.ok
        ? blocRelances.donnees.lignes.flatMap((t) => (t.contact_id === null ? [] : [t.contact_id]))
        : []),
      ...(sansAction.ok ? sansAction.donnees.lignes.map((contact) => contact.id) : []),
    ]),
  ]
  const idsEcheances = lignesEcheances.map((ligne) => ligne.mandat_id)
  // Tri des fiches inactives (étape 4.6) : compté seulement quand le trimestre est passé.
  const tri = reglages.ok ? reglages.donnees.tri : null
  const [fiches, dernieres, mandatsAEcheance, inactives, zonesLues] = await Promise.all([
    lireFiches(client, liees),
    contactsARelancer.length > 0
      ? appeler(client, 'dernieres_activites', { p_contacts: contactsARelancer })
      : Promise.resolve({ ok: true, donnees: [] } as Resultat<Activite[]>),
    // Les mandats à échéance en entier : renouveler, renégocier et clôturer en ont besoin.
    idsEcheances.length > 0
      ? listerPage(client, 'mandats', {
          filtres: [{ colonne: 'id', genre: 'parmi', valeur: idsEcheances }],
          tri: [{ colonne: 'id' }],
          debut: 0,
          taille: idsEcheances.length,
        })
      : Promise.resolve({ ok: true, donnees: { lignes: [], total: 0 } } as Resultat<
          PageLignes<Mandat>
        >),
    tri !== null && triAFaire(tri.triLe, aujourdhui)
      ? listerFichesInactives(client, aujourdhui, tri.mois, 1)
      : Promise.resolve(null),
    zonesSansAdresse.length > 0
      ? listerPage(client, 'zones', {
          archives: 'avec',
          filtres: [{ colonne: 'id', genre: 'parmi', valeur: zonesSansAdresse }],
          tri: [{ colonne: 'id' }],
          debut: 0,
          taille: zonesSansAdresse.length,
        })
      : Promise.resolve(null),
  ])
  if (!fiches.ok) {
    return {
      agenda: fiches,
      relances: fiches,
      taches: fiches,
      alertes: fiches,
      nouveautes: fiches,
      rapprochements: fiches,
      rappelsPige: fiches,
      nomAffiche,
      faitesDuJour,
      dernierExport,
    }
  }
  const lues = fiches.donnees
  const derniereDe = new Map(
    (dernieres.ok ? dernieres.donnees : []).flatMap((a) =>
      a.contact_id === null ? [] : [[a.contact_id, a] as const],
    ),
  )

  const nomsZones = new Map(
    (zonesLues?.ok ? zonesLues.donnees.lignes : []).map((z) => [z.id, z.nom]),
  )

  return {
    rappelsPige: annoncesDues.ok
      ? {
          ok: true,
          donnees: rappelsDePige(annonces, lues.contacts, aujourdhui).map((annonce) => ({
            annonce,
            vendeur:
              annonce.contact_id === null ? null : (lues.contacts.get(annonce.contact_id) ?? null),
            nomZone: annonce.zone_id === null ? null : (nomsZones.get(annonce.zone_id) ?? null),
          })),
        }
      : annoncesDues,
    agenda: avecFiches(blocAgenda, (tache) => afficher(tache, lues)),
    relances: avecFiches(blocRelances, (tache) => ({
      ...afficher(tache, lues),
      derniere:
        tache.contact_id === null || !dernieres.ok
          ? undefined
          : (derniereDe.get(tache.contact_id) ?? null),
    })),
    taches: avecFiches(blocTaches, (tache) => afficher(tache, lues)),
    alertes: construireAlertes(
      // Règle « Contacts sans prochaine action » désactivée : ils ne sont plus signalés ici
      // (la vue reste dans Contacts).
      reglages.ok && !revueSansActionActive(reglages.donnees.reglages.automatisations)
        ? { ok: true, donnees: { lignes: [], total: 0 } }
        : sansAction,
      dernieres.ok ? (id) => derniereDe.get(id)?.date_activite ?? null : () => undefined,
      calmes.ok ? { ok: true, donnees: lignesCalmes } : calmes,
      suiviMandats(echeances, mandatsAEcheance, sansNouvelles, lues),
      echeancesVentes.ok
        ? { ok: true, donnees: lotEcheancesVentes(lignesEcheancesVentes, lues) }
        : echeancesVentes,
      retardsChecklists.ok
        ? { ok: true, donnees: lotChecklists(lignesRetards, lues) }
        : retardsChecklists,
      retractations.ok
        ? {
            ok: true,
            donnees: {
              total: proches.length,
              alertes: proches.map(({ mandat, fin }) => ({
                genre: 'retractation_mandat',
                cle: `retractation-${mandat.id}`,
                retractation: {
                  mandat,
                  fin,
                  ...fichesDe({ contact_id: null, bien_id: mandat.bien_id }, lues),
                },
              })),
            },
          }
        : retractations,
      // Si elles n'ont pas pu être lues, toutes les alertes s'affichent.
      new Set(masquees.ok ? masquees.donnees.lignes.map((ligne) => ligne.cle) : []),
      lues,
      // Si les réglages n'ont pas pu être lus, le rappel est simplement omis.
      rappelExport ? { jours: dernierExport.jours } : null,
      sauvegardes === null
        ? null
        : joursDeRetardSauvegarde(sauvegardes.derniere_sauvegarde_le, aujourdhui),
      echeancesPro.ok
        ? { ok: true, donnees: lotEcheancesPro(echeancesPro.donnees, aujourdhui) }
        : echeancesPro,
      // Formations ou réglages illisibles : le rappel de fin d'année est omis.
      // Une base encore vide (aucune fiche) n'a rien à rappeler, comme pour l'export.
      formations.ok && reglages.ok && joursDUtilisation !== null
        ? lotFormation(
            compteurFormation(
              formations.donnees,
              Number(aujourdhui.slice(0, 4)),
              reglages.donnees.reglages.formation_objectif,
            ),
            aujourdhui,
          )
        : { alertes: [], total: 0 },
      // Lecture impossible ou trimestre pas encore passé : le rappel est omis.
      tri !== null && inactives !== null && inactives.ok
        ? lotTriInactives(inactives.donnees.total, tri.triLe, aujourdhui)
        : { alertes: [], total: 0 },
      aujourdhui,
    ),
    nouveautes: demandes.ok
      ? {
          ok: true,
          donnees: {
            total: demandes.donnees.total ?? demandes.donnees.lignes.length,
            lignes: demandes.donnees.lignes.map((projet) => ({
              projet,
              recueLe: projet.recue_le ?? projet.created_at,
              ...fichesDe({ contact_id: projet.contact_id, bien_id: projet.bien_origine_id }, lues),
            })),
          },
        }
      : demandes,
    rapprochements: rapprochements.ok
      ? {
          ok: true,
          donnees: {
            groupes: grouperParBien(lignesRapprochements, {
              contact: (id) => lues.contacts.get(id) ?? null,
              bien: (id) => lues.biens.get(id) ?? null,
            }),
            total: Number(lignesRapprochements[0]?.total ?? 0),
          },
        }
      : rapprochements,
    nomAffiche,
    faitesDuJour,
    dernierExport,
  }
}

function avecFiches<L>(
  bloc: Resultat<ContenuBloc<Tache>>,
  transformer: (tache: Tache) => L,
): Resultat<ContenuBloc<L>> {
  if (!bloc.ok) return bloc
  return {
    ok: true,
    donnees: { total: bloc.donnees.total, lignes: bloc.donnees.lignes.map(transformer) },
  }
}

/** Les alertes lues d'un genre, et leur nombre total connu de la base. */
export type Lot = { alertes: Alerte[]; total: number }

/** Les échéances proches ou dépassées des ventes en cours. */
function lotEcheancesVentes(lignes: readonly LigneEcheanceVente[], fiches: FichesLues): Lot {
  return {
    total: Number(lignes[0]?.total ?? 0),
    alertes: lignes.map((ligne) => ({
      genre: 'echeance_vente',
      cle: `vente-${ligne.echeance_id}`,
      echeance: {
        echeanceId: ligne.echeance_id,
        transactionId: ligne.transaction_id,
        nature: ligne.nature,
        libelle: ligne.libelle,
        echeanceLe: ligne.echeance_le,
        jours: ligne.jours,
        ...fichesDe(ligne, fiches),
      },
    })),
  }
}

/**
 * Les échéances professionnelles à 60 jours ou moins, ou dépassées. La clé suit le palier :
 * une alerte reportée au premier rappel revient au second, puis une fois la date dépassée.
 */
export function lotEcheancesPro(
  lues: { lignes: readonly EcheancePro[]; total: number },
  aujourdhui: string,
): Lot {
  const alertes = lues.lignes.flatMap((echeance): Alerte[] => {
    const palier = palierEcheance(echeance.fin_le, aujourdhui)
    if (palier === null) return []
    const nom = palier === 0 ? 'depassee' : String(palier)
    return [{ genre: 'echeance_pro', cle: `echeance_pro_${nom}-${echeance.id}`, echeance, palier }]
  })
  return { alertes, total: Math.max(alertes.length, lues.total) }
}

/**
 * Le rappel du tri des fiches inactives (étape 4.6) : chaque trimestre, s'il reste au moins
 * une fiche sans échange depuis la durée choisie. La clé change à chaque tri noté : une
 * alerte reportée ou traitée revient au trimestre suivant.
 */
export function lotTriInactives(nombre: number, triLe: string | null, aujourdhui: string): Lot {
  if (nombre <= 0 || !triAFaire(triLe, aujourdhui)) return { alertes: [], total: 0 }
  return {
    alertes: [{ genre: 'tri_inactives', cle: `tri_inactives-${triLe ?? 'jamais'}`, nombre, triLe }],
    total: 1,
  }
}

/** Le rappel de formation de fin d'année, s'il doit paraître (`formationEnRetard`). */
export function lotFormation(compteur: CompteurFormation, aujourdhui: string): Lot {
  if (!formationEnRetard(compteur, aujourdhui)) return { alertes: [], total: 0 }
  return {
    alertes: [{ genre: 'formation_retard', cle: `formation-${compteur.annee}`, compteur }],
    total: 1,
  }
}

/** Les mandats dont la mise en vente a des étapes en retard. */
function lotChecklists(lignes: readonly LigneChecklistRetard[], fiches: FichesLues): Lot {
  return {
    total: Number(lignes[0]?.total ?? 0),
    alertes: lignes.map((ligne) => ({
      genre: 'checklist_retard',
      cle: `checklist-${ligne.mandat_id}`,
      retard: {
        mandatId: ligne.mandat_id,
        premiereEcheance: ligne.premiere_echeance,
        nombre: ligne.nombre,
        libelles: ligne.libelles,
        ...fichesDe(ligne, fiches),
      },
    })),
  }
}

/** La clé d'une alerte de mandat à échéance : un palier franchi fait revenir une alerte reportée. */
function clePalier(ligne: LigneEcheance): string {
  const palier = ligne.palier <= 0 ? 'echu' : ligne.premier ? 'premier' : 'second'
  return `echeance_${palier}-${ligne.mandat_id}`
}

/** Les alertes des mandats : échéances, puis vendeurs sans nouvelles. */
function suiviMandats(
  echeances: Resultat<LigneEcheance[]>,
  mandats: Resultat<PageLignes<Mandat>>,
  sansNouvelles: Resultat<LigneSansNouvelles[]>,
  fiches: FichesLues,
): Resultat<Lot[]> {
  if (!echeances.ok) return echeances
  if (!mandats.ok) return mandats
  if (!sansNouvelles.ok) return sansNouvelles
  const parId = new Map(mandats.donnees.lignes.map((mandat) => [mandat.id, mandat]))
  return {
    ok: true,
    donnees: [
      {
        total: Number(echeances.donnees[0]?.total ?? 0),
        alertes: echeances.donnees.flatMap((ligne): Alerte[] => {
          const mandat = parId.get(ligne.mandat_id)
          if (mandat === undefined) return []
          return [
            {
              genre: 'mandat_echeance',
              cle: clePalier(ligne),
              echeance: {
                mandat,
                jours: ligne.jours,
                palier: ligne.palier,
                premier: ligne.premier,
                ...fichesDe(ligne, fiches),
              },
            },
          ]
        }),
      },
      {
        total: Number(sansNouvelles.donnees[0]?.total ?? 0),
        alertes: sansNouvelles.donnees.map((ligne) => ({
          genre: 'vendeur_sans_nouvelles',
          cle: `nouvelles-${ligne.mandat_id}`,
          suivi: {
            mandatId: ligne.mandat_id,
            depuis: ligne.sans_nouvelles_depuis,
            derniere: ligne.derniere_nouvelle_le,
            ...fichesDe(ligne, fiches),
          },
        })),
      },
    ],
  }
}

/**
 * Toutes les alertes, regroupées et hiérarchisées (voir `alertes.ts`) : les plus urgentes
 * d'abord, sans celles qui ont été traitées ou reportées.
 */
function construireAlertes(
  sansAction: Resultat<PageLignes<Contact>>,
  dernierEchangeDe: (id: string) => string | null | undefined,
  calmes: Resultat<LigneProjetCalme[]>,
  mandats: Resultat<Lot[]>,
  ventes: Resultat<Lot>,
  checklists: Resultat<Lot>,
  retractations: Resultat<Lot>,
  masquees: ReadonlySet<string>,
  fiches: FichesLues,
  /** Le rappel d'export, s'il doit paraître (`exportDansAlertes`) ; `null` sinon. */
  rappelExport: { jours: number | null } | null,
  /** Âge de la dernière sauvegarde automatique si elle ne se fait plus ; `null` sinon. */
  retardSauvegarde: number | null,
  echeancesPro: Resultat<Lot>,
  formation: Lot,
  triInactives: Lot,
  aujourdhui: string,
): Resultat<GroupeAlertes[]> {
  if (!sansAction.ok) return sansAction
  if (!calmes.ok) return calmes
  if (!mandats.ok) return mandats
  if (!ventes.ok) return ventes
  if (!checklists.ok) return checklists
  if (!retractations.ok) return retractations
  if (!echeancesPro.ok) return echeancesPro
  const lots: Lot[] = [
    echeancesPro.donnees,
    formation,
    triInactives,
    {
      total: rappelExport !== null ? 1 : 0,
      alertes:
        rappelExport !== null
          ? [{ genre: 'export_a_faire', cle: 'export', jours: rappelExport.jours }]
          : [],
    },
    {
      total: retardSauvegarde !== null ? 1 : 0,
      alertes:
        retardSauvegarde !== null
          ? [{ genre: 'sauvegarde_en_retard', cle: 'sauvegarde', jours: retardSauvegarde }]
          : [],
    },
    ventes.donnees,
    retractations.donnees,
    checklists.donnees,
    ...mandats.donnees,
    {
      total: Number(calmes.donnees[0]?.total ?? 0),
      alertes: calmes.donnees.map((ligne) => ({
        genre: 'projet_sans_activite',
        cle: `projet-${ligne.projet_id}`,
        projet: {
          genre: ligne.genre === 'acquereur' ? 'acquereur' : 'vendeur',
          projetId: ligne.projet_id,
          etape: ligne.etape,
          calmeDepuis: ligne.calme_depuis,
          ...fichesDe(ligne, fiches),
        },
      })),
    },
    {
      total: sansAction.donnees.total ?? sansAction.donnees.lignes.length,
      // Vendeurs et acquéreurs d'abord, les plus chauds en tête.
      alertes: ordreSansAction(sansAction.donnees.lignes).map((contact) => ({
        genre: 'contact_sans_action',
        cle: `contact-${contact.id}`,
        contact,
        dernierEchangeLe: dernierEchangeDe(contact.id),
      })),
    },
  ]
  const totaux: Partial<Record<Alerte['genre'], number>> = {}
  const alertes: Alerte[] = []
  for (const lot of lots) {
    alertes.push(...lot.alertes)
    const genre = lot.alertes[0]?.genre
    if (genre !== undefined) totaux[genre] = lot.total
  }
  return { ok: true, donnees: hierarchiser(alertes, totaux, masquees, aujourdhui) }
}
