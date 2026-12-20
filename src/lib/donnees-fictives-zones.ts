import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, dateDuJour } from './dates'
import { creer, listerPage, modifier, type Creation } from './donnees'
import type { JeuFictif } from './donnees-fictives'

/**
 * Lot « Zones » des données fictives : le même jeu que `supabase/tests/zones-fictives-oullins.sql`,
 * pour essayer les zones dessinées (tracé, reprise, campagnes) depuis le bouton « Données
 * fictives » de Réglages. Tout est inventé : voies imaginaires, personnes factices, téléphones de
 * la tranche réservée aux fictions (06 39 98), courriels en « .invalid ». Seuls la commune
 * (Oullins, 69600) et les points de la carte sont réels ; aucune adresse n'est envoyée au service
 * d'adresses (les biens arrivent déjà placés).
 *
 * Le lot ne s'ajoute qu'une fois : un second appui ne change rien (les rues, elles, n'existent
 * qu'une fois par commune). Pour le retirer, « Vider le projet de test… » efface tout, ou le bloc
 * « RETRAIT » du script SQL n'efface que lui.
 */

export const MARQUE_BIEN_ZONES = 'Bien fictif, créé pour les essais des zones dessinées (Oullins).'
export const NOTE_ZONES = 'Fiche fictive, créée pour les essais des zones dessinées (Oullins).'
const COMMUNE = 'Oullins'
const CODE_POSTAL = '69600'

type SourcePosition = 'numero' | 'rue' | 'manuelle' | 'commune'

export type BienZones = {
  adresse: string
  type: 'appartement' | 'maison' | 'commerce' | 'terrain'
  statut: 'repere' | 'en_estimation' | 'en_mandat' | 'en_veille' | 'sous_offre'
  prix: number | null
  surface: number | null
  pieces: number | null
  /** Vide : bien sans position. */
  position: { latitude: number; longitude: number; source: SourcePosition } | null
  groupe: 'six' | 'deux' | 'isole' | 'commune' | 'sans_position'
}

function placer(
  latitude: number,
  longitude: number,
  source: SourcePosition = 'numero',
): NonNullable<BienZones['position']> {
  return { latitude, longitude, source }
}

/** Les 17 biens : un groupe de 6 proches (un tous les 12 m environ), un groupe de 2, etc. */
export const BIENS_ZONES: readonly BienZones[] = [
  {
    adresse: "2 rue de l'Exemple",
    type: 'appartement',
    statut: 'repere',
    prix: 195000,
    surface: 58,
    pieces: 3,
    position: placer(45.716, 4.804),
    groupe: 'six',
  },
  {
    adresse: "4 rue de l'Exemple",
    type: 'appartement',
    statut: 'en_estimation',
    prix: 210000,
    surface: 64,
    pieces: 3,
    position: placer(45.7161, 4.80412),
    groupe: 'six',
  },
  {
    adresse: "6 rue de l'Exemple",
    type: 'maison',
    statut: 'en_mandat',
    prix: 345000,
    surface: 110,
    pieces: 5,
    position: placer(45.7162, 4.804),
    groupe: 'six',
  },
  {
    adresse: "8 rue de l'Exemple",
    type: 'appartement',
    statut: 'repere',
    prix: 168000,
    surface: 44,
    pieces: 2,
    position: placer(45.7163, 4.80412),
    groupe: 'six',
  },
  {
    adresse: "10 rue de l'Exemple",
    type: 'maison',
    statut: 'en_veille',
    prix: null,
    surface: 95,
    pieces: 4,
    position: placer(45.7164, 4.804),
    groupe: 'six',
  },
  {
    adresse: "1 rue de l'Exemple",
    type: 'appartement',
    statut: 'repere',
    prix: 152000,
    surface: 41,
    pieces: 2,
    position: placer(45.71605, 4.80385),
    groupe: 'six',
  },
  {
    adresse: '3 avenue du Test',
    type: 'appartement',
    statut: 'repere',
    prix: 229000,
    surface: 72,
    pieces: 4,
    position: placer(45.7125, 4.815),
    groupe: 'deux',
  },
  {
    adresse: '5 avenue du Test',
    type: 'appartement',
    statut: 'sous_offre',
    prix: 238000,
    surface: 75,
    pieces: 4,
    position: placer(45.7126, 4.81512),
    groupe: 'deux',
  },
  {
    adresse: '12 rue du Moulin Fictif',
    type: 'maison',
    statut: 'repere',
    prix: 410000,
    surface: 140,
    pieces: 6,
    position: placer(45.7185, 4.812, 'rue'),
    groupe: 'isole',
  },
  {
    adresse: '30 rue du Moulin Fictif',
    type: 'appartement',
    statut: 'repere',
    prix: 187000,
    surface: 52,
    pieces: 3,
    position: placer(45.719, 4.8131),
    groupe: 'isole',
  },
  {
    adresse: '7 rue de la Gare Imaginaire',
    type: 'commerce',
    statut: 'repere',
    prix: 260000,
    surface: 85,
    pieces: null,
    position: placer(45.71, 4.813),
    groupe: 'isole',
  },
  {
    adresse: '15 chemin des Essais',
    type: 'terrain',
    statut: 'repere',
    prix: 120000,
    surface: null,
    pieces: null,
    position: placer(45.709, 4.802, 'manuelle'),
    groupe: 'isole',
  },
  // Position approximative : le centre de la commune (décision D11 : hors de toute zone dessinée).
  {
    adresse: '1 place de la Démonstration',
    type: 'appartement',
    statut: 'repere',
    prix: 175000,
    surface: 50,
    pieces: 2,
    position: placer(45.7143, 4.8095, 'commune'),
    groupe: 'commune',
  },
  {
    adresse: '9 rue du Brouillon',
    type: 'maison',
    statut: 'repere',
    prix: 298000,
    surface: 98,
    pieces: 4,
    position: placer(45.7143, 4.8095, 'commune'),
    groupe: 'commune',
  },
  // Sans position : absents de la carte.
  {
    adresse: "14 rue de l'Exemple",
    type: 'appartement',
    statut: 'repere',
    prix: 205000,
    surface: 61,
    pieces: 3,
    position: null,
    groupe: 'sans_position',
  },
  {
    adresse: '7 impasse Fictive',
    type: 'maison',
    statut: 'en_estimation',
    prix: 330000,
    surface: 120,
    pieces: 5,
    position: null,
    groupe: 'sans_position',
  },
  {
    adresse: '22 rue de la Gare Imaginaire',
    type: 'appartement',
    statut: 'repere',
    prix: 143000,
    surface: 38,
    pieces: 2,
    position: null,
    groupe: 'sans_position',
  },
]

/** Fabrique un bien du lot, prêt à être enregistré (les colonnes de rue sont tirées par la base). */
export function bienZonesFictif(bien: BienZones): Creation<'biens'> {
  return {
    adresse: bien.adresse,
    code_postal: CODE_POSTAL,
    ville: COMMUNE,
    type: bien.type,
    categorie: bien.type === 'terrain' ? null : 'ancien',
    statut: bien.statut,
    prix: bien.prix,
    surface: bien.surface,
    pieces: bien.pieces,
    description: MARQUE_BIEN_ZONES,
    latitude: bien.position?.latitude ?? null,
    longitude: bien.position?.longitude ?? null,
    position_source: bien.position?.source ?? null,
  }
}

/** Zones créées à la main par le lot : 2 secteurs, 3 quartiers rangés dedans. */
export const SECTEURS_ZONES = ['Secteur fictif Nord', 'Secteur fictif Sud'] as const
export const QUARTIERS_ZONES = [
  { nom: 'Quartier fictif des Lilas', secteur: 0 },
  { nom: 'Quartier fictif du Moulin', secteur: 0 },
  { nom: 'Quartier fictif de la Gare', secteur: 1 },
] as const

/**
 * Rangement des rues (une rue naît avec le premier bien de sa voie) : l'adresse d'un bien de la
 * rue, et la zone qui la contient. Deux rues (place de la Démonstration, rue du Brouillon) restent
 * sans parent.
 */
export const RANGEMENT_RUES: readonly {
  adresse: string
  parent: { genre: 'quartier' | 'secteur'; rang: number }
}[] = [
  { adresse: "2 rue de l'Exemple", parent: { genre: 'quartier', rang: 0 } },
  { adresse: '7 impasse Fictive', parent: { genre: 'quartier', rang: 0 } },
  { adresse: '12 rue du Moulin Fictif', parent: { genre: 'quartier', rang: 1 } },
  { adresse: '7 rue de la Gare Imaginaire', parent: { genre: 'quartier', rang: 2 } },
  { adresse: '3 avenue du Test', parent: { genre: 'secteur', rang: 0 } },
  { adresse: '15 chemin des Essais', parent: { genre: 'secteur', rang: 1 } },
]

export type ZoneCible =
  { genre: 'secteur' | 'quartier'; rang: number } | { genre: 'rue'; adresse: string } | null

export type CampagneZones = {
  nom: string
  type: 'boitage' | 'porte_a_porte' | 'appels' | 'pige'
  zone: ZoneCible
  /** Jours avant aujourd'hui. */
  debut: number
  fin: number | null
  support?: string
  exemplaires?: number
  objectif?: string
}

/** Les 6 campagnes : un quartier, une rue, un secteur, un quartier, un secteur et aucune zone. */
export const CAMPAGNES_ZONES: readonly CampagneZones[] = [
  {
    nom: 'Boîtage fictif - Quartier des Lilas',
    type: 'boitage',
    zone: { genre: 'quartier', rang: 0 },
    debut: 45,
    fin: 45,
    support: 'Flyer fictif « Estimation offerte »',
    exemplaires: 400,
    objectif: '5 appels en retour',
  },
  {
    nom: "Porte-à-porte fictif - rue de l'Exemple",
    type: 'porte_a_porte',
    zone: { genre: 'rue', adresse: "2 rue de l'Exemple" },
    debut: 10,
    fin: null,
    objectif: 'Voir les 6 immeubles du groupe',
  },
  {
    nom: 'Boîtage fictif - Secteur Nord',
    type: 'boitage',
    zone: { genre: 'secteur', rang: 0 },
    debut: 20,
    fin: 20,
    support: 'Lettre fictive « Votre quartier se vend »',
    exemplaires: 1200,
  },
  {
    nom: 'Appels fictifs - Quartier de la Gare',
    type: 'appels',
    zone: { genre: 'quartier', rang: 2 },
    debut: 5,
    fin: null,
    objectif: '20 appels de qualification',
  },
  {
    nom: 'Pige fictive - Secteur Sud',
    type: 'pige',
    zone: { genre: 'secteur', rang: 1 },
    debut: 30,
    fin: null,
  },
  {
    nom: 'Boîtage fictif sans zone',
    type: 'boitage',
    zone: null,
    debut: 60,
    fin: null,
    support: 'Carte fictive',
    exemplaires: 300,
  },
]

/** Les 2 annonces de pige, rattachées à la campagne de pige. */
export const ANNONCES_PIGE_ZONES: readonly {
  adresse: string
  zone: ZoneCible
  typeBien: string
  prix: number
  lien: string
}[] = [
  {
    adresse: '18 chemin des Essais',
    zone: null,
    typeBien: 'Maison',
    prix: 365000,
    lien: 'https://exemple.invalid/annonce-fictive-1',
  },
  {
    adresse: '',
    zone: { genre: 'quartier', rang: 2 },
    typeBien: 'Appartement',
    prix: 189000,
    lien: 'https://exemple.invalid/annonce-fictive-2',
  },
]

export type ContactZones = {
  civilite: 'mme' | 'm'
  prenom: string
  nom: string
  /** Nom sans accent, pour le courriel. */
  nomSimple: string
  /** Fin du numéro, sous 06 39 98. */
  fin: string
  adresse: string
  roles: readonly ('vendeur' | 'acquereur')[]
  source: 'boitage' | 'porte_a_porte' | 'demande_entrante' | 'sphere_personnelle'
  temperature: 'chaud' | 'tiede' | 'froid' | 'veille'
  /** Rang de la campagne d'où vient le contact, dans `CAMPAGNES_ZONES`. */
  campagne: number | null
  accord: 'inconnu' | 'oui' | 'non'
  opposition: boolean
  client: boolean
  /** Adresse du bien dont il est propriétaire. */
  bien: string | null
}

/** Les 9 contacts : propriétaires et retours de campagne, avec des consentements variés. */
export const CONTACTS_ZONES: readonly ContactZones[] = [
  {
    civilite: 'mme',
    prenom: 'Camille',
    nom: 'Fictif',
    nomSimple: 'fictif',
    fin: '0101',
    adresse: "2 rue de l'Exemple",
    roles: ['vendeur'],
    source: 'boitage',
    temperature: 'chaud',
    campagne: 0,
    accord: 'inconnu',
    opposition: false,
    client: false,
    bien: "2 rue de l'Exemple",
  },
  {
    civilite: 'm',
    prenom: 'Dominique',
    nom: 'Exemple',
    nomSimple: 'exemple',
    fin: '0102',
    adresse: "4 rue de l'Exemple",
    roles: ['vendeur'],
    source: 'porte_a_porte',
    temperature: 'tiede',
    campagne: 1,
    accord: 'oui',
    opposition: false,
    client: false,
    bien: "4 rue de l'Exemple",
  },
  {
    civilite: 'mme',
    prenom: 'Claude',
    nom: 'Factice',
    nomSimple: 'factice',
    fin: '0103',
    adresse: "8 rue de l'Exemple",
    roles: ['vendeur'],
    source: 'porte_a_porte',
    temperature: 'froid',
    campagne: 1,
    accord: 'non',
    opposition: false,
    client: false,
    bien: "8 rue de l'Exemple",
  },
  {
    civilite: 'm',
    prenom: 'Sacha',
    nom: 'Inventé',
    nomSimple: 'invente',
    fin: '0104',
    adresse: "1 rue de l'Exemple",
    roles: ['vendeur', 'acquereur'],
    source: 'boitage',
    temperature: 'tiede',
    campagne: 0,
    accord: 'inconnu',
    opposition: false,
    client: false,
    bien: "1 rue de l'Exemple",
  },
  {
    civilite: 'mme',
    prenom: 'Alix',
    nom: 'Spécimen',
    nomSimple: 'specimen',
    fin: '0105',
    adresse: '3 avenue du Test',
    roles: ['vendeur'],
    source: 'boitage',
    temperature: 'chaud',
    campagne: 2,
    accord: 'inconnu',
    opposition: false,
    client: false,
    bien: '3 avenue du Test',
  },
  {
    civilite: 'm',
    prenom: 'Maxence',
    nom: 'Postiche',
    nomSimple: 'postiche',
    fin: '0106',
    adresse: '5 avenue du Test',
    roles: ['vendeur'],
    source: 'boitage',
    temperature: 'veille',
    campagne: 2,
    accord: 'inconnu',
    opposition: true,
    client: false,
    bien: '5 avenue du Test',
  },
  {
    civilite: 'mme',
    prenom: 'Lou',
    nom: 'Imaginaire',
    nomSimple: 'imaginaire',
    fin: '0107',
    adresse: '1 place de la Démonstration',
    roles: ['vendeur'],
    source: 'boitage',
    temperature: 'tiede',
    campagne: 5,
    accord: 'inconnu',
    opposition: false,
    client: true,
    bien: '1 place de la Démonstration',
  },
  {
    civilite: 'm',
    prenom: 'Morgan',
    nom: 'Fictif',
    nomSimple: 'fictif',
    fin: '0108',
    adresse: '7 rue de la Gare Imaginaire',
    roles: ['vendeur'],
    source: 'demande_entrante',
    temperature: 'chaud',
    campagne: 3,
    accord: 'inconnu',
    opposition: false,
    client: false,
    bien: '7 rue de la Gare Imaginaire',
  },
  {
    civilite: 'mme',
    prenom: 'Camille',
    nom: 'Exemple',
    nomSimple: 'exemple',
    fin: '0109',
    adresse: '3 impasse Fictive',
    roles: ['acquereur'],
    source: 'sphere_personnelle',
    temperature: 'tiede',
    campagne: null,
    accord: 'inconnu',
    opposition: false,
    client: false,
    bien: null,
  },
]

/** Lien supplémentaire : Dominique Exemple possède aussi le 6 rue de l'Exemple. */
export const PROPRIETAIRES_SUPPLEMENTAIRES: readonly {
  adresse: string
  prenom: string
  nom: string
}[] = [{ adresse: "6 rue de l'Exemple", prenom: 'Dominique', nom: 'Exemple' }]

/** Fabrique un contact du lot, prêt à être enregistré, avec sa campagne d'origine. */
export function contactZonesFictif(
  contact: ContactZones,
  aujourdhui: string,
  campagneId: string | null,
): Creation<'contacts'> {
  return {
    type: 'personne',
    civilite: contact.civilite,
    prenom: contact.prenom,
    nom: contact.nom,
    // Format d'enregistrement : international, sans espace (tranche 06 39 98).
    telephones: [`+3363998${contact.fin}`],
    courriels: [`${contact.prenom.toLowerCase()}.${contact.nomSimple}@exemple.invalid`],
    adresse: contact.adresse,
    code_postal: CODE_POSTAL,
    ville: COMMUNE,
    notes: NOTE_ZONES,
    roles: [...contact.roles],
    etiquettes: ['fictif', 'essai zones'],
    source: contact.source,
    source_detail: 'Origine fictive',
    temperature: contact.temperature,
    campagne_id: campagneId,
    accord_appel: contact.accord,
    accord_appel_date: contact.accord === 'oui' ? ajouterJours(aujourdhui, -3) : null,
    accord_appel_preuve: contact.accord === 'oui' ? 'Accord fictif donné au téléphone' : '',
    opposition_demarchage: contact.opposition,
    opposition_demarchage_date: contact.opposition ? ajouterJours(aujourdhui, -2) : null,
    client_existant: contact.client,
  }
}

/** Les 3 échanges de porte-à-porte, `jours` avant aujourd'hui. */
export const ECHANGES_ZONES: readonly { adresse: string; jours: number }[] = [
  { adresse: "2 rue de l'Exemple", jours: 9 },
  { adresse: "6 rue de l'Exemple", jours: 8 },
  { adresse: '3 avenue du Test', jours: 25 },
]

/** Nombre de lignes créées par le lot : 5 zones, 8 rues, 17 biens, 6 campagnes, etc. */
const RUES_ZONES = new Set(BIENS_ZONES.map((bien) => bien.adresse.replace(/^\d+\s+/, '')))
export const NOMBRE_LIGNES_ZONES_FICTIVES =
  SECTEURS_ZONES.length +
  QUARTIERS_ZONES.length +
  RUES_ZONES.size +
  BIENS_ZONES.length +
  CAMPAGNES_ZONES.length +
  ANNONCES_PIGE_ZONES.length +
  CONTACTS_ZONES.length +
  CONTACTS_ZONES.filter((c) => c.bien !== null).length +
  PROPRIETAIRES_SUPPLEMENTAIRES.length +
  ECHANGES_ZONES.length

export const JEU_ZONES: JeuFictif = {
  libelle: 'Zones',
  async inserer(client: SupabaseClient) {
    // Déjà chargé : un second appui ne change rien.
    const existant = await listerPage(client, 'biens', {
      filtres: [{ colonne: 'description', genre: 'egal', valeur: MARQUE_BIEN_ZONES }],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: 1,
    })
    if (!existant.ok) return existant
    if (existant.donnees.lignes.length > 0) return { ok: true, donnees: 0 }

    const aujourdhui = dateDuJour()

    // Secteurs, puis quartiers rangés dedans.
    const secteurs: string[] = []
    for (const nom of SECTEURS_ZONES) {
      const cree = await creer(client, 'zones', {
        nom,
        type: 'secteur',
        commune: COMMUNE,
        notes: NOTE_ZONES,
      })
      if (!cree.ok) return cree
      secteurs.push(cree.donnees.id)
    }
    const quartiers: string[] = []
    for (const quartier of QUARTIERS_ZONES) {
      const cree = await creer(client, 'zones', {
        nom: quartier.nom,
        type: 'quartier',
        parent_id: secteurs[quartier.secteur] ?? null,
        commune: COMMUNE,
        notes: NOTE_ZONES,
      })
      if (!cree.ok) return cree
      quartiers.push(cree.donnees.id)
    }
    const zoneDe = (cible: ZoneCible, rues: Map<string, string>): string | null => {
      if (cible === null) return null
      if (cible.genre === 'rue') return rues.get(cible.adresse) ?? null
      return (cible.genre === 'secteur' ? secteurs : quartiers)[cible.rang] ?? null
    }

    // Biens : la base crée leur rue. On retient l'identifiant du bien et celui de sa rue.
    const biens = new Map<string, string>()
    const rues = new Map<string, string>()
    for (const bien of BIENS_ZONES) {
      const cree = await creer(client, 'biens', bienZonesFictif(bien))
      if (!cree.ok) return cree
      biens.set(bien.adresse, cree.donnees.id)
      if (cree.donnees.zone_id !== null) {
        rues.set(bien.adresse, cree.donnees.zone_id)
      }
    }

    // Rangement des rues : deux restent sans parent.
    for (const rangement of RANGEMENT_RUES) {
      const rue = rues.get(rangement.adresse)
      const parent = (rangement.parent.genre === 'quartier' ? quartiers : secteurs)[
        rangement.parent.rang
      ]
      if (rue === undefined || parent === undefined) continue
      const rangee = await modifier(client, 'zones', rue, { parent_id: parent })
      if (!rangee.ok) return rangee
    }

    // Campagnes.
    const campagnes: string[] = []
    for (const campagne of CAMPAGNES_ZONES) {
      const cree = await creer(client, 'campagnes', {
        nom: campagne.nom,
        type: campagne.type,
        zone_id: zoneDe(campagne.zone, rues),
        date_debut: ajouterJours(aujourdhui, -campagne.debut),
        date_fin: campagne.fin === null ? null : ajouterJours(aujourdhui, -campagne.fin),
        support: campagne.support ?? '',
        exemplaires: campagne.exemplaires ?? null,
        objectif: campagne.objectif ?? '',
        notes: NOTE_ZONES,
      })
      if (!cree.ok) return cree
      campagnes.push(cree.donnees.id)
    }
    const campagnePige = campagnes[CAMPAGNES_ZONES.findIndex((c) => c.type === 'pige')] ?? null
    for (const annonce of ANNONCES_PIGE_ZONES) {
      const cree = await creer(client, 'annonces_pige', {
        campagne_id: campagnePige,
        adresse: annonce.adresse,
        ville: COMMUNE,
        zone_id: zoneDe(annonce.zone, rues),
        type_bien: annonce.typeBien,
        prix: annonce.prix,
        lien: annonce.lien,
        notes: NOTE_ZONES,
      })
      if (!cree.ok) return cree
    }

    // Contacts et leurs biens.
    const contacts = new Map<string, string>()
    for (const contact of CONTACTS_ZONES) {
      const campagneId = contact.campagne === null ? null : (campagnes[contact.campagne] ?? null)
      const cree = await creer(
        client,
        'contacts',
        contactZonesFictif(contact, aujourdhui, campagneId),
      )
      if (!cree.ok) return cree
      contacts.set(`${contact.prenom} ${contact.nom}`, cree.donnees.id)
      const bienId = contact.bien === null ? undefined : biens.get(contact.bien)
      if (bienId !== undefined) {
        const lien = await creer(client, 'biens_proprietaires', {
          bien_id: bienId,
          contact_id: cree.donnees.id,
        })
        if (!lien.ok) return lien
      }
    }
    for (const supplement of PROPRIETAIRES_SUPPLEMENTAIRES) {
      const bienId = biens.get(supplement.adresse)
      const contactId = contacts.get(`${supplement.prenom} ${supplement.nom}`)
      if (bienId === undefined || contactId === undefined) continue
      const lien = await creer(client, 'biens_proprietaires', {
        bien_id: bienId,
        contact_id: contactId,
      })
      if (!lien.ok) return lien
    }

    // Échanges.
    for (const echange of ECHANGES_ZONES) {
      const cree = await creer(client, 'activites', {
        type: 'porte_a_porte',
        compte_rendu: 'Échange fictif, créé pour les essais des zones dessinées.',
        date_activite: ajouterJours(aujourdhui, -echange.jours),
        heure: '10:30',
        bien_id: biens.get(echange.adresse) ?? null,
      })
      if (!cree.ok) return cree
    }

    return { ok: true, donnees: NOMBRE_LIGNES_ZONES_FICTIVES }
  },
}
