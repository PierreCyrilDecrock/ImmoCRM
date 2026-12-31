import type { MotifVente, PointNegatif } from './propositions'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, ajouterMois, dateDuJour } from './dates'
import {
  appeler,
  creer,
  creerPlusieurs,
  modifier,
  type Creation,
  type Ligne,
  type Resultat,
} from './donnees'
import {
  CODE_POSTAL_FICTIF,
  positionFictive,
  telephoneFictif,
  VILLE_FICTIVE,
  type JeuFictif,
} from './donnees-fictives'

/**
 * Lot « Activité simulée » : quatre mois d'activité d'un mandataire, pour essayer
 * l'application comme si elle servait tous les jours. 48 contacts (vendeurs, acquéreurs,
 * vendeurs-acquéreurs, prescripteurs, notaires, prospects), 20 biens et leurs propriétaires,
 * 17 projets vendeurs et 13 projets acquéreurs répartis sur toutes les étapes et toutes les
 * sorties (à recontacter, perdu, gagné), les sélections et les visites, quelque 160 échanges
 * au journal sur quatre mois et les tâches qui en découlent : quelques relances en retard,
 * une journée remplie (agenda à heures fixes), la semaine et les mois suivants, et des
 * tâches déjà faites. Deux projets dorment depuis plus de 15 jours (alertes) et six fiches
 * n'ont pas de prochaine action (vue « Sans prochaine action »).
 *
 * Tout est inventé et reconnaissable : noms factices, téléphones de la tranche réservée aux
 * fictions (06 39 98 50 xx), courriels en « .invalid », ville « Villefictive » (00000).
 * Chaque fiche porte les étiquettes « fictif » et « activité simulée ». Le plan est calculé
 * par `planActiviteSimulee` (fonction pure, testée), puis enregistré en une quinzaine de
 * requêtes. Les dates sont comptées depuis le jour de l'ajout.
 */

/** Étiquette propre aux fiches de ce lot. */
export const ETIQUETTE_ACTIVITE_SIMULEE = 'activité simulée'

// ---------------------------------------------------------------------------
// Hasard reproductible : le même plan à chaque ajout (aux dates près).
// ---------------------------------------------------------------------------

/** Suite de nombres entre 0 et 1, toujours la même pour une même graine (mulberry32). */
function hasard(graine: number): () => number {
  let etat = graine >>> 0
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0
    let t = etat
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function piocher<V>(liste: readonly V[], tirage: number): V {
  const valeur = liste[Math.floor(tirage * liste.length) % liste.length]
  if (valeur === undefined) throw new Error('Liste vide.')
  return valeur
}

// ---------------------------------------------------------------------------
// Personnes
// ---------------------------------------------------------------------------

const PRENOMS = [
  'Camille',
  'Dominique',
  'Claude',
  'Sacha',
  'Alix',
  'Maxence',
  'Lou',
  'Morgan',
  'Charlie',
  'Andréa',
  'Eden',
  'Noa',
]
const NOMS = [
  'Fictif',
  'Exemple',
  'Factice',
  'Inventé',
  'Spécimen',
  'Postiche',
  'Imaginaire',
  'Modèle',
  'Prototype',
  'Simulé',
  'Maquette',
  'Brouillon',
]
const VOIES = [
  "rue de l'Exemple",
  'avenue du Test',
  'impasse Fictive',
  'place de la Démonstration',
  'chemin des Essais',
  'allée du Modèle',
  'boulevard de la Simulation',
  'rue du Prototype',
  'quai de la Maquette',
  "square de l'Essai",
]
const SECTEURS = ['Villefictive', 'Quartier du Test', "Hameau de l'Exemple", 'Centre fictif']

function simplifier(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Prénom et nom du rang donné : 144 combinaisons, toutes différentes. */
function identite(rang: number): { prenom: string; nom: string } {
  return {
    prenom: PRENOMS[rang % PRENOMS.length] ?? 'Camille',
    nom: NOMS[(rang + Math.floor(rang / PRENOMS.length)) % NOMS.length] ?? 'Fictif',
  }
}

/** Téléphone au format d'enregistrement : tranche 06 39 98, réservée aux fictions. */
function telephoneSimule(rang: number): string {
  return `+33${telephoneFictif(5000 + rang)
    .replace(/\s/g, '')
    .slice(1)}`
}

/** Adresse d'un bien : toutes différentes. */
export function adresseBienSimule(rang: number): string {
  return `${((rang * 7) % 90) + 3} ${VOIES[rang % VOIES.length] ?? ''}`
}

// ---------------------------------------------------------------------------
// Les 48 contacts
// ---------------------------------------------------------------------------

type Role = 'vendeur' | 'acquereur' | 'notaire' | 'prescripteur'
type Temperature = 'chaud' | 'tiede' | 'froid' | 'veille'
type Source = NonNullable<Creation<'contacts'>['source']>

/**
 * Profil d'un contact. `dernier` : il y a combien de jours a eu lieu le dernier échange
 * (`null` : aucun) ; `echanges` : nombre d'échanges ordinaires au journal ; `prochaine` :
 * échéance de la prochaine action, en jours depuis aujourd'hui (`null` : aucune) ;
 * `accord` : situation de consentement.
 */
type Profil = {
  roles: Role[]
  temperature: Temperature | null
  source: Source
  dernier: number | null
  echanges: number
  prochaine: number | null
  accord?: 'inconnu' | 'non' | 'client' | 'opposition'
  societe?: string
}

const p = (
  roles: Role[],
  temperature: Temperature | null,
  source: Source,
  dernier: number | null,
  echanges: number,
  prochaine: number | null,
  plus: Partial<Profil> = {},
): Profil => ({ roles, temperature, source, dernier, echanges, prochaine, ...plus })

/**
 * Rangs 0 à 13 : vendeurs, propriétaires des biens 0 à 13 (un projet chacun). 14 à 29 :
 * acquéreurs. 30 à 32 : vendeurs-acquéreurs, propriétaires des biens 14 à 16. 33 à 36 :
 * prescripteurs. 37 à 39 : études de notaires. 40 à 47 : prospects sans rôle (40 à 42
 * possèdent les biens repérés 17 à 19).
 */
const PROFILS: readonly Profil[] = [
  // Vendeurs : premier contact (0-2), découverte (3-5, le 5 dort), estimation (6-8),
  // suivi (9-10), mandat signé (11-13).
  p(['vendeur'], 'tiede', 'pige', 1, 1, 2),
  p(['vendeur'], 'tiede', 'porte_a_porte', 4, 1, 3),
  p(['vendeur'], 'froid', 'boitage', 9, 2, 10, { accord: 'inconnu' }),
  p(['vendeur'], 'chaud', 'recommandation', 3, 3, 0),
  p(['vendeur'], 'tiede', 'demande_entrante', 6, 3, -2),
  p(['vendeur'], 'tiede', 'pige', 24, 3, 5),
  p(['vendeur'], 'chaud', 'sphere_personnelle', 2, 4, 0),
  p(['vendeur'], 'chaud', 'recommandation', 5, 4, 1),
  p(['vendeur'], 'tiede', 'reseaux_sociaux_site', 11, 4, -1),
  p(['vendeur'], 'chaud', 'porte_a_porte', 7, 5, 0),
  p(['vendeur'], 'tiede', 'pige', 13, 5, -5),
  p(['vendeur'], 'chaud', 'recommandation', 2, 7, 4),
  p(['vendeur'], 'chaud', 'sphere_personnelle', 1, 7, 0),
  p(['vendeur'], 'chaud', 'boitage', 3, 6, 2),
  // Acquéreurs : demandes (14-15), qualification (16-17), sélection (18-20, le 20 dort),
  // visites (21-22), offre acceptée (23), perdu (24), à recontacter (25), sans projet (26-29).
  p(['acquereur'], 'chaud', 'demande_entrante', null, 0, 0),
  p(['acquereur'], 'tiede', 'demande_entrante', 1, 1, 0),
  p(['acquereur'], 'chaud', 'demande_entrante', 4, 2, 0),
  p(['acquereur'], 'tiede', 'reseaux_sociaux_site', 6, 2, -3),
  p(['acquereur'], 'chaud', 'recommandation', 2, 4, 0),
  p(['acquereur'], 'tiede', 'demande_entrante', 5, 3, -1),
  p(['acquereur'], 'tiede', 'demande_entrante', 19, 3, 8),
  p(['acquereur'], 'chaud', 'demande_entrante', 1, 4, 1),
  p(['acquereur'], 'chaud', 'recommandation', 3, 4, 0),
  p(['acquereur'], 'chaud', 'sphere_personnelle', 1, 5, 6),
  p(['acquereur'], 'froid', 'demande_entrante', 35, 3, 90),
  p(['acquereur'], 'froid', 'demande_entrante', 28, 2, 30),
  p(['acquereur'], 'veille', 'demande_entrante', 95, 1, 45),
  p(['acquereur'], null, 'recommandation', null, 0, null),
  p(['acquereur'], 'froid', 'reseaux_sociaux_site', 60, 2, null),
  p(['acquereur'], 'veille', 'demande_entrante', 110, 1, null, { accord: 'non' }),
  // Vendeurs-acquéreurs : à recontacter (30), perdu face à un confrère (31), vendu (32).
  p(['vendeur', 'acquereur'], 'tiede', 'sphere_personnelle', 8, 4, 3),
  p(['vendeur', 'acquereur'], 'froid', 'pige', 40, 3, 68),
  p(['vendeur', 'acquereur'], 'veille', 'recommandation', 70, 6, 120, { accord: 'client' }),
  // Prescripteurs.
  p(['prescripteur'], 'tiede', 'sphere_personnelle', 10, 2, -4),
  p(['prescripteur'], 'tiede', 'reseaux_sociaux_site', 20, 2, 14),
  p(['prescripteur'], 'froid', 'sphere_personnelle', 33, 2, 20),
  p(['prescripteur'], 'veille', 'recommandation', 50, 2, 30),
  // Études de notaires.
  p(['notaire'], null, 'sphere_personnelle', 6, 2, 2, { societe: 'Étude Exemple et associés' }),
  p(['notaire'], null, 'sphere_personnelle', 15, 2, 21, { societe: 'Office notarial Fictif' }),
  p(['notaire'], null, 'recommandation', 40, 2, 40, { societe: 'Étude Spécimen' }),
  // Prospects : propriétaires repérés (40-42) et rencontres de porte-à-porte (43-47).
  p([], 'froid', 'pige', 15, 2, -6),
  p([], 'froid', 'pige', 30, 1, 25),
  p([], 'veille', 'pige', 90, 1, 50),
  p([], 'tiede', 'porte_a_porte', 12, 1, 12, { accord: 'inconnu' }),
  p([], 'froid', 'porte_a_porte', 26, 1, 35),
  p([], 'veille', 'porte_a_porte', 45, 1, null),
  p([], 'froid', 'boitage', 52, 2, null, { accord: 'opposition' }),
  p([], 'veille', 'porte_a_porte', 80, 1, null),
]

/** Nombre de contacts du lot. */
export const NOMBRE_CONTACTS_SIMULES = PROFILS.length

/** Le bien possédé par un contact (vendeurs, vendeurs-acquéreurs, prospects 40 à 42). */
function bienDuContact(contact: number): number | null {
  if (contact <= 13) return contact
  if (contact >= 30 && contact <= 32) return contact - 16
  if (contact >= 40 && contact <= 42) return contact - 23
  return null
}

function contactSimule(rang: number, profil: Profil, aujourdhui: string): Creation<'contacts'> {
  const { prenom, nom } = identite(rang)
  const bien = bienDuContact(rang)
  const collecte = ajouterJours(aujourdhui, -Math.max((profil.dernier ?? 0) + 20, 30 + rang * 3))
  const consentement: Partial<Creation<'contacts'>> =
    profil.accord === 'inconnu'
      ? {}
      : profil.accord === 'non'
        ? { accord_appel: 'non', accord_appel_date: collecte }
        : profil.accord === 'client'
          ? { client_existant: true }
          : profil.accord === 'opposition'
            ? { opposition_demarchage: true, opposition_demarchage_date: collecte }
            : {
                accord_appel: 'oui',
                accord_appel_date: collecte,
                accord_appel_preuve: 'Accord fictif, donné de vive voix lors du premier échange',
              }
  return {
    type: profil.societe === undefined ? 'personne' : 'societe',
    civilite: rang % 2 === 0 ? 'mme' : 'm',
    prenom,
    nom,
    raison_sociale: profil.societe ?? '',
    telephones: [telephoneSimule(rang)],
    courriels: [`${simplifier(prenom)}.${simplifier(nom)}.s${rang}@exemple.invalid`],
    adresse:
      bien === null
        ? `${((rang * 11) % 95) + 1} ${VOIES[(rang + 3) % VOIES.length] ?? ''}`
        : adresseBienSimule(bien),
    code_postal: CODE_POSTAL_FICTIF,
    ville: VILLE_FICTIVE,
    notes: 'Fiche fictive du lot « Activité simulée ».',
    roles: profil.roles,
    etiquettes: [
      'fictif',
      ETIQUETTE_ACTIVITE_SIMULEE,
      ...(rang === 18 || rang === 19 ? ['primo-accédant'] : []),
      ...(rang === 23 || rang === 26 ? ['investisseur'] : []),
    ],
    source: profil.source,
    source_detail: '',
    temperature: profil.temperature,
    collecte_origine: 'Coordonnées fictives, inventées pour les essais',
    collecte_date: collecte,
    ...consentement,
  }
}

// ---------------------------------------------------------------------------
// Les 20 biens
// ---------------------------------------------------------------------------

type ModeleBien = Omit<Creation<'biens'>, 'adresse' | 'code_postal' | 'ville'>

const appart = (
  statut: string,
  prix: number | null,
  surface: number,
  pieces: number,
  plus: Partial<ModeleBien> = {},
): ModeleBien => ({
  type: 'appartement',
  categorie: 'ancien',
  statut,
  prix,
  surface,
  pieces,
  chambres: Math.max(pieces - 1, 0),
  etage: 1 + (pieces % 4),
  copropriete: true,
  ...plus,
})

const maison = (
  statut: string,
  prix: number | null,
  surface: number,
  pieces: number,
  plus: Partial<ModeleBien> = {},
): ModeleBien => ({
  type: 'maison',
  categorie: 'ancien',
  statut,
  prix,
  surface,
  pieces,
  chambres: Math.max(pieces - 2, 1),
  ...plus,
})

const MODELES_BIENS: readonly ModeleBien[] = [
  maison('repere', null, 105, 5),
  appart('repere', null, 48, 2),
  maison('repere', null, 132, 6, { etat: 'a_renover' }),
  appart('repere', null, 67, 3),
  maison('repere', null, 98, 4, { annee_construction: 1985 }),
  appart('repere', null, 81, 4, { etat: 'a_rafraichir' }),
  maison('en_estimation', null, 118, 5, { annee_construction: 1972, etat: 'bon' }),
  appart('en_estimation', null, 59, 3, { etat: 'bon' }),
  {
    type: 'terrain',
    categorie: null,
    statut: 'en_estimation',
    prix: null,
    surface_terrain: 720,
    constructible: true,
    viabilise: true,
  },
  maison('en_estimation', null, 140, 6, { annee_construction: 2004, etat: 'tres_bon' }),
  appart('en_estimation', null, 92, 4, { etat: 'bon' }),
  // Mandats : le 11 a baissé de prix, le 12 passera sous offre (offre acceptée, étape 2.3).
  maison('en_mandat', 329000, 112, 5, {
    annee_construction: 1968,
    etat: 'bon',
    dpe_classe: 'E',
    dpe_valeur: 290,
    ges_classe: 'E',
    ges_valeur: 58,
    taxe_fonciere: 1450,
  }),
  appart('en_mandat', 214000, 63, 3, {
    annee_construction: 1990,
    etat: 'tres_bon',
    dpe_classe: 'C',
    dpe_valeur: 140,
    ges_classe: 'C',
    ges_valeur: 22,
    charges_annuelles: 1500,
  }),
  appart('en_mandat', 249000, 74, 3, {
    annee_construction: 1979,
    etat: 'bon',
    dpe_classe: 'D',
    dpe_valeur: 205,
    ges_classe: 'D',
    ges_valeur: 40,
    charges_annuelles: 2100,
  }),
  maison('en_veille', null, 101, 4),
  appart('en_veille', null, 55, 2),
  maison('vendu', 365000, 126, 6, { annee_construction: 1995, etat: 'tres_bon' }),
  // Repérés à la pige : un commerce, un viager, un appartement neuf.
  {
    type: 'commerce',
    categorie: null,
    statut: 'repere',
    prix: 175000,
    surface: 95,
    etage: 0,
    commerce_nature: 'fonds',
    commerce_activite: 'Librairie de démonstration',
    commerce_loyer: 13200,
  },
  maison('repere', 98000, 88, 4, {
    categorie: 'viager',
    viager_bouquet: 45000,
    viager_rente: 620,
    viager_occupation: 'occupe',
    viager_ages: [81],
  }),
  appart('repere', 289000, 66, 3, {
    categorie: 'neuf',
    copropriete: null,
    programme: 'Résidence fictive Le Prototype',
    lot: 'A12',
    date_livraison: '2027-12-31',
  }),
]

/** Nombre de biens du lot. */
export const NOMBRE_BIENS_SIMULES = MODELES_BIENS.length

// ---------------------------------------------------------------------------
// Le plan complet
// ---------------------------------------------------------------------------

/** Liens d'une activité ou d'une tâche, par rang dans le plan. */
type Liens = {
  contact: number | null
  bien: number | null
  /** Projet vendeur, par le rang de son bien. */
  projetVendeur: number | null
  /** Projet acquéreur, par le rang de son contact. */
  projetAcquereur: number | null
}

const AUCUN_LIEN: Liens = { contact: null, bien: null, projetVendeur: null, projetAcquereur: null }

type SansLiens<T extends 'activites' | 'taches'> = Omit<
  Creation<T>,
  'contact_id' | 'bien_id' | 'projet_vendeur_id' | 'projet_acquereur_id'
>

export type PlanActiviteSimulee = {
  contacts: Creation<'contacts'>[]
  biens: Creation<'biens'>[]
  proprietaires: { bien: number; contact: number }[]
  /**
   * Les mandats des projets gagnés (étape 2.1), par rang de bien. `numero` est complété à
   * l'enregistrement pour rester unique si le lot est ajouté deux fois. `baisses` : avenants
   * de baisse de prix (le mandat, puis le prix du bien et son historique, suivent).
   */
  mandats: {
    bien: number
    valeurs: Omit<Creation<'mandats'>, 'bien_id' | 'projet_vendeur_id'>
    baisses: { le: string; prix: number }[]
  }[]
  projetsVendeurs: {
    contact: number
    bien: number
    valeurs: Omit<Creation<'projets_vendeurs'>, 'contact_id' | 'bien_id'>
  }[]
  projetsAcquereurs: {
    contact: number
    co: number | null
    bienOrigine: number | null
    /** Enregistré d'abord à l'étape « Sélection » au plus, puis avancé (voir `suite`). */
    valeurs: Omit<
      Creation<'projets_acquereurs'>,
      'contact_id' | 'co_acquereur_id' | 'bien_origine_id' | 'offre_bien_id'
    >
    proposes: { bien: number; le: string; reaction: string | null; raison?: PointNegatif[] }[]
    /**
     * Passage aux visites, et offre acceptée sur un bien (étape 2.3) : une offre refusée, puis
     * une offre suivie d'une contre-proposition du vendeur, acceptée le `le` ; la transaction
     * s'ouvre avec ses notaires (rangs de contacts) et son compromis signé.
     */
    suite: null | {
      offre: null | {
        bien: number
        le: string
        refusee: { montant: number; le: string; reponse: string }
        montant: number
        offreLe: string
        contre: { montant: number; le: string }
        notaires: { vendeur: number; acquereur: number }
        part: number
        compromisLe: string
        actePrevuLe: string
      }
    }
  }[]
  activites: (Liens & { valeurs: SansLiens<'activites'> })[]
  taches: (Liens & { valeurs: SansLiens<'taches'> })[]
}

const lien = (plus: Partial<Liens>): Liens => ({ ...AUCUN_LIEN, ...plus })

/** Liens d'un contact vers son projet (vendeur d'abord, sinon acquéreur). */
function liensDuContact(
  contact: number,
  plan: Pick<PlanActiviteSimulee, 'projetsVendeurs' | 'projetsAcquereurs'>,
): Liens {
  const vendeur = plan.projetsVendeurs.find((projet) => projet.contact === contact)
  if (vendeur !== undefined) {
    return lien({ contact, bien: vendeur.bien, projetVendeur: vendeur.bien })
  }
  const acquereur = plan.projetsAcquereurs.find((projet) => projet.contact === contact)
  if (acquereur !== undefined) return lien({ contact, projetAcquereur: contact })
  return lien({ contact })
}

const COMPTES_RENDUS: Record<
  'vendeur' | 'acquereur' | 'prescripteur' | 'notaire' | 'prospect',
  readonly string[]
> = {
  vendeur: [
    'Point sur le projet de vente : toujours d’actualité.',
    'Souhaite attendre la fin de l’année scolaire pour déménager.',
    'Questions sur la plus-value et les frais de mainlevée.',
    'A reçu une proposition d’une autre agence, reste ouvert à notre approche.',
    'Travaux de peinture terminés, prêt pour les photos.',
    'Demande des nouvelles du marché dans le quartier.',
    'Envoi de l’étude des ventes récentes de la rue.',
  ],
  acquereur: [
    'Recherche affinée : priorité au calme et à la lumière.',
    'Rendez-vous à la banque prévu, attend l’accord de principe.',
    'Ne veut plus de rez-de-chaussée.',
    'Intéressé par le quartier du Test, proche des écoles.',
    'Envoi de trois nouveaux biens correspondant aux critères.',
    'Budget relevé de 10 000 € après simulation bancaire.',
    'Hésite encore entre neuf et ancien.',
  ],
  prescripteur: [
    'Café avec le gardien de la résidence : deux ventes possibles.',
    'Remerciements pour la dernière recommandation.',
    'Échange sur les projets du quartier.',
  ],
  notaire: [
    'Point sur le calendrier de signature.',
    'Pièces du dossier transmises.',
    'Question sur l’état hypothécaire du bien.',
  ],
  prospect: [
    'Rencontré au porte-à-porte, pas de projet immédiat.',
    'Propriétaire repéré à la pige, réticent aux agences.',
    'Laisse ses coordonnées pour une estimation plus tard.',
  ],
}

const HEURES = [
  '08:45',
  '09:30',
  '10:15',
  '11:00',
  '12:10',
  '14:00',
  '15:20',
  '16:45',
  '17:30',
  '18:15',
  '19:00',
]

function famille(profil: Profil): keyof typeof COMPTES_RENDUS {
  if (profil.roles.includes('vendeur')) return 'vendeur'
  if (profil.roles.includes('acquereur')) return 'acquereur'
  if (profil.roles.includes('prescripteur')) return 'prescripteur'
  if (profil.roles.includes('notaire')) return 'notaire'
  return 'prospect'
}

/** Titre de la prochaine action d'un contact, selon où en est son projet. */
function titreProchaineAction(contact: number): {
  titre: string
  categorie: string
  heure?: string
  duree?: number
  priorite?: number
} {
  const titres: Record<
    number,
    { titre: string; categorie: string; heure?: string; duree?: number; priorite?: number }
  > = {
    0: { titre: 'Rappeler pour fixer le rendez-vous de découverte', categorie: 'relance' },
    1: { titre: 'Rappeler après le porte-à-porte', categorie: 'relance' },
    2: { titre: 'Recontacter le propriétaire', categorie: 'relance' },
    3: { titre: 'Rendez-vous de découverte', categorie: 'rendez_vous', heure: '11:30', duree: 60 },
    4: { titre: 'Relancer pour le rendez-vous de découverte', categorie: 'relance' },
    5: { titre: 'Prendre des nouvelles du projet', categorie: 'relance' },
    6: { titre: 'Estimation de la maison', categorie: 'estimation', heure: '10:00', duree: 90 },
    7: { titre: 'Estimation de l’appartement', categorie: 'estimation', heure: '15:00', duree: 60 },
    8: { titre: 'Envoyer l’avis de valeur du terrain', categorie: 'administratif' },
    9: { titre: 'Relancer après l’avis de valeur', categorie: 'relance', priorite: 1 },
    10: { titre: 'Relancer après l’avis de valeur', categorie: 'relance' },
    11: { titre: 'Compte rendu des visites au vendeur', categorie: 'relance' },
    12: {
      titre: 'Signature de la promesse chez le notaire',
      categorie: 'rendez_vous',
      heure: '14:30',
      duree: 90,
      priorite: 1,
    },
    13: { titre: 'Point sur les premières visites', categorie: 'relance' },
    14: { titre: 'Rappeler la demande du portail', categorie: 'relance', priorite: 1 },
    15: { titre: 'Qualifier la demande reçue par le site', categorie: 'relance' },
    16: { titre: 'Envoyer une première sélection', categorie: 'relance' },
    17: { titre: 'Faire le point sur le financement', categorie: 'relance' },
    18: { titre: 'Visite de la maison', categorie: 'visite', heure: '18:00', duree: 45 },
    19: { titre: 'Avoir son avis sur le bien proposé', categorie: 'relance' },
    20: { titre: 'Envoyer de nouveaux biens', categorie: 'relance' },
    21: { titre: 'Contre-visite de l’appartement', categorie: 'visite', heure: '18:30', duree: 45 },
    22: { titre: 'Rappeler après la visite', categorie: 'relance' },
    23: { titre: 'Point financement avant la promesse', categorie: 'relance' },
    24: { titre: 'Reprendre contact : nouveau dossier de prêt ?', categorie: 'relance' },
    25: { titre: 'Recontacter comme convenu', categorie: 'relance' },
    26: { titre: 'Prendre des nouvelles de la recherche', categorie: 'relance' },
    30: { titre: 'Rappeler pour son projet de vente', categorie: 'relance' },
    31: { titre: 'Relancer avant la fin du mandat concurrent', categorie: 'relance', priorite: 1 },
    32: { titre: 'Un an après la vente : prendre des nouvelles', categorie: 'relance' },
    37: { titre: 'Envoyer les pièces du dossier au notaire', categorie: 'administratif' },
  }
  return titres[contact] ?? { titre: 'Prendre des nouvelles', categorie: 'relance' }
}

/**
 * Calcule tout le lot, daté par rapport à `maintenant`. Fonction pure : le même jour donne
 * toujours le même plan.
 */
export function planActiviteSimulee(maintenant: Date = new Date()): PlanActiviteSimulee {
  const aujourdhui = dateDuJour(maintenant)
  const jour = (ecart: number) => ajouterJours(aujourdhui, ecart)
  const tirer = hasard(2026)

  const contacts = PROFILS.map((profil, rang) => contactSimule(rang, profil, aujourdhui))
  const biens = MODELES_BIENS.map((modele, rang) => ({
    adresse: adresseBienSimule(rang),
    code_postal: CODE_POSTAL_FICTIF,
    ville: VILLE_FICTIVE,
    description: 'Bien fictif du lot « Activité simulée ».',
    ...positionFictive(100 + rang),
    ...modele,
  }))
  const proprietaires = PROFILS.flatMap((_profil, contact) => {
    const bien = bienDuContact(contact)
    return bien === null ? [] : [{ bien, contact }]
  })

  // --- Projets vendeurs : un par bien 0 à 16.
  const decouvert = (motif: MotifVente, echeance: number, prix: number, precision = '') => ({
    motif_vente_choix: motif,
    motif_vente: precision,
    echeance_souhaitee: jour(echeance),
    prix_espere: prix,
  })
  const avis = (basse: number, haute: number, remis: number) => ({
    estimation_basse: basse,
    estimation_haute: haute,
    estimation_le: jour(remis - 4),
    avis_remis_le: jour(remis),
  })
  const projetsVendeurs: PlanActiviteSimulee['projetsVendeurs'] = [
    {
      contact: 0,
      bien: 0,
      valeurs: {
        etape: 'premier_contact',
        etape_le: jour(-1),
        notes: 'Annonce de particulier repérée à la pige.',
      },
    },
    { contact: 1, bien: 1, valeurs: { etape: 'premier_contact', etape_le: jour(-4) } },
    {
      contact: 2,
      bien: 2,
      valeurs: {
        etape: 'premier_contact',
        etape_le: jour(-9),
        notes: 'Maison à rénover, succession en cours.',
      },
    },
    {
      contact: 3,
      bien: 3,
      valeurs: { etape: 'decouverte', etape_le: jour(-3), prix_espere: 230000 },
    },
    {
      contact: 4,
      bien: 4,
      valeurs: {
        etape: 'decouverte',
        etape_le: jour(-12),
        motif_vente_choix: 'retraite',
        motif_vente: 'Départ dans le Sud',
      },
    },
    {
      contact: 5,
      bien: 5,
      valeurs: { etape: 'decouverte', etape_le: jour(-26), prix_espere: 260000 },
    },
    {
      contact: 6,
      bien: 6,
      valeurs: {
        etape: 'estimation',
        etape_le: jour(-5),
        ...decouvert('separation', 120, 340000),
        estimation_le: jour(0),
      },
    },
    {
      contact: 7,
      bien: 7,
      valeurs: {
        etape: 'estimation',
        etape_le: jour(-10),
        ...decouvert('mutation', 90, 205000),
        estimation_le: jour(1),
      },
    },
    {
      contact: 8,
      bien: 8,
      valeurs: {
        etape: 'estimation',
        etape_le: jour(-18),
        ...decouvert('achat_autre_bien', 180, 120000, 'Financer une maison neuve'),
        estimation_le: jour(-12),
        agences_consultees: 'Agence fictive du Centre',
      },
    },
    {
      contact: 9,
      bien: 9,
      valeurs: {
        etape: 'suivi',
        etape_le: jour(-7),
        ...decouvert('agrandissement', 150, 455000),
        ...avis(415000, 435000, -7),
      },
    },
    {
      contact: 10,
      bien: 10,
      valeurs: {
        etape: 'suivi',
        etape_le: jour(-21),
        ...decouvert('achat_autre_bien', 200, 310000, 'Une maison avec jardin'),
        ...avis(275000, 290000, -21),
        agences_consultees: 'Deux agences fictives du quartier',
        notes: 'Objection : trouve l’estimation basse.',
      },
    },
    {
      contact: 11,
      bien: 11,
      valeurs: {
        etape: 'mandat_signe',
        etat: 'gagne',
        etape_le: jour(-45),
        ...decouvert('succession', 60, 345000),
        ...avis(315000, 335000, -48),
        mandat_type: 'exclusif',
        mandat_le: jour(-45),
      },
    },
    {
      contact: 12,
      bien: 12,
      valeurs: {
        etape: 'mandat_signe',
        etat: 'gagne',
        etape_le: jour(-30),
        ...decouvert('achat_autre_bien', 45, 220000, 'Achat en couple'),
        ...avis(205000, 215000, -33),
        mandat_type: 'exclusif',
        mandat_le: jour(-30),
      },
    },
    {
      contact: 13,
      bien: 13,
      valeurs: {
        etape: 'mandat_signe',
        etat: 'gagne',
        etape_le: jour(-12),
        ...decouvert('investissement', 120, 255000),
        ...avis(235000, 250000, -15),
        mandat_type: 'simple',
        mandat_le: jour(-12),
      },
    },
    {
      contact: 30,
      bien: 14,
      valeurs: {
        etape: 'decouverte',
        etat: 'a_recontacter',
        etape_le: jour(-40),
        recontacter_le: jour(20),
        notes: 'Vendra après avoir trouvé son prochain logement.',
      },
    },
    {
      contact: 31,
      bien: 15,
      valeurs: {
        etape: 'estimation',
        etat: 'perdu',
        etape_le: jour(-55),
        ...decouvert('autre', 100, 190000, 'Rapprochement familial'),
        motif_perte: 'mandat_ailleurs',
        motif_perte_detail: 'Mandat simple signé avec une agence fictive voisine.',
        mandat_ailleurs: true,
        mandat_ailleurs_fin: jour(75),
      },
    },
    {
      contact: 32,
      bien: 16,
      valeurs: {
        etape: 'mandat_signe',
        etat: 'gagne',
        etape_le: jour(-115),
        ...decouvert('autre', -60, 370000, 'Départ à l’étranger'),
        ...avis(355000, 375000, -118),
        mandat_type: 'exclusif',
        mandat_le: jour(-115),
      },
    },
  ]

  // --- Projets acquéreurs.
  const recherche = (
    types: string[],
    budgetMin: number | null,
    budgetMax: number,
    financement: 'pret' | 'comptant',
    plus: Partial<Creation<'projets_acquereurs'>> = {},
  ) => ({
    types_biens: types,
    categories_biens: ['ancien'],
    secteurs: [SECTEURS[0] ?? 'Villefictive', SECTEURS[1] ?? 'Quartier du Test'],
    budget_min: budgetMin,
    budget_max: budgetMax,
    financement,
    urgence: 'trois_six_mois',
    ...plus,
  })
  const projetsAcquereurs: PlanActiviteSimulee['projetsAcquereurs'] = [
    {
      contact: 14,
      co: null,
      bienOrigine: 11,
      valeurs: {
        etape: 'demande',
        etape_le: jour(0),
        origine: 'portail',
        portail: 'Leboncoin',
        recue_le: new Date(maintenant.getTime() - 2 * 3600 * 1000).toISOString(),
        notes: 'Message reçu : « Bonjour, la maison est-elle toujours disponible ? »',
      },
      proposes: [],
      suite: null,
    },
    {
      contact: 15,
      co: null,
      bienOrigine: 13,
      valeurs: {
        etape: 'demande',
        etape_le: jour(-1),
        origine: 'site',
        recue_le: new Date(maintenant.getTime() - 26 * 3600 * 1000).toISOString(),
      },
      proposes: [],
      suite: null,
    },
    {
      contact: 16,
      co: null,
      bienOrigine: null,
      valeurs: {
        etape: 'qualification',
        etape_le: jour(-4),
        origine: 'appel',
        budget_min: 200000,
        budget_max: 260000,
      },
      proposes: [],
      suite: null,
    },
    {
      contact: 17,
      co: null,
      bienOrigine: 13,
      valeurs: {
        etape: 'qualification',
        etape_le: jour(-9),
        origine: 'portail',
        portail: 'SeLoger',
        budget_max: 180000,
      },
      proposes: [],
      suite: null,
    },
    {
      contact: 18,
      co: 27,
      bienOrigine: null,
      valeurs: {
        etape: 'selection',
        etape_le: jour(-6),
        origine: 'recommandation',
        ...recherche(['appartement', 'maison'], 220000, 340000, 'pret', {
          accord_principe: true,
          apport: 35000,
          pieces_min: 4,
          criteres_indispensables: 'Un extérieur',
        }),
      },
      proposes: [
        { bien: 11, le: jour(-5), reaction: 'interesse' },
        { bien: 13, le: jour(-5), reaction: 'refuse', raison: ['pas_exterieur'] },
      ],
      suite: null,
    },
    {
      contact: 19,
      co: null,
      bienOrigine: null,
      valeurs: {
        etape: 'selection',
        etape_le: jour(-11),
        origine: 'site',
        ...recherche(['maison'], 300000, 380000, 'comptant', { urgence: 'moins_3_mois' }),
      },
      proposes: [{ bien: 11, le: jour(-2), reaction: null }],
      suite: null,
    },
    {
      contact: 20,
      co: null,
      bienOrigine: null,
      valeurs: {
        etape: 'selection',
        etape_le: jour(-20),
        origine: 'portail',
        portail: 'Bien’ici',
        ...recherche(['appartement'], null, 260000, 'pret', {
          categories_biens: ['neuf', 'ancien'],
          urgence: 'plus_6_mois',
        }),
      },
      proposes: [{ bien: 13, le: jour(-19), reaction: 'refuse', raison: ['etage_ascenseur'] }],
      suite: null,
    },
    {
      contact: 21,
      co: null,
      bienOrigine: 13,
      valeurs: {
        etape: 'selection',
        etape_le: jour(-14),
        origine: 'portail',
        portail: 'Leboncoin',
        ...recherche(['appartement'], 200000, 260000, 'pret', {
          accord_principe: true,
          apport: 20000,
        }),
      },
      proposes: [{ bien: 13, le: jour(-12), reaction: 'a_visiter' }],
      suite: { offre: null },
    },
    {
      contact: 22,
      co: null,
      bienOrigine: null,
      valeurs: {
        etape: 'selection',
        etape_le: jour(-16),
        origine: 'recommandation',
        ...recherche(['maison'], 280000, 340000, 'pret', { bien_a_vendre: true }),
      },
      proposes: [{ bien: 11, le: jour(-10), reaction: 'interesse' }],
      suite: { offre: null },
    },
    {
      contact: 23,
      co: null,
      bienOrigine: 12,
      valeurs: {
        etape: 'selection',
        etape_le: jour(-28),
        origine: 'appel',
        ...recherche(['appartement'], 180000, 230000, 'comptant', { urgence: 'moins_3_mois' }),
      },
      proposes: [{ bien: 12, le: jour(-25), reaction: 'interesse' }],
      suite: {
        offre: {
          bien: 12,
          le: jour(-6),
          refusee: { montant: 195000, le: jour(-12), reponse: jour(-11) },
          montant: 205000,
          offreLe: jour(-9),
          contre: { montant: 210000, le: jour(-8) },
          notaires: { vendeur: 37, acquereur: 39 },
          part: 6300,
          compromisLe: jour(-3),
          actePrevuLe: jour(75),
        },
      },
    },
    {
      contact: 24,
      co: null,
      bienOrigine: null,
      valeurs: {
        etape: 'qualification',
        etape_le: jour(-50),
        origine: 'portail',
        portail: 'SeLoger',
        budget_max: 240000,
        etat: 'perdu',
        motif_perte: 'financement',
        motif_perte_detail: 'Refus de prêt, dossier à reprendre plus tard.',
      },
      proposes: [],
      suite: null,
    },
    {
      contact: 25,
      co: null,
      bienOrigine: null,
      valeurs: {
        etape: 'qualification',
        etape_le: jour(-35),
        origine: 'courriel',
        budget_max: 200000,
        etat: 'a_recontacter',
        recontacter_le: jour(30),
      },
      proposes: [],
      suite: null,
    },
    {
      contact: 30,
      co: null,
      bienOrigine: null,
      valeurs: {
        etape: 'selection',
        etape_le: jour(-8),
        origine: 'appel',
        ...recherche(['maison'], 350000, 450000, 'pret', { bien_a_vendre: true, surface_min: 120 }),
      },
      proposes: [{ bien: 11, le: jour(-8), reaction: 'interesse' }],
      suite: null,
    },
  ]

  const plan = { projetsVendeurs, projetsAcquereurs }
  const activites: PlanActiviteSimulee['activites'] = []

  // --- Échanges ordinaires : le plus récent il y a `dernier` jours, les autres avant.
  PROFILS.forEach((profil, contact) => {
    if (profil.dernier === null) return
    let ecart = profil.dernier
    for (let rang = 0; rang < profil.echanges; rang += 1) {
      const tirage = tirer()
      const type = profil.roles.includes('notaire')
        ? piocher(['appel', 'courriel'], tirage)
        : piocher(['appel', 'appel', 'appel', 'sms', 'courriel', 'rendez_vous'], tirage)
      const resultat =
        type === 'appel'
          ? piocher(
              ['joint', 'joint', 'joint', 'messagerie', 'pas_de_reponse', 'rappeler'],
              tirer(),
            )
          : null
      const texte = piocher(COMPTES_RENDUS[famille(profil)], tirer())
      activites.push({
        ...liensDuContact(contact, plan),
        valeurs: {
          type,
          resultat,
          date_activite: jour(-ecart),
          heure: piocher(HEURES, tirer()),
          duree:
            type === 'rendez_vous'
              ? 60
              : type === 'appel' && resultat === 'joint'
                ? 5 + Math.floor(tirer() * 20)
                : null,
          compte_rendu:
            resultat === 'messagerie'
              ? 'Message laissé.'
              : resultat === 'pas_de_reponse'
                ? ''
                : type === 'sms'
                  ? `SMS : ${texte}`
                  : type === 'courriel'
                    ? `Courriel : ${texte}`
                    : texte,
        },
      })
      ecart += 3 + Math.floor(tirer() * 12)
    }
  })

  // --- Estimations et signatures de mandat des projets vendeurs.
  for (const projet of projetsVendeurs) {
    const { valeurs } = projet
    const liens = lien({ contact: projet.contact, bien: projet.bien, projetVendeur: projet.bien })
    if (
      valeurs.estimation_le !== undefined &&
      valeurs.estimation_le !== null &&
      valeurs.estimation_le < aujourdhui
    ) {
      activites.push({
        ...liens,
        valeurs: {
          type: 'estimation',
          date_activite: valeurs.estimation_le,
          heure: '10:30',
          duree: 75,
          compte_rendu:
            'Visite d’estimation : bien entretenu, quelques travaux de rafraîchissement.',
        },
      })
    }
    if (valeurs.mandat_le !== undefined && valeurs.mandat_le !== null) {
      activites.push({
        ...liens,
        valeurs: {
          type: 'rendez_vous',
          date_activite: valeurs.mandat_le,
          heure: '18:00',
          duree: 60,
          compte_rendu: `Signature du mandat ${valeurs.mandat_type === 'exclusif' ? 'exclusif' : 'simple'}.`,
        },
      })
    }
  }
  // La vente du bien 16, chez le notaire.
  activites.push({
    ...lien({ contact: 32, bien: 16, projetVendeur: 16 }),
    valeurs: {
      type: 'rendez_vous',
      date_activite: jour(-70),
      heure: '10:00',
      duree: 90,
      compte_rendu: 'Signature de l’acte de vente à l’étude Exemple et associés.',
    },
  })

  // --- Visites des acquéreurs, avec leur compte rendu structuré.
  const visite = (
    contact: number,
    bien: number,
    ecart: number,
    interet: string,
    suite: string,
    positifs: string,
    negatifs: PointNegatif[],
    precision = '',
  ) => ({
    ...lien({ contact, bien, projetAcquereur: contact }),
    valeurs: {
      type: 'visite',
      date_activite: jour(ecart),
      heure: '17:30',
      duree: 45,
      compte_rendu: 'Visite du bien.',
      visite_points_positifs: positifs,
      visite_points_negatifs_choix: negatifs,
      visite_points_negatifs: precision,
      visite_interet: interet,
      visite_suite: suite,
    },
  })
  activites.push(
    visite(
      21,
      13,
      -3,
      'moyen',
      'contre_visite',
      'Lumineux, bien situé',
      ['travaux'],
      'Cuisine à refaire',
    ),
    visite(22, 11, -6, 'fort', 'reflexion', 'Jardin, calme', ['trop_petit'], 'Les chambres'),
    visite(23, 12, -20, 'fort', 'contre_visite', 'Coup de cœur pour le séjour', ['charges_taxe']),
    visite(23, 12, -14, 'fort', 'offre', 'Confirmé à la contre-visite', []),
  )

  // --- Prospection : porte-à-porte tous les dix jours, sans fiche.
  for (let session = 0; session < 10; session += 1) {
    activites.push({
      ...AUCUN_LIEN,
      valeurs: {
        type: 'porte_a_porte',
        date_activite: jour(-4 - session * 10),
        heure: '16:00',
        duree: 90,
        compte_rendu: `Porte-à-porte, ${VOIES[session % VOIES.length] ?? ''} : ${20 + session * 3} portes, ${1 + (session % 3)} contacts.`,
      },
    })
  }

  // --- Notes et documents sur les biens.
  activites.push(
    {
      ...lien({ bien: 11 }),
      valeurs: {
        type: 'note',
        date_activite: jour(-40),
        heure: '19:00',
        compte_rendu: 'Mitoyenneté côté jardin à signaler aux acquéreurs.',
      },
    },
    {
      ...lien({ bien: 12 }),
      valeurs: {
        type: 'document',
        date_activite: jour(-29),
        heure: '11:00',
        compte_rendu: 'Diagnostics reçus et classés.',
      },
    },
    {
      ...lien({ bien: 13 }),
      valeurs: {
        type: 'document',
        date_activite: jour(-11),
        heure: '09:15',
        compte_rendu: 'Règlement de copropriété reçu.',
      },
    },
    {
      ...lien({ bien: 17 }),
      valeurs: {
        type: 'note',
        date_activite: jour(-15),
        heure: '08:50',
        compte_rendu: 'Fonds de commerce : le gérant cherche un repreneur.',
      },
    },
  )

  // --- Tâches à faire : la prochaine action de chaque contact.
  const taches: PlanActiviteSimulee['taches'] = []
  PROFILS.forEach((profil, contact) => {
    if (profil.prochaine === null) return
    const { titre, categorie, heure, duree, priorite } = titreProchaineAction(contact)
    const liens = liensDuContact(contact, plan)
    const bien = liens.bien ?? (contact === 18 ? 11 : contact === 21 ? 13 : null)
    taches.push({
      ...liens,
      bien,
      valeurs: {
        titre,
        categorie,
        echeance: jour(profil.prochaine),
        heure: heure ?? null,
        duree: duree ?? null,
        priorite: priorite ?? 2,
        lieu: contact === 12 ? 'Étude Exemple et associés, Villefictive' : '',
        motif: profil.temperature === 'chaud' ? 'Contact chaud : ne pas laisser refroidir.' : '',
        recurrence: contact === 11 ? 'mois' : null,
        recurrence_ancre: contact === 11 ? jour(profil.prochaine) : null,
      },
    })
  })

  // --- Tâches sans fiche (ou liées à un bien seulement).
  taches.push(
    {
      ...AUCUN_LIEN,
      valeurs: {
        titre: 'Prospection : boîtage du quartier du Test',
        categorie: 'prospection',
        echeance: jour(2),
        heure: '14:00',
        duree: 120,
        lieu: `Quartier du Test, ${VILLE_FICTIVE}`,
        recurrence: 'semaine',
        recurrence_ancre: jour(2),
      },
    },
    {
      ...AUCUN_LIEN,
      valeurs: {
        titre: 'Mettre à jour les annonces',
        categorie: 'administratif',
        echeance: jour(5),
        recurrence: 'mois',
        recurrence_ancre: jour(5),
      },
    },
    {
      ...lien({ bien: 13 }),
      valeurs: {
        titre: 'Commander le diagnostic électrique',
        categorie: 'administratif',
        echeance: jour(-2),
      },
    },
    {
      ...lien({ bien: 11 }),
      valeurs: {
        titre: 'Refaire les photos avec le jardin en fleurs',
        categorie: 'autre',
        echeance: jour(9),
      },
    },
    {
      ...AUCUN_LIEN,
      valeurs: { titre: 'Préparer la réunion du réseau', categorie: 'autre', echeance: jour(0) },
    },
  )

  // --- Tâches déjà faites : les rendez-vous et appels joints du journal en avaient une.
  activites
    .filter(
      (activite) =>
        activite.contact !== null &&
        (activite.valeurs.resultat === 'joint' || activite.valeurs.type === 'rendez_vous'),
    )
    .slice(0, 24)
    .forEach((activite) => {
      const date = activite.valeurs.date_activite ?? aujourdhui
      taches.push({
        ...activite,
        valeurs: {
          titre: activite.valeurs.type === 'rendez_vous' ? 'Rendez-vous' : 'Rappeler',
          categorie: activite.valeurs.type === 'rendez_vous' ? 'rendez_vous' : 'relance',
          echeance: date,
          etat: 'faite',
          cloturee_le: `${date}T17:00:00.000Z`,
        },
      })
    })
  taches.push({
    ...lien({ contact: 28 }),
    valeurs: {
      titre: 'Visite annulée par l’acquéreur',
      categorie: 'visite',
      echeance: jour(-30),
      heure: '18:00',
      etat: 'annulee',
      cloturee_le: `${jour(-31)}T09:00:00.000Z`,
    },
  })

  return {
    contacts,
    biens,
    proprietaires,
    mandats: [
      {
        bien: 11,
        valeurs: {
          type: 'exclusif',
          numero: 'SIMUL-011',
          date_signature: jour(-45),
          date_debut: jour(-45),
          duree_mois: 3,
          date_fin: ajouterMois(jour(-45), 3),
          prix_vente: 329000,
          honoraires_montant: 15000,
          honoraires_pourcentage: 4.56,
          notes: 'Mandat simulé.',
        },
        baisses: [{ le: jour(-10), prix: 315000 }],
      },
      {
        bien: 12,
        valeurs: {
          type: 'exclusif',
          numero: 'SIMUL-012',
          date_signature: jour(-30),
          date_debut: jour(-30),
          duree_mois: 3,
          date_fin: ajouterMois(jour(-30), 3),
          prix_vente: 214000,
          honoraires_montant: 10700,
          honoraires_pourcentage: 5,
          honoraires_charge: 'acquereur',
        },
        baisses: [],
      },
      {
        // Signé chez le vendeur, qui a demandé par écrit une diffusion immédiate.
        bien: 13,
        valeurs: {
          type: 'simple',
          numero: 'SIMUL-013',
          date_signature: jour(-12),
          date_debut: jour(-12),
          duree_mois: 3,
          date_fin: ajouterMois(jour(-12), 3),
          reconduction: true,
          prix_vente: 249000,
          honoraires_pourcentage: 5,
          honoraires_montant: 12450,
          hors_etablissement: true,
          demande_expresse: true,
          demande_expresse_le: jour(-12),
        },
        baisses: [{ le: jour(-3), prix: 239000 }],
      },
      {
        bien: 16,
        valeurs: {
          type: 'exclusif',
          numero: 'SIMUL-016',
          date_signature: jour(-115),
          date_debut: jour(-115),
          duree_mois: 3,
          date_fin: ajouterMois(jour(-115), 3),
          prix_vente: 365000,
          honoraires_montant: 16000,
          honoraires_pourcentage: 4.38,
          etat: 'vendu',
          etat_le: jour(-40),
        },
        baisses: [],
      },
    ],
    projetsVendeurs,
    projetsAcquereurs,
    activites,
    taches,
  }
}

// ---------------------------------------------------------------------------
// Enregistrement
// ---------------------------------------------------------------------------

/** Retrouve l'identifiant de chaque ligne prévue, par une colonne propre à chacune. */
function identifiants<L extends { id: string }>(
  prevues: readonly string[],
  creees: readonly L[],
  cle: (ligne: L) => string,
): Resultat<string[]> {
  const parCle = new Map(creees.map((ligne) => [cle(ligne), ligne.id]))
  const ids: string[] = []
  for (const valeur of prevues) {
    const id = parCle.get(valeur)
    if (id === undefined) {
      return {
        ok: false,
        erreur: {
          genre: 'inconnue',
          message: 'Une fiche du lot n’a pas été retrouvée après son ajout.',
        },
      }
    }
    ids.push(id)
  }
  return { ok: true, donnees: ids }
}

function exiger(ids: readonly string[], rang: number | null): string | null {
  if (rang === null) return null
  return ids[rang] ?? null
}

/** Enregistre le plan : une requête par table (plus les changements d'étape et de prix). */
export async function enregistrerActiviteSimulee(
  client: SupabaseClient,
  plan: PlanActiviteSimulee,
): Promise<Resultat<number>> {
  let lignes = 0

  const contacts = await creerPlusieurs(client, 'contacts', plan.contacts)
  if (!contacts.ok) return contacts
  const idsContacts = identifiants(
    plan.contacts.map((contact) => contact.courriels?.[0] ?? ''),
    contacts.donnees,
    (ligne: Ligne<'contacts'>) => ligne.courriels[0] ?? '',
  )
  if (!idsContacts.ok) return idsContacts
  const ic = idsContacts.donnees

  const biens = await creerPlusieurs(client, 'biens', plan.biens)
  if (!biens.ok) return biens
  const idsBiens = identifiants(
    plan.biens.map((bien) => bien.adresse),
    biens.donnees,
    (ligne: Ligne<'biens'>) => ligne.adresse,
  )
  if (!idsBiens.ok) return idsBiens
  const ib = idsBiens.donnees
  lignes += contacts.donnees.length + biens.donnees.length

  const proprietaires = await creerPlusieurs(
    client,
    'biens_proprietaires',
    plan.proprietaires.map(({ bien, contact }) => ({
      bien_id: ib[bien] ?? '',
      contact_id: ic[contact] ?? '',
    })),
  )
  if (!proprietaires.ok) return proprietaires
  lignes += proprietaires.donnees.length

  const vendeurs = await creerPlusieurs(
    client,
    'projets_vendeurs',
    plan.projetsVendeurs.map(({ contact, bien, valeurs }) => ({
      ...valeurs,
      contact_id: ic[contact] ?? '',
      bien_id: ib[bien] ?? '',
    })),
  )
  if (!vendeurs.ok) return vendeurs
  const idsVendeurs = identifiants(
    plan.projetsVendeurs.map(({ bien }) => ib[bien] ?? ''),
    vendeurs.donnees,
    (ligne: Ligne<'projets_vendeurs'>) => ligne.bien_id,
  )
  if (!idsVendeurs.ok) return idsVendeurs
  // Projet vendeur par rang de bien.
  const projetVendeurDuBien = new Map(
    plan.projetsVendeurs.map(({ bien }, rang) => [bien, idsVendeurs.donnees[rang] ?? '']),
  )

  // Les mandats des projets gagnés, puis leurs avenants de baisse de prix : le bien suit.
  for (const { bien, valeurs, baisses } of plan.mandats) {
    const bienId = ib[bien] ?? ''
    const mandat = await creer(client, 'mandats', {
      ...valeurs,
      numero: `${valeurs.numero ?? ''}-${bienId.slice(0, 4).toUpperCase()}`,
      bien_id: bienId,
      projet_vendeur_id: projetVendeurDuBien.get(bien) ?? null,
    })
    if (!mandat.ok) return mandat
    lignes += 1
    for (const { le, prix } of baisses) {
      const avenant = await creer(client, 'mandats_avenants', {
        mandat_id: mandat.donnees.id,
        nature: 'prix',
        date_avenant: le,
        nouveau_prix: prix,
        motif_prix: 'retours_visites',
      })
      if (!avenant.ok) return avenant
      lignes += 1
    }
  }

  const acquereurs = await creerPlusieurs(
    client,
    'projets_acquereurs',
    plan.projetsAcquereurs.map(({ contact, co, bienOrigine, valeurs }) => ({
      ...valeurs,
      contact_id: ic[contact] ?? '',
      co_acquereur_id: exiger(ic, co),
      bien_origine_id: exiger(ib, bienOrigine),
    })),
  )
  if (!acquereurs.ok) return acquereurs
  const idsAcquereurs = identifiants(
    plan.projetsAcquereurs.map(({ contact }) => ic[contact] ?? ''),
    acquereurs.donnees,
    (ligne: Ligne<'projets_acquereurs'>) => ligne.contact_id,
  )
  if (!idsAcquereurs.ok) return idsAcquereurs
  const projetAcquereurDuContact = new Map(
    plan.projetsAcquereurs.map(({ contact }, rang) => [contact, idsAcquereurs.donnees[rang] ?? '']),
  )
  lignes += vendeurs.donnees.length + acquereurs.donnees.length

  const proposes = await creerPlusieurs(
    client,
    'biens_proposes',
    plan.projetsAcquereurs.flatMap(({ contact, proposes: liste }) =>
      liste.map(({ bien, le, reaction, raison }) => ({
        projet_acquereur_id: projetAcquereurDuContact.get(contact) ?? '',
        bien_id: ib[bien] ?? '',
        propose_le: le,
        reaction,
        raison_refus_choix: raison ?? [],
      })),
    ),
  )
  if (!proposes.ok) return proposes
  lignes += proposes.donnees.length

  const relier = (liens: Liens) => ({
    contact_id: exiger(ic, liens.contact),
    bien_id: exiger(ib, liens.bien),
    projet_vendeur_id:
      liens.projetVendeur === null ? null : (projetVendeurDuBien.get(liens.projetVendeur) ?? null),
    projet_acquereur_id:
      liens.projetAcquereur === null
        ? null
        : (projetAcquereurDuContact.get(liens.projetAcquereur) ?? null),
  })

  const activites = await creerPlusieurs(
    client,
    'activites',
    plan.activites.map(({ valeurs, ...liens }) => ({ ...valeurs, ...relier(liens) })),
  )
  if (!activites.ok) return activites
  lignes += activites.donnees.length

  // Les projets arrivés aux visites, puis leurs offres (la visite est consignée) : une offre
  // refusée, une contre-proposition acceptée ; la transaction s'ouvre (le bien passe sous
  // offre, le projet est gagné) et avance jusqu'au compromis signé.
  for (const { contact, suite } of plan.projetsAcquereurs) {
    if (suite === null) continue
    const id = projetAcquereurDuContact.get(contact) ?? ''
    const avance = await modifier(client, 'projets_acquereurs', id, { etape: 'visites' })
    if (!avance.ok) return avance
    if (suite.offre === null) continue
    const offre = suite.offre
    const bienId = ib[offre.bien] ?? ''
    const refusee = await creer(client, 'offres', {
      projet_acquereur_id: id,
      bien_id: bienId,
      montant: offre.refusee.montant,
      offre_le: offre.refusee.le,
      conditions: 'Sous condition de la vente de son appartement actuel.',
    })
    if (!refusee.ok) return refusee
    const refus = await modifier(client, 'offres', refusee.donnees.id, {
      etat: 'refusee',
      reponse_le: offre.refusee.reponse,
      details: 'Le vendeur ne veut pas d’une condition de revente.',
    })
    if (!refus.ok) return refus
    const nouvelle = await creer(client, 'offres', {
      projet_acquereur_id: id,
      bien_id: bienId,
      montant: offre.montant,
      offre_le: offre.offreLe,
      validite_le: ajouterJours(offre.offreLe, 7),
      conditions: 'Achat comptant, sans condition de prêt.',
    })
    if (!nouvelle.ok) return nouvelle
    const contre = await creer(client, 'offres_tours', {
      offre_id: nouvelle.donnees.id,
      auteur: 'vendeur',
      montant: offre.contre.montant,
      tour_le: offre.contre.le,
    })
    if (!contre.ok) return contre
    const ouverte = await appeler(client, 'accepter_offre', {
      p_offre: nouvelle.donnees.id,
      p_accepte_le: offre.le,
      p_honoraires_part: offre.part,
      p_notaire_vendeur: ic[offre.notaires.vendeur] ?? '',
      p_notaire_acquereur: ic[offre.notaires.acquereur] ?? '',
    })
    if (!ouverte.ok) return ouverte
    const transaction = ouverte.donnees[0]
    if (transaction === undefined) {
      return {
        ok: false,
        erreur: { genre: 'inconnue', message: 'La transaction n’a pas été créée.' },
      }
    }
    const compromis = await modifier(client, 'transactions', transaction.id, {
      etape: 'compromis',
      compromis_le: offre.compromisLe,
      acte_prevu_le: offre.actePrevuLe,
      notes: 'Transaction simulée.',
    })
    if (!compromis.ok) return compromis
    lignes += 3
  }

  const taches = await creerPlusieurs(
    client,
    'taches',
    plan.taches.map(({ valeurs, ...liens }) => ({ ...valeurs, ...relier(liens) })),
  )
  if (!taches.ok) return taches
  lignes += taches.donnees.length

  return { ok: true, donnees: lignes }
}

/** Le lot, à passer à `insererDonneesFictives` (qui refuse d'agir ailleurs que sur le test). */
export const JEU_ACTIVITE_SIMULEE: JeuFictif = {
  libelle: 'Activité simulée',
  inserer: (client) => enregistrerActiviteSimulee(client, planActiviteSimulee()),
}
