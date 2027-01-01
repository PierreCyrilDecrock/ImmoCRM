import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, ajouterMois, dateDuJour } from './dates'
import {
  appeler,
  compter,
  creer,
  listerPage,
  modifier,
  type Creation,
  type Resultat,
} from './donnees'
import type { Environnement } from './environnement'
import type { Json } from './types-base'

/**
 * Données fictives pour le projet de test. Tout est inventé et reconnaissable au premier
 * coup d'œil : noms de famille factices, ville et code postal inexistants, numéros de
 * téléphone pris dans les tranches réservées aux fictions, courriels en « .invalid ».
 */

export type PersonneFictive = {
  prenom: string
  nom: string
  telephone: string
  courriel: string
  adresse: string
  codePostal: string
  ville: string
}

const PRENOMS = ['Camille', 'Dominique', 'Claude', 'Sacha', 'Alix', 'Maxence', 'Lou', 'Morgan']
const NOMS = ['Fictif', 'Exemple', 'Factice', 'Inventé', 'Spécimen', 'Postiche', 'Imaginaire']
const VOIES = [
  "rue de l'Exemple",
  'avenue du Test',
  'impasse Fictive',
  'place de la Démonstration',
  'chemin des Essais',
]

/** Ville et code postal qui n'existent pas. */
export const VILLE_FICTIVE = 'Villefictive'
export const CODE_POSTAL_FICTIF = '00000'

/**
 * Position fictive d'un bien sur la carte (étape 3.7) : autour d'un point fixe, le même que
 * l'essai de volume de la carte (`supabase/tests/biens-fictifs-volume.sql`), sur environ
 * 1,5 km. Les adresses fictives ne sont jamais envoyées au service d'adresses : leurs biens
 * arrivent déjà placés (« manuelle »).
 */
export function positionFictive(rang: number): {
  latitude: number
  longitude: number
  position_source: 'manuelle'
} {
  // Spirale régulière : des points distincts et reproductibles, sans hasard.
  const angle = rang * 2.399963
  const distance = 0.0015 * Math.sqrt(rang + 1)
  return {
    latitude: Math.round((46.8 + distance * Math.cos(angle)) * 1e6) / 1e6,
    longitude: Math.round((1.7 + distance * 1.4 * Math.sin(angle)) * 1e6) / 1e6,
    position_source: 'manuelle',
  }
}

function choisir(liste: readonly string[], rang: number): string {
  return liste[rang % liste.length] ?? ''
}

/** Retire accents et majuscules, pour fabriquer une adresse de courriel. */
function simplifier(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * Numéro de portable fictif : la tranche 06 39 98 est réservée aux œuvres de fiction,
 * aucun abonné ne peut la recevoir.
 */
export function telephoneFictif(rang: number): string {
  const fin = String(rang % 10000).padStart(4, '0')
  return `06 39 98 ${fin.slice(0, 2)} ${fin.slice(2)}`
}

/** Fabrique une personne fictive. Le même rang donne toujours la même personne. */
export function personneFictive(rang: number): PersonneFictive {
  const prenom = choisir(PRENOMS, rang)
  // Décalage pour que prénoms et noms ne tournent pas au même rythme.
  const nom = choisir(NOMS, rang + Math.floor(rang / PRENOMS.length))
  return {
    prenom,
    nom,
    telephone: telephoneFictif(rang),
    // Le domaine « .invalid » est réservé : aucun courriel ne peut y arriver.
    courriel: `${simplifier(prenom)}.${simplifier(nom)}${rang}@exemple.invalid`,
    adresse: `${(rang % 98) + 1} ${choisir(VOIES, rang)}`,
    codePostal: CODE_POSTAL_FICTIF,
    ville: VILLE_FICTIVE,
  }
}

/** Fabrique `nombre` personnes fictives, toujours les mêmes. */
export function personnesFictives(nombre: number): PersonneFictive[] {
  return Array.from({ length: nombre }, (_, rang) => personneFictive(rang))
}

/** Un lot de données fictives pour un domaine (contacts, biens…), ajouté à l'étape qui le crée. */
export type JeuFictif = {
  libelle: string
  /** Insère le lot et renvoie le nombre de lignes créées. */
  inserer: (client: SupabaseClient) => Promise<Resultat<number>>
}

const ROLES_FICTIFS = [['vendeur'], ['acquereur'], ['vendeur', 'acquereur'], ['prescripteur'], []]
const SOURCES_FICTIVES = [
  { source: 'pige', detail: 'Annonce fictive, maison 4 pièces' },
  { source: 'porte_a_porte', detail: "Rencontre fictive, rue de l'Exemple" },
  { source: 'boitage', detail: 'Retour fictif du boitage de printemps' },
  { source: 'demande_entrante', detail: 'Demande fictive depuis un portail' },
  { source: 'reseaux_sociaux_site', detail: 'Message fictif après une publication' },
  { source: 'sphere_personnelle', detail: 'Ancien client fictif' },
]
const TEMPERATURES_FICTIVES = ['chaud', 'tiede', 'froid', 'veille']
const ETIQUETTES_FICTIVES = [
  ['investisseur'],
  [],
  ['résidence secondaire', 'retraité'],
  ['primo-accédant'],
]

/**
 * Situations de consentement, pour essayer le blocage de l'appel : accord inconnu (appel
 * bloqué), accord prouvé, client existant sans accord, refus, opposition au démarchage.
 */
const CONSENTEMENTS_FICTIFS: readonly Partial<Creation<'contacts'>>[] = [
  {},
  {
    accord_appel: 'oui',
    accord_appel_date: '2026-09-15',
    accord_appel_preuve: 'Accord fictif, donné de vive voix lors d’une estimation inventée',
  },
  { client_existant: true },
  { accord_appel: 'non', accord_appel_date: '2026-10-01' },
  {
    accord_appel: 'oui',
    accord_appel_date: '2026-06-20',
    accord_appel_preuve: 'Case fictive cochée sur un formulaire de démonstration',
  },
  { opposition_demarchage: true, opposition_demarchage_date: '2026-10-20' },
]

/** Nombre de contacts du lot fictif. */
export const NOMBRE_CONTACTS_FICTIFS = 12

/**
 * Fabrique un contact fictif, prêt à être enregistré. Un sur six est une société
 * (une étude de notaire inventée) ; les autres sont des personnes.
 */
export function contactFictif(rang: number): Creation<'contacts'> {
  const personne = personneFictive(rang)
  const origine = SOURCES_FICTIVES[rang % SOURCES_FICTIVES.length]
  const societe = rang % 6 === 5
  return {
    type: societe ? 'societe' : 'personne',
    civilite: rang % 2 === 0 ? 'mme' : 'm',
    prenom: personne.prenom,
    nom: personne.nom,
    raison_sociale: societe ? `Étude ${personne.nom} et associés` : '',
    // Format d'enregistrement : international, sans espace.
    telephones: [`+33${personne.telephone.replace(/\s/g, '').slice(1)}`],
    courriels: [personne.courriel],
    adresse: personne.adresse,
    code_postal: personne.codePostal,
    ville: personne.ville,
    notes: 'Fiche fictive, créée pour les essais.',
    roles: societe ? ['notaire'] : (ROLES_FICTIFS[rang % ROLES_FICTIFS.length] ?? []),
    etiquettes: ['fictif', ...(ETIQUETTES_FICTIVES[rang % ETIQUETTES_FICTIVES.length] ?? [])],
    source: origine?.source ?? null,
    source_detail: origine?.detail ?? '',
    temperature: TEMPERATURES_FICTIVES[rang % TEMPERATURES_FICTIVES.length] ?? null,
    collecte_origine: 'Coordonnées fictives, inventées pour les essais',
    collecte_date: '2026-05-04',
    // Décalé d'un cran par rapport aux sociétés, pour que chaque situation tombe sur une personne.
    ...CONSENTEMENTS_FICTIFS[(rang + Math.floor(rang / 6)) % CONSENTEMENTS_FICTIFS.length],
  }
}

const JEU_CONTACTS: JeuFictif = {
  libelle: 'Contacts',
  async inserer(client) {
    for (let rang = 0; rang < NOMBRE_CONTACTS_FICTIFS; rang += 1) {
      const resultat = await creer(client, 'contacts', contactFictif(rang))
      if (!resultat.ok) return resultat
    }
    return { ok: true, donnees: NOMBRE_CONTACTS_FICTIFS }
  },
}

/**
 * Ce qui change d'un bien fictif à l'autre : un exemple de chaque type principal et de chaque
 * type secondaire, à des statuts variés.
 */
const MODELES_BIENS: readonly Partial<Creation<'biens'>>[] = [
  {
    type: 'appartement',
    categorie: 'ancien',
    statut: 'en_mandat',
    prix: 285000,
    etage: 2,
    surface: 72.5,
    pieces: 3,
    chambres: 2,
    annee_construction: 1974,
    etat: 'bon',
    dpe_classe: 'D',
    dpe_valeur: 210,
    dpe_date: '2026-03-12',
    ges_classe: 'D',
    ges_valeur: 42,
    ges_date: '2026-03-12',
    copropriete: true,
    charges_annuelles: 1800,
    taxe_fonciere: 950,
  },
  {
    type: 'appartement',
    categorie: 'neuf',
    statut: 'en_veille',
    etage: 2,
    prix: 340000,
    surface: 64,
    pieces: 3,
    chambres: 2,
    programme: 'Résidence fictive Les Essais',
    lot: 'B204',
    date_livraison: '2027-09-30',
  },
  {
    type: 'maison',
    categorie: 'viager',
    statut: 'en_estimation',
    prix: 120000,
    surface: 95,
    pieces: 4,
    chambres: 3,
    annee_construction: 1962,
    etat: 'a_rafraichir',
    viager_bouquet: 60000,
    viager_rente: 750,
    viager_occupation: 'occupe',
    viager_ages: [82, 79],
  },
  {
    type: 'commerce',
    categorie: null,
    statut: 'repere',
    prix: 195000,
    etage: 0,
    surface: 110,
    commerce_nature: 'murs_et_fonds',
    commerce_bail: 'Bail commercial fictif 3-6-9, échéance en 2029',
    commerce_loyer: 14400,
    commerce_activite: 'Boulangerie de démonstration',
  },
  {
    type: 'terrain',
    categorie: null,
    statut: 'sous_offre',
    prix: 89000,
    surface_terrain: 640,
    constructible: true,
    viabilise: false,
  },
  {
    type: 'maison',
    categorie: 'ancien',
    statut: 'vendu',
    prix: 410000,
    surface: 128,
    pieces: 6,
    chambres: 4,
  },
]

/** Nombre de biens du lot fictif : au moins un de chaque type. */
export const NOMBRE_BIENS_FICTIFS = MODELES_BIENS.length

/** Fabrique un bien fictif, prêt à être enregistré : adresse inventée, ville inexistante. */
export function bienFictif(rang: number): Creation<'biens'> {
  return {
    adresse: `${(rang % 98) + 1} ${choisir(VOIES, rang)}`,
    code_postal: CODE_POSTAL_FICTIF,
    ville: VILLE_FICTIVE,
    description: 'Bien fictif, créé pour les essais.',
    ...positionFictive(rang),
    type: 'appartement',
    ...MODELES_BIENS[rang % MODELES_BIENS.length],
  }
}

const JEU_BIENS: JeuFictif = {
  libelle: 'Biens',
  async inserer(client) {
    for (let rang = 0; rang < NOMBRE_BIENS_FICTIFS; rang += 1) {
      const resultat = await creer(client, 'biens', bienFictif(rang))
      if (!resultat.ok) return resultat
    }
    return { ok: true, donnees: NOMBRE_BIENS_FICTIFS }
  },
}

/**
 * Rangs, parmi les biens fictifs les plus récents, des biens qui reçoivent un mandat : le
 * premier modèle (appartement « En mandat », créé en dernier) et l'appartement neuf en veille,
 * deux biens sans projet de vente fictif.
 */
const RANG_BIEN_EN_MANDAT = NOMBRE_BIENS_FICTIFS - 1
const RANG_BIEN_MANDAT_A_DOMICILE = NOMBRE_BIENS_FICTIFS - 2

/** Le mandat exclusif fictif finit dans ce nombre de jours : il est dans les alertes. */
export const JOURS_FIN_MANDAT_FICTIF = 29

/** Nombre de lignes du lot Mandats : deux mandats et un avenant. */
export const NOMBRE_LIGNES_MANDATS_FICTIFS = 3

/**
 * Deux mandats (étape 2.1) : un exclusif de 3 mois qui finit dans 29 jours (il apparaît dans
 * les alertes d'échéance, étape 2.2), avec un avenant de baisse de prix, sur l'appartement en
 * mandat (la visite fictive porte sur lui) ; un simple signé
 * aujourd'hui au domicile du vendeur, sur l'appartement neuf, qui bloque sa diffusion
 * pendant le délai de rétractation. Le numéro finit par le début de l'identifiant du bien,
 * pour rester unique si le lot est ajouté plusieurs fois.
 */
const JEU_MANDATS: JeuFictif = {
  libelle: 'Mandats',
  async inserer(client) {
    const fiches = await fichesFictivesRecentes(client, NOMBRE_BIENS_FICTIFS)
    if (!fiches.ok) return fiches
    const aujourdhui = dateDuJour()
    const enMandat = fiches.donnees(RANG_BIEN_EN_MANDAT).bienId
    const aDomicile = fiches.donnees(RANG_BIEN_MANDAT_A_DOMICILE).bienId
    if (enMandat === null || aDomicile === null) return { ok: true, donnees: 0 }
    const numero = (bienId: string) => `FICTIF-${bienId.slice(0, 6).toUpperCase()}`

    const fin = ajouterJours(aujourdhui, JOURS_FIN_MANDAT_FICTIF)
    const signe = ajouterMois(fin, -3)
    const exclusif = await creer(client, 'mandats', {
      bien_id: enMandat,
      type: 'exclusif',
      numero: numero(enMandat),
      date_signature: signe,
      date_debut: signe,
      duree_mois: 3,
      date_fin: fin,
      prix_vente: 295000,
      honoraires_montant: 14000,
      honoraires_pourcentage: 4.75,
      notes: 'Mandat fictif, créé pour les essais.',
    })
    if (!exclusif.ok) return exclusif
    const baisse = await creer(client, 'mandats_avenants', {
      mandat_id: exclusif.donnees.id,
      nature: 'prix',
      date_avenant: ajouterJours(aujourdhui, -5),
      nouveau_prix: 285000,
      motif_prix: 'retours_visites',
      details: 'Baisse fictive après les premières visites.',
    })
    if (!baisse.ok) return baisse

    const simple = await creer(client, 'mandats', {
      bien_id: aDomicile,
      type: 'simple',
      numero: numero(aDomicile),
      date_signature: aujourdhui,
      date_debut: aujourdhui,
      duree_mois: 3,
      date_fin: ajouterMois(aujourdhui, 3),
      prix_vente: 340000,
      honoraires_pourcentage: 5,
      honoraires_montant: 17000,
      honoraires_charge: 'acquereur',
      hors_etablissement: true,
      notes: 'Mandat fictif signé au domicile du vendeur.',
    })
    if (!simple.ok) return simple
    return { ok: true, donnees: NOMBRE_LIGNES_MANDATS_FICTIFS }
  },
}

/**
 * Ce qui change d'une tâche fictive à l'autre : une par vue de la page Tâches, un rendez-vous
 * avec heure et lieu, une visite liée à un bien, une tâche mensuelle et un créneau de
 * prospection. `jours` : écart avec aujourd'hui ; `lien` : à quoi la tâche est liée.
 */
const MODELES_TACHES: readonly (Omit<Creation<'taches'>, 'echeance'> & {
  jours: number
  lien: 'contact' | 'bien' | 'les_deux' | null
  /**
   * Rang du bien fictif récent à lier, à la place de celui du rang de la tâche : une visite
   * porte sur un bien en mandat (loi Hoguet, étape 2.1).
   */
  bien?: number
})[] = [
  { titre: 'Rappeler pour le projet de vente', categorie: 'relance', jours: -2, lien: 'contact' },
  {
    titre: 'Rendez-vous de découverte',
    categorie: 'rendez_vous',
    heure: '10:00',
    duree: 60,
    lieu: `12 rue de l'Exemple, ${CODE_POSTAL_FICTIF} ${VILLE_FICTIVE}`,
    priorite: 1,
    jours: 0,
    lien: 'contact',
  },
  {
    titre: 'Envoyer le dossier de diagnostics',
    categorie: 'administratif',
    jours: 0,
    lien: 'bien',
  },
  {
    titre: 'Visite avec un acquéreur',
    categorie: 'visite',
    heure: '17:30',
    duree: 45,
    jours: 1,
    lien: 'les_deux',
    bien: RANG_BIEN_EN_MANDAT,
  },
  {
    titre: 'Point mensuel avec un vendeur',
    categorie: 'relance',
    recurrence: 'mois',
    jours: 3,
    lien: 'les_deux',
  },
  {
    titre: 'Prospection : boîtage du quartier',
    categorie: 'prospection',
    heure: '14:00',
    duree: 120,
    lieu: `avenue du Test, ${VILLE_FICTIVE}`,
    recurrence: 'semaine',
    jours: 9,
    lien: null,
  },
]

/** Nombre de tâches du lot fictif. */
export const NOMBRE_TACHES_FICTIVES = MODELES_TACHES.length

/**
 * Fabrique une tâche fictive, datée par rapport à `aujourdhui` et liée, si le modèle le
 * prévoit, au contact et au bien donnés.
 */
export function tacheFictive(
  rang: number,
  aujourdhui: string,
  liens: { contactId: string | null; bienId: string | null },
): Creation<'taches'> {
  const modele = MODELES_TACHES[rang % MODELES_TACHES.length]
  if (modele === undefined) throw new Error('Aucun modèle de tâche fictive.')
  const { jours, lien, ...valeurs } = modele
  delete valeurs.bien
  const echeance = ajouterJours(aujourdhui, jours)
  return {
    ...valeurs,
    motif: 'Tâche fictive, créée pour les essais.',
    echeance,
    recurrence_ancre:
      valeurs.recurrence === undefined || valeurs.recurrence === null ? null : echeance,
    contact_id: lien === 'contact' || lien === 'les_deux' ? liens.contactId : null,
    bien_id: lien === 'bien' || lien === 'les_deux' ? liens.bienId : null,
  }
}

/** Les fiches fictives les plus récentes, auxquelles se lient tâches et activités. */
async function fichesFictivesRecentes(client: SupabaseClient, nombre: number) {
  const contacts = await listerPage(client, 'contacts', {
    filtres: [{ colonne: 'etiquettes', genre: 'comprend', valeur: ['fictif'] }],
    tri: [{ colonne: 'created_at', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: nombre,
  })
  if (!contacts.ok) return contacts
  const biens = await listerPage(client, 'biens', {
    filtres: [{ colonne: 'ville', genre: 'egal', valeur: VILLE_FICTIVE }],
    tri: [{ colonne: 'created_at', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: nombre,
  })
  if (!biens.ok) return biens
  const contactsLus = contacts.donnees.lignes
  const biensLus = biens.donnees.lignes
  return {
    ok: true as const,
    donnees: (rang: number) => ({
      contactId: contactsLus[rang % Math.max(contactsLus.length, 1)]?.id ?? null,
      bienId: biensLus[rang % Math.max(biensLus.length, 1)]?.id ?? null,
    }),
  }
}

const JEU_TACHES: JeuFictif = {
  libelle: 'Tâches',
  async inserer(client) {
    // Les tâches se lient aux fiches fictives les plus récentes (celles des lots précédents).
    const fiches = await fichesFictivesRecentes(client, NOMBRE_TACHES_FICTIVES)
    if (!fiches.ok) return fiches
    const aujourdhui = dateDuJour()
    for (let rang = 0; rang < NOMBRE_TACHES_FICTIVES; rang += 1) {
      const rangBien = MODELES_TACHES[rang]?.bien
      const liens = fiches.donnees(rang)
      const resultat = await creer(
        client,
        'taches',
        tacheFictive(rang, aujourdhui, {
          ...liens,
          bienId: rangBien === undefined ? liens.bienId : fiches.donnees(rangBien).bienId,
        }),
      )
      if (!resultat.ok) return resultat
    }
    return { ok: true, donnees: NOMBRE_TACHES_FICTIVES }
  },
}

/**
 * Ce qui change d'une activité fictive à l'autre : des appels aux résultats variés, des
 * messages, une visite et une estimation liées à la fois à un contact et à un bien, du
 * porte-à-porte et une note. `jours` : écart (négatif) avec aujourd'hui ; `lien` : à quoi
 * l'activité est liée.
 */
const MODELES_ACTIVITES: readonly (Omit<Creation<'activites'>, 'date_activite'> & {
  jours: number
  lien: 'contact' | 'bien' | 'les_deux' | null
})[] = [
  {
    type: 'appel',
    resultat: 'joint',
    heure: '09:15',
    duree: 10,
    compte_rendu: 'Appel fictif : projet de vente au printemps, estimation à prévoir.',
    jours: 0,
    lien: 'contact',
  },
  {
    type: 'sms',
    heure: '08:40',
    compte_rendu: 'SMS fictif : confirmation du rendez-vous de demain.',
    jours: 0,
    lien: 'contact',
  },
  {
    type: 'appel',
    resultat: 'messagerie',
    heure: '17:50',
    compte_rendu: '',
    jours: -1,
    lien: 'contact',
  },
  {
    type: 'visite',
    heure: '11:00',
    duree: 45,
    compte_rendu: 'Visite fictive : acquéreurs intéressés, craignent les travaux de toiture.',
    jours: -2,
    lien: 'les_deux',
  },
  {
    type: 'estimation',
    heure: '14:30',
    duree: 60,
    compte_rendu: 'Estimation fictive : fourchette donnée oralement, avis de valeur à envoyer.',
    jours: -5,
    lien: 'les_deux',
  },
  {
    type: 'courriel',
    heure: '10:05',
    compte_rendu: 'Courriel fictif : envoi des diagnostics demandés.',
    jours: -8,
    lien: 'contact',
  },
  {
    type: 'porte_a_porte',
    heure: '16:00',
    duree: 90,
    compte_rendu: 'Porte-à-porte fictif, avenue du Test : 25 portes, 3 contacts, 1 projet.',
    jours: -12,
    lien: null,
  },
  {
    type: 'note',
    heure: '19:00',
    compte_rendu: 'Note fictive : le bien est mitoyen côté jardin.',
    jours: -20,
    lien: 'bien',
  },
]

/** Nombre d'activités du lot fictif. */
export const NOMBRE_ACTIVITES_FICTIVES = MODELES_ACTIVITES.length

/**
 * Fabrique une activité fictive, datée par rapport à `aujourdhui` (jamais après) et liée,
 * si le modèle le prévoit, au contact et au bien donnés.
 */
export function activiteFictive(
  rang: number,
  aujourdhui: string,
  liens: { contactId: string | null; bienId: string | null },
): Creation<'activites'> {
  const modele = MODELES_ACTIVITES[rang % MODELES_ACTIVITES.length]
  if (modele === undefined) throw new Error('Aucun modèle d’activité fictive.')
  const { jours, lien, ...valeurs } = modele
  return {
    ...valeurs,
    date_activite: ajouterJours(aujourdhui, jours),
    contact_id: lien === 'contact' || lien === 'les_deux' ? liens.contactId : null,
    bien_id: lien === 'bien' || lien === 'les_deux' ? liens.bienId : null,
  }
}

const JEU_ACTIVITES: JeuFictif = {
  libelle: 'Journal',
  async inserer(client) {
    const fiches = await fichesFictivesRecentes(client, NOMBRE_ACTIVITES_FICTIVES)
    if (!fiches.ok) return fiches
    const aujourdhui = dateDuJour()
    for (let rang = 0; rang < NOMBRE_ACTIVITES_FICTIVES; rang += 1) {
      const resultat = await creer(
        client,
        'activites',
        activiteFictive(rang, aujourdhui, fiches.donnees(rang)),
      )
      if (!resultat.ok) return resultat
    }
    return { ok: true, donnees: NOMBRE_ACTIVITES_FICTIVES }
  },
}

/**
 * Ce qui change d'un projet vendeur fictif à l'autre : un projet à chacune des quatre
 * premières étapes, avec les informations que demande l'étape. Les deux premiers sont du
 * même vendeur (deux biens). `jours` : depuis combien de jours le projet est dans l'étape.
 */
const MODELES_PROJETS_VENDEURS: readonly (Omit<
  Creation<'projets_vendeurs'>,
  'contact_id' | 'bien_id'
> & { jours: number; contact: number; bien: number })[] = [
  { etape: 'premier_contact', jours: 2, contact: 0, bien: 0, notes: 'Projet fictif.' },
  {
    etape: 'decouverte',
    jours: 9,
    contact: 0,
    bien: 1,
    prix_espere: 350000,
    notes: 'Projet fictif : second bien du même vendeur.',
  },
  {
    etape: 'estimation',
    jours: 40,
    contact: 1,
    bien: 2,
    motif_vente_choix: 'mutation',
    motif_vente: 'Précision fictive',
    echeance_souhaitee: '2027-06-30',
    prix_espere: 140000,
    agences_consultees: 'Agence fictive du Centre',
  },
  {
    etape: 'suivi',
    jours: 12,
    contact: 2,
    bien: 3,
    motif_vente_choix: 'agrandissement',
    echeance_souhaitee: '2027-03-31',
    prix_espere: 210000,
    estimation_basse: 185000,
    estimation_haute: 200000,
    notes: 'Objection fictive : trouve l’estimation basse.',
  },
]

/** Nombre de projets vendeurs du lot fictif. */
export const NOMBRE_PROJETS_VENDEURS_FICTIFS = MODELES_PROJETS_VENDEURS.length

/** Fabrique un projet vendeur fictif, lié au contact et au bien donnés. */
export function projetVendeurFictif(
  rang: number,
  aujourdhui: string,
  liens: { contactId: string; bienId: string },
): Creation<'projets_vendeurs'> {
  const modele = MODELES_PROJETS_VENDEURS[rang % MODELES_PROJETS_VENDEURS.length]
  if (modele === undefined) throw new Error('Aucun modèle de projet fictif.')
  const valeurs: Creation<'projets_vendeurs'> = { ...modele, contact_id: '', bien_id: '' }
  delete (valeurs as Partial<typeof modele>).jours
  delete (valeurs as Partial<typeof modele>).contact
  delete (valeurs as Partial<typeof modele>).bien
  const jours = modele.jours
  const avecAvis = valeurs.etape === 'suivi'
  return {
    ...valeurs,
    etape_le: ajouterJours(aujourdhui, -jours),
    ...(avecAvis
      ? {
          estimation_le: ajouterJours(aujourdhui, -20),
          avis_remis_le: ajouterJours(aujourdhui, -jours),
        }
      : {}),
    contact_id: liens.contactId,
    bien_id: liens.bienId,
  }
}

const JEU_PROJETS_VENDEURS: JeuFictif = {
  libelle: 'Projets vendeurs',
  async inserer(client) {
    // Les projets portent sur les biens fictifs les plus récents (ceux du lot Biens) :
    // un bien n'a qu'un projet en cours à la fois.
    const fiches = await fichesFictivesRecentes(client, NOMBRE_BIENS_FICTIFS)
    if (!fiches.ok) return fiches
    const aujourdhui = dateDuJour()
    for (let rang = 0; rang < NOMBRE_PROJETS_VENDEURS_FICTIFS; rang += 1) {
      const modele = MODELES_PROJETS_VENDEURS[rang]
      const contactId = fiches.donnees(modele?.contact ?? 0).contactId
      const bienId = fiches.donnees(modele?.bien ?? 0).bienId
      if (contactId === null || bienId === null) {
        return { ok: true, donnees: rang }
      }
      const projet = await creer(
        client,
        'projets_vendeurs',
        projetVendeurFictif(rang, aujourdhui, { contactId, bienId }),
      )
      if (!projet.ok) return projet
      // Une prochaine action liée au projet, sauf pour le premier : la carte l'annonce.
      if (rang > 0) {
        const tache = await creer(client, 'taches', {
          titre: 'Relancer le vendeur (fictif)',
          categorie: 'relance',
          echeance: ajouterJours(aujourdhui, rang * 3),
          motif: 'Tâche fictive liée au projet.',
          contact_id: contactId,
          bien_id: bienId,
          projet_vendeur_id: projet.donnees.id,
        })
        if (!tache.ok) return tache
      }
    }
    return { ok: true, donnees: NOMBRE_PROJETS_VENDEURS_FICTIFS }
  },
}

/**
 * Ce qui change d'un projet acquéreur fictif à l'autre : une demande entrante du jour (avec
 * son bien concerné), une recherche en sélection avec un co-acquéreur, et une recherche aux
 * visites menée par le même contact qu'un projet vendeur (une fiche, plusieurs projets).
 * `contact` et `co` : rang de la fiche fictive ; `proposes` : rangs des biens proposés, avec
 * la réaction ; `jours` : depuis combien de jours le projet est dans l'étape.
 */
const MODELES_PROJETS_ACQUEREURS: readonly {
  jours: number
  contact: number
  co: number | null
  bienOrigine: number | null
  proposes: readonly { bien: number; reaction: 'interesse' | 'a_visiter' | 'refuse' | null }[]
  valeurs: Omit<
    Creation<'projets_acquereurs'>,
    'contact_id' | 'co_acquereur_id' | 'bien_origine_id' | 'recue_le'
  >
}[] = [
  {
    jours: 0,
    contact: 4,
    co: null,
    bienOrigine: 0,
    proposes: [],
    valeurs: {
      etape: 'demande',
      origine: 'portail',
      portail: 'Leboncoin',
      notes: 'Message reçu (fictif) : « Bonjour, ce bien est-il toujours disponible ? »',
    },
  },
  {
    jours: 6,
    contact: 5,
    co: 6,
    bienOrigine: null,
    proposes: [
      { bien: 2, reaction: 'interesse' },
      { bien: 3, reaction: 'refuse' },
    ],
    valeurs: {
      etape: 'selection',
      origine: 'appel',
      types_biens: ['appartement', 'maison'],
      categories_biens: ['ancien'],
      secteurs: ['Villefictive', 'Quartier du Test'],
      budget_min: 180000,
      budget_max: 240000,
      pieces_min: 3,
      criteres_indispensables: 'Extérieur (fictif)',
      urgence: 'trois_six_mois',
      financement: 'pret',
      accord_principe: true,
      apport: 30000,
    },
  },
  {
    jours: 3,
    contact: 0,
    co: null,
    bienOrigine: null,
    // Le bien en mandat : la contre-visite planifiée l'exige (loi Hoguet).
    proposes: [{ bien: RANG_BIEN_EN_MANDAT, reaction: 'a_visiter' }],
    valeurs: {
      etape: 'visites',
      origine: 'recommandation',
      types_biens: ['maison'],
      categories_biens: ['ancien', 'neuf'],
      secteurs: ['Villefictive'],
      budget_max: 420000,
      surface_min: 90,
      urgence: 'plus_6_mois',
      financement: 'pret',
      bien_a_vendre: true,
      notes: 'Projet fictif : achète après la vente de son appartement.',
    },
  },
]

/** Nombre de projets acquéreurs du lot fictif. */
export const NOMBRE_PROJETS_ACQUEREURS_FICTIFS = MODELES_PROJETS_ACQUEREURS.length

/**
 * Fabrique un projet acquéreur fictif. Il est créé à l'étape « Sélection » au plus : arriver
 * aux visites demande un bien proposé, ajouté ensuite (voir le lot).
 */
export function projetAcquereurFictif(
  rang: number,
  aujourdhui: string,
  liens: { contactId: string; coAcquereurId: string | null; bienOrigineId: string | null },
): Creation<'projets_acquereurs'> {
  const modele = MODELES_PROJETS_ACQUEREURS[rang % MODELES_PROJETS_ACQUEREURS.length]
  if (modele === undefined) throw new Error('Aucun modèle de projet acquéreur fictif.')
  const { jours, valeurs } = modele
  return {
    ...valeurs,
    etape: valeurs.etape === 'visites' ? 'selection' : valeurs.etape,
    etape_le: ajouterJours(aujourdhui, -jours),
    contact_id: liens.contactId,
    co_acquereur_id: liens.coAcquereurId,
    bien_origine_id: liens.bienOrigineId,
    recue_le:
      valeurs.origine === 'portail' ? new Date(Date.now() - 2 * 3600 * 1000).toISOString() : null,
  }
}

const JEU_PROJETS_ACQUEREURS: JeuFictif = {
  libelle: 'Projets acquéreurs',
  async inserer(client) {
    const fiches = await fichesFictivesRecentes(client, NOMBRE_CONTACTS_FICTIFS)
    if (!fiches.ok) return fiches
    const aujourdhui = dateDuJour()
    for (let rang = 0; rang < NOMBRE_PROJETS_ACQUEREURS_FICTIFS; rang += 1) {
      const modele = MODELES_PROJETS_ACQUEREURS[rang]
      if (modele === undefined) break
      const contactId = fiches.donnees(modele.contact).contactId
      if (contactId === null) return { ok: true, donnees: rang }
      const coAcquereurId = modele.co === null ? null : fiches.donnees(modele.co).contactId
      const bienOrigineId =
        modele.bienOrigine === null ? null : fiches.donnees(modele.bienOrigine).bienId
      const projet = await creer(
        client,
        'projets_acquereurs',
        projetAcquereurFictif(rang, aujourdhui, {
          contactId,
          coAcquereurId: coAcquereurId === contactId ? null : coAcquereurId,
          bienOrigineId,
        }),
      )
      if (!projet.ok) return projet
      const projetId = projet.donnees.id
      for (const propose of modele.proposes) {
        const bienId = fiches.donnees(propose.bien).bienId
        if (bienId === null) continue
        const resultat = await creer(client, 'biens_proposes', {
          projet_acquereur_id: projetId,
          bien_id: bienId,
          propose_le: ajouterJours(aujourdhui, -modele.jours),
          reaction: propose.reaction,
          raison_refus_choix: propose.reaction === 'refuse' ? ['travaux'] : [],
        })
        if (!resultat.ok) return resultat
      }
      if (modele.valeurs.etape === 'visites') {
        const visites = await modifier(client, 'projets_acquereurs', projetId, { etape: 'visites' })
        if (!visites.ok) return visites
        const bienId = fiches.donnees(modele.proposes[0]?.bien ?? 0).bienId
        // Une visite déjà faite, avec son compte rendu, et la suivante planifiée.
        const faite = await creer(client, 'activites', {
          type: 'visite',
          date_activite: ajouterJours(aujourdhui, -2),
          heure: '17:30',
          duree: 45,
          compte_rendu: 'Visite fictive avec son conjoint.',
          visite_points_positifs: 'Lumineux, calme (fictif)',
          visite_points_negatifs_choix: ['travaux', 'bruit'],
          visite_points_negatifs: 'Cuisine à refaire (fictif)',
          visite_interet: 'fort',
          visite_suite: 'contre_visite',
          contact_id: contactId,
          bien_id: bienId,
          projet_acquereur_id: projetId,
        })
        if (!faite.ok) return faite
        const prevue = await creer(client, 'taches', {
          titre: 'Contre-visite (fictive)',
          categorie: 'visite',
          echeance: ajouterJours(aujourdhui, 2),
          heure: '18:00',
          duree: 45,
          contact_id: contactId,
          bien_id: bienId,
          projet_acquereur_id: projetId,
        })
        if (!prevue.ok) return prevue
      } else {
        const tache = await creer(client, 'taches', {
          titre:
            modele.valeurs.etape === 'demande'
              ? 'Qualifier la demande (fictive)'
              : 'Envoyer de nouveaux biens (fictif)',
          categorie: 'relance',
          priorite: modele.valeurs.etape === 'demande' ? 1 : 2,
          echeance: ajouterJours(aujourdhui, rang),
          contact_id: contactId,
          projet_acquereur_id: projetId,
        })
        if (!tache.ok) return tache
      }
    }
    return { ok: true, donnees: NOMBRE_PROJETS_ACQUEREURS_FICTIFS }
  },
}

/**
 * Une journée variée pour l'écran Aujourd'hui : une estimation à l'heure, sans lieu (son
 * adresse vient du bien) ; un rappel à heure fixe (dans l'agenda) ; une relance en retard et
 * une du jour, avec leur motif ; une tâche administrative en retard, sans fiche ; et un
 * vendeur nouveau, sans prochaine action, dont le projet dort depuis 25 jours (deux alertes).
 * `jours` : écart avec aujourd'hui ; `fiche` : rang du contact fictif lié (`null` : le
 * vendeur créé par le lot, `'aucune'` : pas de contact).
 */
const MODELES_JOURNEE: readonly (Omit<Creation<'taches'>, 'echeance'> & {
  jours: number
  fiche: number | null | 'aucune'
  avecBien: boolean
})[] = [
  {
    titre: 'Estimation (fictive)',
    categorie: 'estimation',
    heure: '14:30',
    duree: 90,
    jours: 0,
    fiche: 1,
    avecBien: true,
  },
  {
    titre: 'Rappeler à heure fixe (fictif)',
    categorie: 'relance',
    heure: '11:00',
    duree: 15,
    jours: 0,
    fiche: 2,
    avecBien: false,
  },
  {
    titre: 'Relancer après l’avis de valeur (fictif)',
    categorie: 'relance',
    motif: 'Voulait en parler à ses enfants avant de décider.',
    jours: -6,
    fiche: 3,
    avecBien: false,
  },
  {
    titre: 'Prendre des nouvelles (fictif)',
    categorie: 'relance',
    motif: 'Projet de vente au printemps.',
    jours: 0,
    fiche: 7,
    avecBien: false,
  },
  {
    titre: 'Commander le diagnostic amiante (fictif)',
    categorie: 'administratif',
    jours: -3,
    fiche: 'aucune',
    avecBien: false,
  },
]

/** Lignes ajoutées par le lot « Journée » : un contact, un bien, un projet et les tâches. */
export const NOMBRE_LIGNES_JOURNEE_FICTIVE = 3 + MODELES_JOURNEE.length

/** Depuis combien de jours le projet du lot « Journée » n'a pas bougé. */
export const JOURS_PROJET_ENDORMI_FICTIF = 25

const JEU_JOURNEE: JeuFictif = {
  libelle: 'Journée',
  async inserer(client) {
    const fiches = await fichesFictivesRecentes(client, NOMBRE_CONTACTS_FICTIFS)
    if (!fiches.ok) return fiches
    const aujourdhui = dateDuJour()
    // Le vendeur nouveau, son bien et son projet endormi.
    const vendeur = await creer(client, 'contacts', {
      ...contactFictif(NOMBRE_CONTACTS_FICTIFS),
      roles: ['vendeur'],
      temperature: 'tiede',
    })
    if (!vendeur.ok) return vendeur
    const bien = await creer(client, 'biens', bienFictif(NOMBRE_BIENS_FICTIFS))
    if (!bien.ok) return bien
    const projet = await creer(client, 'projets_vendeurs', {
      contact_id: vendeur.donnees.id,
      bien_id: bien.donnees.id,
      etape: 'decouverte',
      etape_le: ajouterJours(aujourdhui, -JOURS_PROJET_ENDORMI_FICTIF),
      notes: 'Projet fictif endormi : aucune activité depuis des semaines.',
    })
    if (!projet.ok) return projet
    for (const { jours, fiche, avecBien, ...valeurs } of MODELES_JOURNEE) {
      const contactId =
        fiche === 'aucune'
          ? null
          : fiche === null
            ? vendeur.donnees.id
            : (fiches.donnees(fiche).contactId ?? vendeur.donnees.id)
      const tache = await creer(client, 'taches', {
        ...valeurs,
        motif: valeurs.motif ?? 'Tâche fictive, créée pour les essais.',
        echeance: ajouterJours(aujourdhui, jours),
        contact_id: contactId,
        bien_id: avecBien ? bien.donnees.id : null,
      })
      if (!tache.ok) return tache
    }
    return { ok: true, donnees: NOMBRE_LIGNES_JOURNEE_FICTIVE }
  },
}

/**
 * Cas d'essai « Aujourd'hui chargé » : une journée en retard, pour voir comment l'écran
 * Aujourd'hui répartit les tâches. 17 tâches en retard (8 relances, qui vont dans
 * « À rappeler », et 9 autres, qui vont dans le groupe « En retard » du bloc Tâches) et 5 du
 * jour (un rendez-vous à l'heure dans l'agenda, 2 relances, 2 tâches). Six contacts aux
 * rôles variés (vendeurs, acquéreurs, un vendeur-acquéreur, un prospect sans rôle), tous
 * d'accord pour être appelés, et leur dernier échange. Lot à part : il n'est ajouté que par
 * son propre bouton.
 */

/** Les rôles des six contacts du cas d'essai, dans l'ordre. */
const ROLES_AUJOURDHUI_CHARGE: readonly Creation<'contacts'>['roles'][] = [
  ['vendeur'],
  ['vendeur'],
  ['acquereur'],
  ['acquereur'],
  ['vendeur', 'acquereur'],
  [],
]

/** Les six contacts du cas d'essai : des personnes fictives d'accord pour être appelées. */
export function contactsAujourdhuiCharge(): Creation<'contacts'>[] {
  return ROLES_AUJOURDHUI_CHARGE.map((roles, rang) => {
    // Des rangs à part, pour ne pas refaire les personnes des autres lots.
    const personne = personneFictive(100 + rang)
    return {
      type: 'personne',
      civilite: rang % 2 === 0 ? 'mme' : 'm',
      prenom: personne.prenom,
      nom: personne.nom,
      raison_sociale: '',
      telephones: [`+33${personne.telephone.replace(/\s/g, '').slice(1)}`],
      courriels: [personne.courriel],
      adresse: personne.adresse,
      code_postal: personne.codePostal,
      ville: personne.ville,
      notes: "Fiche fictive, créée pour le cas d'essai « Aujourd'hui chargé ».",
      roles,
      etiquettes: ['fictif', 'aujourd’hui chargé'],
      temperature: rang % 2 === 0 ? 'chaud' : 'tiede',
      collecte_origine: 'Coordonnées fictives, inventées pour les essais',
      collecte_date: '2026-05-04',
      accord_appel: 'oui',
      accord_appel_date: '2026-09-15',
      accord_appel_preuve: 'Accord fictif, donné lors d’un échange inventé',
    }
  })
}

/**
 * Les tâches du cas d'essai. `jours` : écart avec aujourd'hui (négatif : en retard) ;
 * `contact` : rang du contact lié, `null` pour aucun.
 */
const MODELES_AUJOURDHUI_CHARGE: readonly (Omit<Creation<'taches'>, 'echeance'> & {
  jours: number
  contact: number | null
})[] = [
  // 8 relances en retard : elles vont dans « À rappeler ».
  {
    titre: 'Relancer après l’avis de valeur',
    categorie: 'relance',
    motif: 'Voulait en parler à ses enfants.',
    jours: -15,
    contact: 0,
  },
  {
    titre: 'Confirmer la seconde visite',
    categorie: 'relance',
    motif: 'Hésite entre deux biens.',
    jours: -8,
    contact: 2,
  },
  {
    titre: 'Proposer le mandat exclusif',
    categorie: 'relance',
    jours: -5,
    contact: 1,
    priorite: 1,
  },
  {
    titre: 'Faire le point sur le financement',
    categorie: 'relance',
    motif: 'Rendez-vous à la banque cette semaine.',
    jours: -3,
    contact: 3,
  },
  { titre: 'Prendre des nouvelles', categorie: 'relance', jours: -2, contact: 5 },
  {
    titre: 'Rappeler pour l’offre',
    categorie: 'relance',
    motif: 'Offre fictive à confirmer.',
    jours: -2,
    contact: 4,
  },
  { titre: 'Envoyer de nouveaux biens', categorie: 'relance', jours: -1, contact: 2 },
  { titre: 'Relancer pour les diagnostics', categorie: 'relance', jours: -1, contact: 0 },
  // 9 autres tâches en retard : groupe « En retard » du bloc Tâches.
  {
    titre: 'Commander le diagnostic amiante',
    categorie: 'administratif',
    jours: -12,
    contact: null,
  },
  { titre: 'Classer les mandats signés', categorie: 'autre', jours: -10, contact: null },
  { titre: 'Boîtage du quartier fictif', categorie: 'prospection', jours: -6, contact: null },
  {
    titre: 'Estimation de la maison',
    categorie: 'estimation',
    jours: -4,
    contact: 1,
    heure: '10:00',
  },
  { titre: 'Envoyer le dossier au notaire', categorie: 'administratif', jours: -3, contact: 4 },
  { titre: 'Mettre à jour l’annonce', categorie: 'autre', jours: -3, contact: 0 },
  { titre: 'Visite du bien fictif', categorie: 'visite', jours: -2, contact: 3, heure: '18:00' },
  {
    titre: 'Rendez-vous resté ouvert',
    categorie: 'rendez_vous',
    jours: -1,
    contact: 5,
    heure: '17:30',
  },
  { titre: 'Facture du photographe', categorie: 'administratif', jours: -1, contact: null },
  // 5 du jour : un rendez-vous à l'heure (agenda), 2 relances, 2 tâches.
  {
    titre: 'Signature du mandat',
    categorie: 'rendez_vous',
    jours: 0,
    contact: 1,
    heure: '14:30',
    duree: 60,
  },
  { titre: 'Rappeler après la visite', categorie: 'relance', jours: 0, contact: 3 },
  { titre: 'Prendre rendez-vous pour l’estimation', categorie: 'relance', jours: 0, contact: 5 },
  { titre: 'Imprimer le compromis type', categorie: 'administratif', jours: 0, contact: null },
  { titre: 'Publier la photo du jour', categorie: 'autre', jours: 0, contact: null },
]

/** Nombre de tâches du cas d'essai. */
export const NOMBRE_TACHES_AUJOURDHUI_CHARGE = MODELES_AUJOURDHUI_CHARGE.length

/** Les tâches du cas d'essai, datées par rapport à `aujourdhui` et liées aux contacts donnés. */
export function tachesAujourdhuiCharge(
  aujourdhui: string,
  contacts: readonly string[],
): Creation<'taches'>[] {
  return MODELES_AUJOURDHUI_CHARGE.map(({ jours, contact, ...valeurs }) => ({
    ...valeurs,
    titre: `${valeurs.titre} (fictif)`,
    motif: valeurs.motif ?? 'Tâche fictive, créée pour les essais.',
    echeance: ajouterJours(aujourdhui, jours),
    contact_id: contact === null ? null : (contacts[contact] ?? null),
  }))
}

/**
 * Le dernier échange avec chaque contact du cas d'essai (le dernier contact n'en a pas) :
 * rendez-vous il y a 8 jours, appel sur messagerie hier, SMS aujourd'hui, visite il y a
 * 20 jours, courriel il y a 3 jours.
 */
export function activitesAujourdhuiCharge(
  aujourdhui: string,
  contacts: readonly string[],
): Creation<'activites'>[] {
  const echanges = [
    { type: 'rendez_vous', jours: -8, resultat: null },
    { type: 'appel', jours: -1, resultat: 'messagerie' },
    { type: 'sms', jours: 0, resultat: null },
    { type: 'visite', jours: -20, resultat: null },
    { type: 'courriel', jours: -3, resultat: null },
  ] as const
  return echanges.flatMap((echange, rang) => {
    const contactId = contacts[rang]
    if (contactId === undefined) return []
    return [
      {
        type: echange.type,
        resultat: echange.resultat,
        date_activite: ajouterJours(aujourdhui, echange.jours),
        heure: '09:30',
        compte_rendu: 'Échange fictif, inventé pour les essais.',
        contact_id: contactId,
      },
    ]
  })
}

/** Lignes ajoutées par le cas d'essai : contacts, tâches et activités. */
export const NOMBRE_LIGNES_AUJOURDHUI_CHARGE =
  ROLES_AUJOURDHUI_CHARGE.length + NOMBRE_TACHES_AUJOURDHUI_CHARGE + 5

export const JEU_AUJOURDHUI_CHARGE: JeuFictif = {
  libelle: "Aujourd'hui chargé",
  async inserer(client) {
    const aujourdhui = dateDuJour()
    const contacts: string[] = []
    for (const contact of contactsAujourdhuiCharge()) {
      const cree = await creer(client, 'contacts', contact)
      if (!cree.ok) return cree
      contacts.push(cree.donnees.id)
    }
    for (const activite of activitesAujourdhuiCharge(aujourdhui, contacts)) {
      const creee = await creer(client, 'activites', activite)
      if (!creee.ok) return creee
    }
    for (const tache of tachesAujourdhuiCharge(aujourdhui, contacts)) {
      const creee = await creer(client, 'taches', tache)
      if (!creee.ok) return creee
    }
    return { ok: true, donnees: NOMBRE_LIGNES_AUJOURDHUI_CHARGE }
  },
}

/**
 * Lot « Zones d'Oullins » : 2 zones dessinées (un petit contour carré chacune) et 8 rues nées
 * des adresses, pour essayer la carte, la liste et la fiche zone. Le lot ne s'ajoute qu'une
 * fois : si les zones fictives sont déjà là, il ne fait rien.
 */
export const NOTE_ZONES_OULLINS =
  'Fiche fictive, créée pour les essais des zones dessinées (Oullins).'

/** Un carré de `cote` degrés autour d'un coin (latitude, longitude), en GeoJSON fermé. */
function carreFictif(latitude: number, longitude: number, cote: number): Json {
  const coins: [number, number][] = [
    [longitude, latitude],
    [longitude + cote, latitude],
    [longitude + cote, latitude + cote],
    [longitude, latitude + cote],
    [longitude, latitude],
  ]
  return { type: 'Polygon', coordinates: [coins] }
}

export const ZONES_FICTIVES_OULLINS = {
  zones: [
    { nom: 'Zone fictive du Centre', contour: carreFictif(45.713, 4.809, 0.006) },
    { nom: 'Zone fictive de la Gare', contour: carreFictif(45.7185, 4.8125, 0.004) },
  ],
  rues: [
    "Rue de l'Exemple",
    'Impasse Fictive',
    'Rue du Moulin Fictif',
    'Rue de la Gare Imaginaire',
    'Avenue du Test',
    'Chemin des Essais',
    'Place de la Démonstration',
    'Rue du Brouillon',
  ] as readonly string[],
}

export const NOMBRE_ZONES_FICTIVES_OULLINS =
  ZONES_FICTIVES_OULLINS.zones.length + ZONES_FICTIVES_OULLINS.rues.length

export const JEU_ZONES_OULLINS: JeuFictif = {
  libelle: "Zones d'Oullins",
  async inserer(client) {
    const deja = await compter(client, 'zones', {
      filtres: [
        { colonne: 'type', genre: 'egal', valeur: 'zone' },
        { colonne: 'notes', genre: 'egal', valeur: NOTE_ZONES_OULLINS },
      ],
    })
    if (!deja.ok) return deja
    if (deja.donnees > 0) return { ok: true, donnees: 0 }
    const base = { commune: 'Oullins', notes: NOTE_ZONES_OULLINS }
    for (const { nom, contour } of ZONES_FICTIVES_OULLINS.zones) {
      const cree = await creer(client, 'zones', { ...base, nom, type: 'zone', contour })
      if (!cree.ok) return cree
    }
    for (const nom of ZONES_FICTIVES_OULLINS.rues) {
      const cree = await creer(client, 'zones', { ...base, nom, type: 'rue' })
      if (!cree.ok) return cree
    }
    return { ok: true, donnees: NOMBRE_ZONES_FICTIVES_OULLINS }
  },
}

/** Lignes ajoutées par le lot « Parcours de projets ». */
export const NOMBRE_LIGNES_PARCOURS_FICTIF = 6

/**
 * Des projets qui ont vécu, pour l'historique que la base note elle-même : un projet de vente
 * passé de Découverte à Estimation puis Suivi, perdu et repris ; un projet d'achat de la même
 * personne, avec un bien « intéressé » puis « refusé ». Tout est daté du jour : l'application
 * ne peut pas écrire l'historique, donc pas l'antidater.
 */
export const JEU_PARCOURS_PROJETS: JeuFictif = {
  libelle: 'Parcours de projets',
  async inserer(client) {
    const aujourdhui = dateDuJour()
    const contact = await creer(client, 'contacts', {
      ...contactFictif(NOMBRE_CONTACTS_FICTIFS + 1),
      roles: ['vendeur', 'acquereur'],
    })
    if (!contact.ok) return contact
    const vendu = await creer(client, 'biens', {
      ...bienFictif(NOMBRE_BIENS_FICTIFS + 1),
      statut: 'en_estimation',
    })
    if (!vendu.ok) return vendu
    const visite = await creer(client, 'biens', {
      ...bienFictif(NOMBRE_BIENS_FICTIFS + 2),
      statut: 'repere',
    })
    if (!visite.ok) return visite

    const vente = await creer(client, 'projets_vendeurs', {
      contact_id: contact.donnees.id,
      bien_id: vendu.donnees.id,
      etape: 'decouverte',
      motif_vente_choix: 'mutation',
      echeance_souhaitee: ajouterJours(aujourdhui, 120),
      prix_espere: 330000,
      notes: 'Projet fictif : son historique montre deux passages, une perte et une reprise.',
    })
    if (!vente.ok) return vente
    const etapes = [
      { etape: 'estimation' },
      {
        etape: 'suivi',
        estimation_basse: 295000,
        estimation_haute: 310000,
        estimation_le: aujourdhui,
        avis_remis_le: aujourdhui,
      },
    ]
    for (const valeurs of etapes) {
      const passage = await modifier(client, 'projets_vendeurs', vente.donnees.id, valeurs)
      if (!passage.ok) return passage
    }
    const perte = await appeler(client, 'sortir_projet_vendeur', {
      p_id: vente.donnees.id,
      p_etat: 'perdu',
      p_motif_perte: 'abandon',
      p_motif_perte_detail: 'Préfère attendre (fictif)',
    })
    if (!perte.ok) return perte
    const reprise = await modifier(client, 'projets_vendeurs', vente.donnees.id, {
      etat: 'actif',
      motif_perte: null,
      motif_perte_detail: '',
    })
    if (!reprise.ok) return reprise

    const achat = await creer(client, 'projets_acquereurs', {
      contact_id: contact.donnees.id,
      etape: 'selection',
      origine: 'recommandation',
      types_biens: ['maison'],
      secteurs: [VILLE_FICTIVE],
      budget_max: 340000,
      financement: 'pret',
      bien_a_vendre: true,
      notes: 'Projet fictif : une réaction qui change.',
    })
    if (!achat.ok) return achat
    const propose = await creer(client, 'biens_proposes', {
      projet_acquereur_id: achat.donnees.id,
      bien_id: visite.donnees.id,
      reaction: 'interesse',
    })
    if (!propose.ok) return propose
    const refus = await modifier(client, 'biens_proposes', propose.donnees.id, {
      reaction: 'refuse',
      raison_refus_choix: ['travaux'],
      raison_refus: 'Toiture à refaire (fictif)',
    })
    if (!refus.ok) return refus
    return { ok: true, donnees: NOMBRE_LIGNES_PARCOURS_FICTIF }
  },
}

/** Lignes ajoutées par le lot « Suivi des dossiers », sans la vente, ouverte par la base. */
export const NOMBRE_LIGNES_SUIVI_FICTIF = 12

/**
 * Lot « Suivi des dossiers » (étape J.3) : de quoi lire un historique de vente, de tâche et de
 * pige. L'offre passe par quatre tours de négociation (étape J.5), l'acte est repoussé deux
 * fois, une tâche trois fois, et une annonce reçoit deux appels sans réponse. Leur historique est daté du jour.
 */
export const JEU_SUIVI_DOSSIERS: JeuFictif = {
  libelle: 'Suivi des dossiers',
  async inserer(client) {
    const aujourdhui = dateDuJour()
    const jour = (ecart: number) => ajouterJours(aujourdhui, ecart)
    const vendeur = await creer(client, 'contacts', {
      ...contactFictif(NOMBRE_CONTACTS_FICTIFS + 2),
      roles: ['vendeur'],
      // La pige n'appelle que les personnes d'accord.
      accord_appel: 'oui',
      accord_appel_date: aujourdhui,
      accord_appel_preuve: 'Accord fictif, donné de vive voix',
      opposition_demarchage: false,
      opposition_demarchage_date: null,
    })
    if (!vendeur.ok) return vendeur
    const acheteur = await creer(client, 'contacts', {
      ...contactFictif(NOMBRE_CONTACTS_FICTIFS + 3),
      roles: ['acquereur'],
    })
    if (!acheteur.ok) return acheteur
    const bien = await creer(client, 'biens', {
      ...bienFictif(NOMBRE_BIENS_FICTIFS + 3),
      statut: 'repere',
    })
    if (!bien.ok) return bien
    const mandat = await creer(client, 'mandats', {
      bien_id: bien.donnees.id,
      type: 'simple',
      numero: `FICTIF-${bien.donnees.id.slice(0, 6).toUpperCase()}`,
      date_signature: jour(-60),
      date_debut: jour(-60),
      duree_mois: 6,
      date_fin: ajouterMois(jour(-60), 6),
      prix_vente: 260000,
      honoraires_montant: 12000,
      honoraires_pourcentage: 4.62,
      notes: 'Mandat fictif, avec une vente en cours.',
    })
    if (!mandat.ok) return mandat

    const achat = await creer(client, 'projets_acquereurs', {
      contact_id: acheteur.donnees.id,
      notes: "Projet fictif : l'acte de sa vente est repoussé deux fois.",
    })
    if (!achat.ok) return achat
    const visite = await creer(client, 'activites', {
      type: 'visite',
      date_activite: jour(-35),
      contact_id: acheteur.donnees.id,
      bien_id: bien.donnees.id,
      projet_acquereur_id: achat.donnees.id,
      compte_rendu: 'Visite fictive, inventée pour les essais.',
    })
    if (!visite.ok) return visite
    const offre = await creer(client, 'offres', {
      projet_acquereur_id: achat.donnees.id,
      bien_id: bien.donnees.id,
      montant: 240000,
      offre_le: jour(-33),
      conditions: 'Sous condition de prêt (fictif).',
    })
    if (!offre.ok) return offre
    const tours = [
      { auteur: 'vendeur', montant: 258000, tour_le: jour(-32) },
      { auteur: 'acquereur', montant: 250000, tour_le: jour(-31) },
      { auteur: 'vendeur', montant: 255000, tour_le: jour(-30) },
    ]
    for (const tour of tours) {
      const note = await creer(client, 'offres_tours', { ...tour, offre_id: offre.donnees.id })
      if (!note.ok) return note
    }
    const acceptee = await appeler(client, 'accepter_offre', {
      p_offre: offre.donnees.id,
      p_accepte_le: jour(-28),
    })
    if (!acceptee.ok) return acceptee
    const vente = acceptee.donnees[0]
    if (vente !== undefined) {
      const etapes = [
        { etape: 'compromis', compromis_le: jour(-20), acte_prevu_le: jour(60) },
        { acte_prevu_le: jour(75) },
        { acte_prevu_le: jour(90) },
      ]
      for (const valeurs of etapes) {
        const suite = await modifier(client, 'transactions', vente.id, valeurs)
        if (!suite.ok) return suite
      }
    }

    const tache = await creer(client, 'taches', {
      titre: 'Relance souvent repoussée',
      motif: 'Tâche fictive, reportée trois fois.',
      categorie: 'relance',
      echeance: jour(-3),
      contact_id: vendeur.donnees.id,
    })
    if (!tache.ok) return tache
    for (const echeance of [aujourdhui, jour(1), jour(2)]) {
      const report = await modifier(client, 'taches', tache.donnees.id, { echeance })
      if (!report.ok) return report
    }

    const annonce = await creer(client, 'annonces_pige', {
      adresse: "9 rue de l'Exemple",
      ville: VILLE_FICTIVE,
      type_bien: 'Maison',
      prix: 275000,
      contact_id: vendeur.donnees.id,
      notes: 'Annonce fictive, créée pour les essais.',
    })
    if (!annonce.ok) return annonce
    for (let appel = 0; appel < 2; appel += 1) {
      const note = await appeler(client, 'pige_noter_appel', {
        p_annonce: annonce.donnees.id,
        p_reponse: 'sans_reponse',
        p_rappel_le: jour(2),
      })
      if (!note.ok) return note
    }
    return { ok: true, donnees: NOMBRE_LIGNES_SUIVI_FICTIF }
  },
}

/** Les lots disponibles. Chaque étape qui crée une table y ajoute le sien. */
export const JEUX_FICTIFS: readonly JeuFictif[] = [
  JEU_CONTACTS,
  JEU_BIENS,
  JEU_MANDATS,
  JEU_TACHES,
  JEU_ACTIVITES,
  JEU_PROJETS_VENDEURS,
  JEU_PROJETS_ACQUEREURS,
  JEU_JOURNEE,
  JEU_PARCOURS_PROJETS,
  JEU_SUIVI_DOSSIERS,
  JEU_ZONES_OULLINS,
]

export type BilanFictif = { ok: true; lignes: number } | { ok: false; message: string }

/**
 * Insère les lots de données fictives. Refuse d'agir ailleurs que sur le projet de test :
 * c'est le seul passage par lequel des données fictives entrent dans la base.
 */
export async function insererDonneesFictives(
  client: SupabaseClient,
  environnement: Environnement,
  jeux: readonly JeuFictif[] = JEUX_FICTIFS,
): Promise<BilanFictif> {
  if (environnement !== 'test') {
    return {
      ok: false,
      message: 'Les données fictives ne peuvent être ajoutées que sur le projet de test.',
    }
  }
  let lignes = 0
  for (const jeu of jeux) {
    const resultat = await jeu.inserer(client)
    if (!resultat.ok) {
      return { ok: false, message: `${jeu.libelle} : ${resultat.erreur.message}` }
    }
    lignes += resultat.donnees
  }
  return { ok: true, lignes }
}
