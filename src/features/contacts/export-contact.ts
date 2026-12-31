import type { SupabaseClient } from '@supabase/supabase-js'
import { listerPage, type Resultat } from '../../lib/donnees'
import { texteMotifVente, texteRaisonRefus } from '../../lib/propositions'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { adresseBien, libelleTypes, type Bien } from '../biens/biens'
import { formaterQuotePart, listerBiensDuContact, type BienDuContact } from '../biens/proprietaires'
import {
  libelleMotifAppel,
  listerAppelsSansAccord,
  resumeAccord,
  type AppelSansAccord,
} from './consentement'
import {
  libelleCivilite,
  libelleRole,
  libelleSource,
  lireContact,
  nomComplet,
  TEMPERATURES,
  type Contact,
} from './contacts'
import {
  horaireTache,
  libelleCategorie,
  libelleEtatTache,
  listerTachesLiees,
  type TacheAffichee,
} from '../taches/taches'
import { formaterTelephone } from './telephone'
import {
  listerHistoriqueContact,
  resumeChangement,
  type LigneHistorique,
} from '../historique/historique'
import {
  libelleEtape,
  libelleEtatProjet,
  libelleMotifPerte,
  libelleTypeMandat,
} from '../projets/pipeline-vendeur'
import { listerProjetsVendeursLies, type ProjetVendeurAffiche } from '../projets/projets-vendeurs'
import { accorder, formaterDecimal, formaterPrix } from '../../lib/nombres'
import { libelleReponsePige, type AnnoncePige } from '../campagnes/campagnes'
import type { LigneChecklist } from '../checklists/regles-checklist'
import type { CompteRendu } from '../mandats/suivi-vendeur'
import { lireSuiviVentes } from '../transactions/dossier'
import type { EcheanceVente, PieceVente } from '../transactions/echeancier'
import type { Trajet } from '../finances/trajets'
import {
  horaireActivite,
  lignesCompteRenduVisite,
  listerToutJournalContact,
  titreActivite,
  type ActiviteAffichee,
} from '../activites/activites'
import {
  libelleReaction,
  listerBiensProposes,
  type BienProposeAffiche,
} from '../acquereurs/biens-proposes'
import {
  libelleBudget,
  libelleEtapeAcquereur,
  libelleEtatAcquereur,
  libelleFinancement,
  libelleTypesRecherches,
  libelleMotifPerteAcquereur,
  libelleUrgence,
  resumeOrigine,
} from '../acquereurs/pipeline-acquereur'
import {
  listerProjetsAcquereursDuContact,
  type ProjetAcquereurAffiche,
} from '../acquereurs/projets-acquereurs'
import { listerAvenants, listerMandatsLies } from '../mandats/mandats'
import {
  libelleEtapeTransaction,
  libelleEtatOffre,
  phraseIssue,
  type Offre,
  type Transaction,
} from '../transactions/regles-transaction'
import {
  lireBiensParIds,
  listerOffres,
  listerTransactionsLiees,
} from '../transactions/transactions'
import { libelleAuteur, resumeOffre, type TourOffre } from '../transactions/tours-offre'
import {
  phraseFinMandat,
  resumeAvenant,
  resumeHonoraires,
  titreMandat,
  type Avenant,
  type Mandat,
} from '../mandats/regles-mandat'

/**
 * Export d'un contact (droit d'accès) : un fichier texte lisible par tous, qui contient
 * tout ce que la base sait de la personne. Chaque colonne de la table y figure : un test
 * échoue si une colonne ajoutée plus tard est oubliée ici.
 */

/** Tout ce que la base contient sur une personne. */
export type DonneesContact = {
  contact: Contact
  /** Les fiches en double fusionnées dans celle-ci : elles décrivent la même personne. */
  fichesFusionnees: Contact[]
  /** Les appels passés sans accord, toutes fiches confondues, les plus récents d'abord. */
  appels: AppelSansAccord[]
  /** Les biens dont la personne est ou a été notée propriétaire, toutes fiches confondues. */
  biens: BienDuContact[]
  /** Les tâches et rendez-vous liés à la personne (à faire, faits, annulés). */
  taches: TacheAffichee[]
  /** Le journal d'activité de la personne, retraits compris, le plus récent d'abord. */
  activites: ActiviteAffichee[]
  /** Ses projets de vente, archivés compris. */
  projetsVendeurs: ProjetVendeurAffiche[]
  /**
   * Ses projets d'achat (comme acquéreur ou co-acquéreur), archivés compris, chacun avec les
   * biens qui lui ont été proposés.
   */
  projetsAcquereurs: { affiche: ProjetAcquereurAffiche; proposes: BienProposeAffiche[] }[]
  /**
   * Les mandats de ses projets de vente, archivés compris, chacun avec ses avenants, les
   * notes de mise en vente et les comptes rendus envoyés au vendeur.
   */
  mandats: {
    mandat: Mandat
    avenants: Avenant[]
    miseEnVente: Pick<LigneChecklist, 'libelle' | 'note'>[]
    comptesRendus: Pick<CompteRendu, 'envoye_le' | 'texte'>[]
  }[]
  /** Les offres de ses projets d'achat, archivées comprises, avec leurs tours et leur bien. */
  offres: { offre: Offre; tours: TourOffre[]; bien: Bien | null }[]
  /** Les ventes où la personne figure : comme vendeur, acquéreur ou notaire, avec le bien. */
  ventes: {
    transaction: Transaction
    bien: Bien | null
    roles: string[]
    /** Échéances et pièces annotées : seulement si la personne est partie à la vente. */
    echeances: Pick<EcheanceVente, 'libelle' | 'echeance_le' | 'note'>[]
    pieces: Pick<PieceVente, 'libelle' | 'note'>[]
  }[]
  /** Les annonces de pige rattachées à la personne, archivées comprises. */
  annonces: Pick<
    AnnoncePige,
    | 'adresse'
    | 'ville'
    | 'type_bien'
    | 'prix'
    | 'lien'
    | 'reponse'
    | 'appels'
    | 'created_at'
    | 'dernier_appel_le'
    | 'notes'
    | 'archived_at'
  >[]
  /** Les trajets liés à ses rendez-vous. */
  trajets: Pick<Trajet, 'trajet_le' | 'motif' | 'distance'>[]
  /** Les changements notés par la base, toutes fiches confondues, les plus anciens d'abord. */
  historique: Pick<
    LigneHistorique,
    'objet' | 'jour' | 'champ' | 'ancienne' | 'nouvelle' | 'origine'
  >[]
}

/** La personne est-elle vendeur ou acquéreur de la vente (et pas seulement notaire) ? */
const estPartie = (roles: readonly string[]) =>
  roles.includes('vendeur') || roles.includes('acquéreur')

const ouiNon = (valeur: boolean) => (valeur ? 'Oui' : 'Non')

type LigneExport = { colonne: keyof Contact; libelle: string; valeur: (c: Contact) => string }

/** Les rubriques du fichier. Une valeur vide est écrite « non renseigné ». */
export const RUBRIQUES_EXPORT: readonly { titre: string; lignes: readonly LigneExport[] }[] = [
  {
    titre: 'Identité',
    lignes: [
      {
        colonne: 'type',
        libelle: 'Type',
        valeur: (c) => (c.type === 'societe' ? 'Société' : 'Personne'),
      },
      {
        colonne: 'civilite',
        libelle: 'Civilité',
        valeur: (c) => libelleCivilite(c.civilite) ?? '',
      },
      { colonne: 'prenom', libelle: 'Prénom', valeur: (c) => c.prenom },
      { colonne: 'nom', libelle: 'Nom', valeur: (c) => c.nom },
      { colonne: 'raison_sociale', libelle: 'Société', valeur: (c) => c.raison_sociale },
    ],
  },
  {
    titre: 'Coordonnées',
    lignes: [
      {
        colonne: 'telephones',
        libelle: 'Téléphones',
        valeur: (c) => c.telephones.map(formaterTelephone).join(', '),
      },
      { colonne: 'courriels', libelle: 'Courriels', valeur: (c) => c.courriels.join(', ') },
      { colonne: 'adresse', libelle: 'Adresse', valeur: (c) => c.adresse },
      { colonne: 'code_postal', libelle: 'Code postal', valeur: (c) => c.code_postal },
      { colonne: 'ville', libelle: 'Ville', valeur: (c) => c.ville },
    ],
  },
  {
    titre: 'Qualification',
    lignes: [
      { colonne: 'roles', libelle: 'Rôles', valeur: (c) => c.roles.map(libelleRole).join(', ') },
      { colonne: 'etiquettes', libelle: 'Étiquettes', valeur: (c) => c.etiquettes.join(', ') },
      {
        colonne: 'temperature',
        libelle: 'Température',
        valeur: (c) => {
          const temperature = TEMPERATURES.find((option) => option.valeur === c.temperature)
          return temperature === undefined ? '' : `${temperature.libelle} (${temperature.detail})`
        },
      },
    ],
  },
  {
    titre: 'Origine des données',
    lignes: [
      { colonne: 'source', libelle: 'Source', valeur: (c) => libelleSource(c.source) ?? '' },
      { colonne: 'source_detail', libelle: 'Détail de la source', valeur: (c) => c.source_detail },
      {
        colonne: 'recommande_par_id',
        libelle: 'Recommandé par',
        // Le nom de la personne qui a recommandé est une donnée d'un tiers : il n'est pas écrit.
        valeur: (c) => (c.recommande_par_id === null ? '' : 'un autre contact du fichier'),
      },
      {
        colonne: 'campagne_id',
        libelle: 'Campagne de prospection',
        valeur: (c) => (c.campagne_id === null ? '' : 'oui : boitage, porte-à-porte ou pige'),
      },
      {
        colonne: 'collecte_origine',
        libelle: 'Comment les données ont été obtenues',
        valeur: (c) => c.collecte_origine,
      },
      {
        colonne: 'collecte_date',
        libelle: 'Date de collecte',
        valeur: (c) => formaterDate(c.collecte_date),
      },
    ],
  },
  {
    titre: 'Consentement',
    lignes: [
      {
        colonne: 'accord_appel',
        libelle: 'Accord pour être appelé',
        valeur: (c) => resumeAccord({ accord_appel: c.accord_appel, accord_appel_date: null }),
      },
      {
        colonne: 'accord_appel_date',
        libelle: "Date de l'accord ou du refus",
        valeur: (c) => formaterDate(c.accord_appel_date),
      },
      {
        colonne: 'accord_appel_preuve',
        libelle: "Comment l'accord a été obtenu",
        valeur: (c) => c.accord_appel_preuve,
      },
      {
        colonne: 'client_existant',
        libelle: 'Client existant',
        valeur: (c) => ouiNon(c.client_existant),
      },
      {
        colonne: 'opposition_demarchage',
        libelle: 'Opposition au démarchage',
        valeur: (c) => ouiNon(c.opposition_demarchage),
      },
      {
        colonne: 'opposition_demarchage_date',
        libelle: "Date de l'opposition",
        valeur: (c) => formaterDate(c.opposition_demarchage_date),
      },
    ],
  },
  {
    titre: 'Suivi de la fiche',
    lignes: [
      {
        colonne: 'dernier_contact_le',
        libelle: 'Dernier contact',
        valeur: (c) => formaterDate(c.dernier_contact_le),
      },
      {
        colonne: 'prochaine_action_le',
        libelle: 'Prochaine action prévue le',
        valeur: (c) => formaterDate(c.prochaine_action_le),
      },
      {
        colonne: 'sans_prochaine_action_le',
        libelle: 'Absence de prochaine action confirmée le',
        valeur: (c) => formaterDate(c.sans_prochaine_action_le),
      },
      {
        colonne: 'created_at',
        libelle: 'Fiche créée le',
        valeur: (c) => formaterDate(c.created_at),
      },
      {
        colonne: 'updated_at',
        libelle: 'Fiche modifiée le',
        valeur: (c) => formaterDate(c.updated_at),
      },
      {
        colonne: 'archived_at',
        libelle: 'Fiche archivée le',
        valeur: (c) => formaterDate(c.archived_at),
      },
      {
        colonne: 'fusionne_dans_id',
        libelle: 'Fiche fusionnée dans une autre',
        valeur: (c) => ouiNon(c.fusionne_dans_id !== null),
      },
      {
        colonne: 'anonymise_le',
        libelle: 'Fiche anonymisée le',
        valeur: (c) => formaterDate(c.anonymise_le),
      },
    ],
  },
  { titre: 'Notes', lignes: [{ colonne: 'notes', libelle: 'Notes', valeur: (c) => c.notes }] },
]

/**
 * Colonnes volontairement absentes du fichier : identifiants internes, et textes que la
 * base recalcule à partir des autres colonnes (ils ne contiennent rien de plus).
 */
export const COLONNES_NON_EXPORTEES: readonly (keyof Contact)[] = [
  'id',
  'user_id',
  'nom_tri',
  'recherche',
]

function titre(texte: string): string[] {
  return ['', texte.toUpperCase(), '-'.repeat(texte.length)]
}

function lignesFiche(contact: Contact): string[] {
  return RUBRIQUES_EXPORT.flatMap((rubrique) => [
    ...titre(rubrique.titre),
    ...rubrique.lignes.map((ligne) => {
      const valeur = ligne.valeur(contact)
      // Un texte sur plusieurs lignes (les notes) commence sous son libellé.
      const separateur = valeur.includes('\n') ? '\n' : ' '
      return `${ligne.libelle} :${separateur}${valeur === '' ? 'non renseigné' : valeur}`
    }),
  ])
}

/** Un projet de vente sur une ligne, avec tout ce qui est enregistré. */
function resumeProjetExport(
  projet: ProjetVendeurAffiche['projet'],
  bien: ProjetVendeurAffiche['bien'],
) {
  const montant = (valeur: number | null) => (valeur === null ? null : formaterPrix(valeur))
  const date = (valeur: string | null) => (valeur === null ? null : formaterDate(valeur))
  const morceaux: [string, string | null][] = [
    ['bien', bien === null ? null : adresseBien(bien)],
    ['étape', libelleEtape(projet.etape)],
    ['état', libelleEtatProjet(projet.etat)],
    ['ouvert le', formaterDate(projet.created_at)],
    ['motif de vente', texteMotifVente(projet) || null],
    ['échéance souhaitée', date(projet.echeance_souhaitee)],
    ['prix espéré', montant(projet.prix_espere)],
    ['estimation basse', montant(projet.estimation_basse)],
    ['estimation haute', montant(projet.estimation_haute)],
    ['estimé le', date(projet.estimation_le)],
    ['avis de valeur remis le', date(projet.avis_remis_le)],
    [
      'autres agences consultées',
      projet.agences_consultees === '' ? null : projet.agences_consultees,
    ],
    ['mandat signé ailleurs', projet.mandat_ailleurs ? 'oui' : null],
    ['fin du mandat ailleurs', date(projet.mandat_ailleurs_fin)],
    ['mandat', projet.mandat_type === null ? null : libelleTypeMandat(projet.mandat_type)],
    ['mandat signé le', date(projet.mandat_le)],
    ['à recontacter le', date(projet.recontacter_le)],
    ['motif de perte', projet.motif_perte === null ? null : libelleMotifPerte(projet.motif_perte)],
    ['précision', projet.motif_perte_detail === '' ? null : projet.motif_perte_detail],
    ['notes', projet.notes === '' ? null : projet.notes],
    ['archivé le', date(projet.archived_at)],
  ]
  return morceaux
    .filter((morceau): morceau is [string, string] => morceau[1] !== null)
    .map(([nom, valeur]) => `${nom} : ${valeur}`)
    .join(' — ')
}

/** Un projet d'achat sur une ligne, avec tout ce qui est enregistré. */
function resumeProjetAcquereurExport(
  { projet, contact, coAcquereur, bienOrigine }: ProjetAcquereurAffiche,
  idFiche: string,
) {
  const montant = (valeur: number | null) => (valeur === null ? null : formaterPrix(valeur))
  const date = (valeur: string | null) => (valeur === null ? null : formaterDate(valeur))
  const autre = projet.contact_id === idFiche ? coAcquereur : contact
  const morceaux: [string, string | null][] = [
    ['rôle', projet.contact_id === idFiche ? 'acquéreur' : 'co-acquéreur'],
    [
      projet.contact_id === idFiche ? 'co-acquéreur' : 'acquéreur',
      autre === null ? null : nomComplet(autre),
    ],
    ['étape', libelleEtapeAcquereur(projet.etape)],
    ['état', libelleEtatAcquereur(projet.etat)],
    ['ouvert le', formaterDate(projet.created_at)],
    ['origine', resumeOrigine(projet) || null],
    ['reçue le', date(projet.recue_le)],
    ['bien concerné', bienOrigine === null ? null : adresseBien(bienOrigine)],
    ['types', libelleTypesRecherches(projet) || null],
    ['secteurs', projet.secteurs.length === 0 ? null : projet.secteurs.join(', ')],
    ['budget', libelleBudget(projet.budget_min, projet.budget_max) || null],
    ['surface minimum', projet.surface_min === null ? null : `${projet.surface_min} m²`],
    ['pièces minimum', projet.pieces_min === null ? null : String(projet.pieces_min)],
    ['indispensable', projet.criteres_indispensables || null],
    ['souhaité', projet.criteres_souhaites || null],
    ['urgence', projet.urgence === null ? null : libelleUrgence(projet.urgence)],
    ['financement', projet.financement === null ? null : libelleFinancement(projet.financement)],
    [
      'accord de principe',
      projet.financement === 'pret' ? (projet.accord_principe ? 'oui' : 'non') : null,
    ],
    ['apport', montant(projet.apport)],
    ['bien à vendre avant', projet.bien_a_vendre ? 'oui' : null],
    ['à recontacter le', date(projet.recontacter_le)],
    [
      'motif de perte',
      projet.motif_perte === null ? null : libelleMotifPerteAcquereur(projet.motif_perte),
    ],
    ['précision', projet.motif_perte_detail || null],
    ['offre acceptée le', date(projet.offre_le)],
    ['notes', projet.notes || null],
    ['archivé le', date(projet.archived_at)],
  ]
  return morceaux
    .filter((morceau): morceau is [string, string] => morceau[1] !== null)
    .map(([nom, valeur]) => `${nom} : ${valeur}`)
    .join(' — ')
}

/** Le contenu du fichier d'export, en clair. `date` : le jour de l'export (`2026-11-16`). */
export function texteExportContact(donnees: DonneesContact, date: string = dateDuJour()): string {
  const { contact, fichesFusionnees, appels, biens, taches, activites, projetsVendeurs } = donnees
  const { projetsAcquereurs, mandats, offres, ventes, annonces, trajets, historique } = donnees
  const idsFiches = new Set([contact.id, ...fichesFusionnees.map((fiche) => fiche.id)])
  const lignes = [
    `DONNÉES PERSONNELLES — ${nomComplet(contact)}`,
    `Document établi le ${formaterDate(date)} à partir du fichier de contacts ImmoCRM.`,
    'Il réunit toutes les informations enregistrées sur cette personne.',
    ...lignesFiche(contact),
    ...titre('Appels passés sans accord enregistré'),
  ]
  if (appels.length === 0) lignes.push('Aucun.')
  for (const appel of appels) {
    const morceaux = [
      formaterDate(appel.created_at),
      appel.telephone === '' ? null : formaterTelephone(appel.telephone),
      `motif : ${libelleMotifAppel(appel.motif)}`,
      appel.detail === '' ? null : appel.detail,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
  }
  lignes.push(...titre('Biens dont la personne est notée propriétaire'))
  if (biens.length === 0) lignes.push('Aucun.')
  for (const { lien, bien } of biens) {
    const morceaux = [
      adresseBien(bien),
      libelleTypes(bien),
      lien.quote_part === null ? null : `quote-part : ${formaterQuotePart(lien.quote_part)}`,
      lien.archived_at === null ? null : `lien retiré le ${formaterDate(lien.archived_at)}`,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
  }
  lignes.push(...titre('Projets de vente'))
  if (projetsVendeurs.length === 0) lignes.push('Aucun.')
  for (const { projet, bien } of projetsVendeurs)
    lignes.push(`- ${resumeProjetExport(projet, bien)}`)
  lignes.push(...titre('Mandats'))
  if (mandats.length === 0) lignes.push('Aucun.')
  for (const { mandat, avenants, miseEnVente, comptesRendus } of mandats) {
    const morceaux = [
      titreMandat(mandat),
      `signé le ${formaterDate(mandat.date_signature)}`,
      mandat.hors_etablissement ? 'hors établissement' : null,
      mandat.date_fin === null ? null : `fin le ${formaterDate(mandat.date_fin)}`,
      `prix : ${formaterPrix(mandat.prix_vente)}`,
      resumeHonoraires(mandat, formaterPrix),
      mandat.etat === 'actif' ? 'en cours' : phraseFinMandat(mandat, date).toLowerCase(),
      mandat.archived_at === null ? null : `archivé le ${formaterDate(mandat.archived_at)}`,
      mandat.notes === '' ? null : `notes : ${mandat.notes}`,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
    for (const { libelle, note } of miseEnVente) {
      if (note !== '') lignes.push(`  · mise en vente, ${libelle} : ${note}`)
    }
    for (const { envoye_le, texte } of comptesRendus) {
      lignes.push(`  · compte rendu envoyé le ${formaterDate(envoye_le)} : ${texte}`)
    }
    for (const avenant of avenants) {
      lignes.push(
        `  · avenant du ${formaterDate(avenant.date_avenant)} : ${resumeAvenant(avenant, formaterPrix)}`,
      )
    }
  }
  lignes.push(...titre("Projets d'achat"))
  if (projetsAcquereurs.length === 0) lignes.push('Aucun.')
  for (const { affiche, proposes } of projetsAcquereurs) {
    // La fiche (principale ou fusionnée) qui figure dans ce projet.
    const idFiche =
      [affiche.projet.contact_id, affiche.projet.co_acquereur_id].find(
        (idLie) => idLie !== null && idsFiches.has(idLie),
      ) ?? contact.id
    lignes.push(`- ${resumeProjetAcquereurExport(affiche, idFiche)}`)
    for (const { propose, bien } of proposes) {
      const morceaux = [
        bien === null ? 'bien introuvable' : adresseBien(bien),
        `proposé le ${formaterDate(propose.propose_le)}`,
        libelleReaction(propose.reaction).toLowerCase(),
        texteRaisonRefus(propose) === '' ? null : `raison : ${texteRaisonRefus(propose)}`,
      ]
      lignes.push(`  · bien proposé : ${morceaux.filter((m) => m !== null).join(' — ')}`)
    }
  }
  lignes.push(...titre("Offres d'achat"))
  if (offres.length === 0) lignes.push('Aucune.')
  for (const { offre, tours, bien } of offres) {
    const morceaux = [
      bien === null ? 'bien introuvable' : adresseBien(bien),
      resumeOffre(offre, tours),
      libelleEtatOffre(offre.etat).toLowerCase(),
      // Les conditions et précisions de chaque proposition sont dans ses tours, ci-dessous.
      offre.etat !== 'refusee' || offre.details === '' ? null : offre.details,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
    for (const tour of [...tours].reverse()) {
      const detail = [
        `tour ${tour.rang}, ${libelleAuteur(tour.auteur).toLowerCase()}`,
        `${formaterPrix(tour.montant)} le ${formaterDate(tour.tour_le)}`,
        tour.conditions === '' ? null : `conditions : ${tour.conditions}`,
        tour.details === '' ? null : tour.details,
      ]
      lignes.push(`  · ${detail.filter((morceau) => morceau !== null).join(' — ')}`)
    }
  }
  lignes.push(...titre('Ventes'))
  if (ventes.length === 0) lignes.push('Aucune.')
  for (const { transaction, bien, roles, echeances, pieces } of ventes) {
    const morceaux = [
      bien === null ? 'bien introuvable' : adresseBien(bien),
      roles.join(' et '),
      `prix : ${formaterPrix(transaction.prix_vente)}`,
      `offre acceptée le ${formaterDate(transaction.offre_acceptee_le)}`,
      transaction.compromis_le === null
        ? null
        : `compromis le ${formaterDate(transaction.compromis_le)}`,
      transaction.acte_le === null ? null : `acte le ${formaterDate(transaction.acte_le)}`,
      transaction.etat === 'en_cours'
        ? `en cours, étape « ${libelleEtapeTransaction(transaction.etape)} »`
        : phraseIssue(transaction).toLowerCase(),
      transaction.motif_annulation_detail === '' ? null : transaction.motif_annulation_detail,
      // La vigilance contre le blanchiment n'est pas reprise : la loi réserve son accès à la
      // CNIL (article L. 561-45 du code monétaire et financier).
      !estPartie(roles) || transaction.notes === '' ? null : `notes : ${transaction.notes}`,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
    for (const { libelle, echeance_le, note } of echeances) {
      if (note !== '') {
        lignes.push(`  · échéance « ${libelle} » du ${formaterDate(echeance_le)} : ${note}`)
      }
    }
    for (const { libelle, note } of pieces) {
      if (note !== '') lignes.push(`  · pièce « ${libelle} » : ${note}`)
    }
  }
  lignes.push(...titre('Annonces de pige'))
  if (annonces.length === 0) lignes.push('Aucune.')
  for (const annonce of annonces) {
    const morceaux = [
      [annonce.adresse, annonce.ville].filter((partie) => partie !== '').join(', ') || null,
      `relevée le ${formaterDate(annonce.created_at)}`,
      annonce.prix === null ? null : `prix : ${formaterPrix(annonce.prix)}`,
      annonce.lien === '' ? null : `lien : ${annonce.lien}`,
      annonce.appels === 0 ? null : accorder(annonce.appels, 'appel'),
      annonce.dernier_appel_le === null
        ? null
        : `dernier appel le ${formaterDate(annonce.dernier_appel_le)}`,
      annonce.reponse === ''
        ? null
        : `réponse : ${libelleReponsePige(annonce.reponse).toLowerCase()}`,
      annonce.notes === '' ? null : `notes : ${annonce.notes}`,
      annonce.type_bien === '' ? null : `type : ${annonce.type_bien}`,
      annonce.archived_at === null ? null : `archivée le ${formaterDate(annonce.archived_at)}`,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
  }
  lignes.push(...titre('Trajets liés à ses rendez-vous'))
  if (trajets.length === 0) lignes.push('Aucun.')
  for (const { trajet_le, motif, distance } of trajets) {
    lignes.push(`- ${formaterDate(trajet_le)} — ${motif} — ${formaterDecimal(distance)} km`)
  }
  lignes.push(...titre('Tâches et rendez-vous'))
  if (taches.length === 0) lignes.push('Aucun.')
  for (const { tache, bien } of taches) {
    const horaire = horaireTache(tache)
    const morceaux = [
      horaire === '' ? formaterDate(tache.echeance) : `${formaterDate(tache.echeance)}, ${horaire}`,
      libelleCategorie(tache.categorie),
      tache.titre,
      libelleEtatTache(tache.etat).toLowerCase(),
      tache.lieu === '' ? null : `lieu : ${tache.lieu}`,
      bien === null ? null : `bien : ${adresseBien(bien)}`,
      tache.motif === '' ? null : `motif : ${tache.motif}`,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
  }
  lignes.push(...titre("Journal d'activité"))
  if (activites.length === 0) lignes.push('Aucune.')
  for (const { activite, bien } of activites) {
    const morceaux = [
      `${formaterDate(`${activite.date_activite}T12:00:00Z`)}, ${horaireActivite(activite)}`,
      titreActivite(activite),
      bien === null ? null : `bien : ${adresseBien(bien)}`,
      activite.archived_at === null
        ? null
        : `retirée du journal le ${formaterDate(activite.archived_at)}`,
      ...lignesCompteRenduVisite(activite).map(
        ([nom, valeur]) => `${nom.toLowerCase()} : ${valeur}`,
      ),
      activite.compte_rendu === '' ? null : `compte rendu : ${activite.compte_rendu}`,
    ]
    lignes.push(`- ${morceaux.filter((morceau) => morceau !== null).join(' — ')}`)
  }
  lignes.push(...titre('Historique des changements'))
  if (historique.length === 0) lignes.push('Aucun.')
  for (const ligne of historique) lignes.push(`- ${resumeChangement(ligne)}`)
  fichesFusionnees.forEach((fiche, rang) => {
    lignes.push(
      '',
      '='.repeat(60),
      `ANCIENNE FICHE EN DOUBLE ${rang + 1} — ${nomComplet(fiche)}`,
      'Fiche fusionnée dans la fiche principale, conservée telle qu’elle était.',
      ...lignesFiche(fiche),
    )
  })
  return `${lignes.join('\n')}\n`
}

/** Nom du fichier : `donnees-camille-fictif-2026-11-16.txt`, sans accent ni espace. */
export function nomFichierExport(contact: Contact, date: string = dateDuJour()): string {
  const nom = nomComplet(contact)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `donnees-${nom === '' ? 'contact' : nom}-${date}.txt`
}

/**
 * Lit tout ce que la base contient sur une personne : sa fiche, les fiches fusionnées dans
 * celle-ci (y compris les fusions successives), les appels sans accord de chacune et les
 * biens dont elle est notée propriétaire (liens retirés compris), ses tâches et son journal.
 * Chaque table liée aux contacts, créée à une étape suivante, viendra s'ajouter ici.
 */
export async function rassemblerDonneesContact(
  client: SupabaseClient,
  id: string,
): Promise<Resultat<DonneesContact>> {
  const fiche = await lireContact(client, id)
  if (!fiche.ok) return fiche

  const fichesFusionnees: Contact[] = []
  let aExplorer = [id]
  while (aExplorer.length > 0) {
    const suivantes: string[] = []
    for (const idFiche of aExplorer) {
      const page = await listerPage(client, 'contacts', {
        archives: 'avec',
        filtres: [{ colonne: 'fusionne_dans_id', genre: 'egal', valeur: idFiche }],
        tri: [{ colonne: 'created_at' }, { colonne: 'id' }],
        debut: 0,
        taille: 100,
      })
      if (!page.ok) return page
      for (const fusionnee of page.donnees.lignes) {
        // Garde-fou : une fiche n'est lue qu'une fois, même si les liens formaient une boucle.
        if (fusionnee.id === id || fichesFusionnees.some((f) => f.id === fusionnee.id)) continue
        fichesFusionnees.push(fusionnee)
        suivantes.push(fusionnee.id)
      }
    }
    aExplorer = suivantes
  }

  const appels: AppelSansAccord[] = []
  const biens: BienDuContact[] = []
  const taches: TacheAffichee[] = []
  const activites: ActiviteAffichee[] = []
  const projetsVendeurs: ProjetVendeurAffiche[] = []
  const projetsAcquereurs: DonneesContact['projetsAcquereurs'] = []
  const annonces: DonneesContact['annonces'] = []
  const historique: LigneHistorique[] = []
  for (const idFiche of [id, ...fichesFusionnees.map((f) => f.id)]) {
    const resultat = await listerAppelsSansAccord(client, idFiche)
    if (!resultat.ok) return resultat
    appels.push(...resultat.donnees)
    const possedes = await listerBiensDuContact(client, idFiche, 'avec')
    if (!possedes.ok) return possedes
    biens.push(...possedes.donnees)
    const liees = await listerTachesLiees(client, { contactId: idFiche }, 'toutes')
    if (!liees.ok) return liees
    taches.push(...liees.donnees)
    const journal = await listerToutJournalContact(client, idFiche)
    if (!journal.ok) return journal
    activites.push(...journal.donnees)
    const projets = await listerProjetsVendeursLies(client, { contactId: idFiche }, 'avec')
    if (!projets.ok) return projets
    projetsVendeurs.push(...projets.donnees)
    const achats = await listerProjetsAcquereursDuContact(client, idFiche, 'avec')
    if (!achats.ok) return achats
    for (const affiche of achats.donnees) {
      // Deux fiches fusionnées peuvent figurer dans le même projet : il n'est écrit qu'une fois.
      if (projetsAcquereurs.some((deja) => deja.affiche.id === affiche.id)) continue
      const proposes = await listerBiensProposes(client, affiche.id)
      if (!proposes.ok) return proposes
      projetsAcquereurs.push({ affiche, proposes: proposes.donnees })
    }
    const pige = await listerPage(client, 'annonces_pige', {
      archives: 'avec',
      filtres: [{ colonne: 'contact_id', genre: 'egal', valeur: idFiche }],
      tri: [{ colonne: 'created_at' }, { colonne: 'id' }],
      debut: 0,
      taille: 500,
    })
    if (!pige.ok) return pige
    annonces.push(...pige.donnees.lignes)
    const changements = await listerHistoriqueContact(client, idFiche)
    if (!changements.ok) return changements
    historique.push(...changements.donnees)
  }
  const mandats: DonneesContact['mandats'] = []
  const lus = await listerMandatsLies(
    client,
    { projetIds: projetsVendeurs.map((affiche) => affiche.id) },
    'avec',
  )
  if (!lus.ok) return lus
  for (const mandat of lus.donnees) {
    const avenants = await listerAvenants(client, mandat.id)
    if (!avenants.ok) return avenants
    const miseEnVente = await listerPage(client, 'mandats_checklist', {
      archives: 'avec',
      filtres: [{ colonne: 'mandat_id', genre: 'egal', valeur: mandat.id }],
      tri: [{ colonne: 'rang' }, { colonne: 'id' }],
      debut: 0,
      taille: 200,
    })
    if (!miseEnVente.ok) return miseEnVente
    const comptesRendus = await listerPage(client, 'mandats_comptes_rendus', {
      archives: 'avec',
      filtres: [{ colonne: 'mandat_id', genre: 'egal', valeur: mandat.id }],
      tri: [{ colonne: 'envoye_le' }, { colonne: 'id' }],
      debut: 0,
      taille: 500,
    })
    if (!comptesRendus.ok) return comptesRendus
    mandats.push({
      mandat,
      avenants: avenants.donnees,
      miseEnVente: miseEnVente.donnees.lignes,
      comptesRendus: comptesRendus.donnees.lignes,
    })
  }
  const lesOffres = await listerOffres(
    client,
    { projetAcquereurIds: projetsAcquereurs.map(({ affiche }) => affiche.id) },
    'avec',
  )
  if (!lesOffres.ok) return lesOffres
  const offres = lesOffres.donnees.map(({ offre, tours, bien }) => ({ offre, tours, bien }))

  // Les ventes, chacune une fois, avec les rôles qu'y tient la personne.
  const parVente = new Map<string, { transaction: Transaction; roles: string[] }>()
  const noter = (transactions: Transaction[], role: (t: Transaction) => string) => {
    for (const transaction of transactions) {
      const deja = parVente.get(transaction.id) ?? { transaction, roles: [] }
      if (!deja.roles.includes(role(transaction))) deja.roles.push(role(transaction))
      parVente.set(transaction.id, deja)
    }
  }
  const commeVendeur = await listerTransactionsLiees(
    client,
    { projetVendeurIds: projetsVendeurs.map((affiche) => affiche.id) },
    'avec',
  )
  if (!commeVendeur.ok) return commeVendeur
  noter(commeVendeur.donnees, () => 'vendeur')
  const commeAcquereur = await listerTransactionsLiees(
    client,
    { projetAcquereurIds: projetsAcquereurs.map(({ affiche }) => affiche.id) },
    'avec',
  )
  if (!commeAcquereur.ok) return commeAcquereur
  noter(commeAcquereur.donnees, () => 'acquéreur')
  for (const idFiche of [id, ...fichesFusionnees.map((f) => f.id)]) {
    const commeNotaire = await listerTransactionsLiees(client, { notaireId: idFiche }, 'avec')
    if (!commeNotaire.ok) return commeNotaire
    noter(commeNotaire.donnees, (t) =>
      t.notaire_vendeur_id === idFiche ? 'notaire du vendeur' : 'notaire de l’acquéreur',
    )
  }
  const biensVentes = await lireBiensParIds(client, [
    ...new Set([...parVente.values()].map(({ transaction }) => transaction.bien_id)),
  ])
  if (!biensVentes.ok) return biensVentes
  const dossiers = await lireSuiviVentes(
    client,
    [...parVente.values()].filter(({ roles }) => estPartie(roles)).map((v) => v.transaction.id),
  )
  if (!dossiers.ok) return dossiers
  const ventes = [...parVente.values()]
    .map(({ transaction, roles }) => ({
      transaction,
      roles,
      bien: biensVentes.donnees.find((bien) => bien.id === transaction.bien_id) ?? null,
      echeances: dossiers.donnees.get(transaction.id)?.echeances ?? [],
      pieces: dossiers.donnees.get(transaction.id)?.pieces ?? [],
    }))
    .sort((a, b) => b.transaction.offre_acceptee_le.localeCompare(a.transaction.offre_acceptee_le))

  const trajets: DonneesContact['trajets'] = []
  if (taches.length > 0) {
    const lies = await listerPage(client, 'trajets', {
      archives: 'avec',
      filtres: [{ colonne: 'tache_id', genre: 'parmi', valeur: taches.map((t) => t.tache.id) }],
      tri: [{ colonne: 'trajet_le' }, { colonne: 'id' }],
      debut: 0,
      taille: 1000,
    })
    if (!lies.ok) return lies
    trajets.push(...lies.donnees.lignes)
  }

  historique.sort((a, b) => a.change_le.localeCompare(b.change_le))
  appels.sort((a, b) => b.created_at.localeCompare(a.created_at))
  // Le plus récent d'abord, toutes fiches confondues.
  activites.sort((a, b) =>
    `${b.activite.date_activite} ${b.activite.heure}`.localeCompare(
      `${a.activite.date_activite} ${a.activite.heure}`,
    ),
  )

  return {
    ok: true,
    donnees: {
      contact: fiche.donnees,
      fichesFusionnees,
      appels,
      biens,
      taches,
      activites,
      projetsVendeurs,
      projetsAcquereurs,
      mandats,
      offres,
      ventes,
      annonces,
      trajets,
      historique,
    },
  }
}
