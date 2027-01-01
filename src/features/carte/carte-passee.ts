import { ajouterMois, dateDuJour, formaterDate, formaterJourMois } from '../../lib/dates'
import type { Ligne } from '../../lib/donnees'
import type { Json } from '../../lib/types-base'
import { statutAffiche } from '../biens/biens'
import type { LigneHistorique } from '../historique/historique'
import { sensDuChangement, type ChangementContour } from '../zones/progression'
import { categorieBien, libelleCategorie, type PointCarte } from './carte'

/**
 * La carte du secteur à une date passée (étape J.11, ligne 8 de docs/historique.md). Tout est
 * lu une seule fois (`lecture-passe.ts`) et rangé par bien (`preparerPasse`) ; chaque pas du
 * curseur n'est plus qu'un calcul (`pointsAuJour`). Fonctions pures.
 *
 * Les règles de `carte_biens` (migrations 0042 et 0049) sont reprises telles quelles, à la date
 * demandée : pour aujourd'hui, le résultat est celui de la base.
 */

// ---------------------------------------------------------------------------
// Les dates du curseur
// ---------------------------------------------------------------------------

/** Du début de l'historique à aujourd'hui, en passant par chaque fin de mois. */
export function datesCarte(debut: string, aujourdhui: string): string[] {
  const dates = [debut]
  for (let rang = 1; ; rang += 1) {
    const moisSuivant = ajouterMois(`${debut.slice(0, 7)}-01`, rang)
    const fin = new Date(Date.parse(`${moisSuivant}T00:00:00Z`) - 86_400_000)
      .toISOString()
      .slice(0, 10)
    if (fin >= aujourdhui) break
    if (fin > debut) dates.push(fin)
  }
  if (aujourdhui > debut) dates.push(aujourdhui)
  return dates
}

// ---------------------------------------------------------------------------
// Ce qui est lu
// ---------------------------------------------------------------------------

export type BienConnu = Pick<
  Ligne<'biens'>,
  | 'id'
  | 'created_at'
  | 'archived_at'
  | 'latitude'
  | 'longitude'
  | 'statut'
  | 'type'
  | 'zone_id'
  | 'adresse_numero'
  | 'adresse_suffixe'
  | 'position_source'
>

export type LienProprietaire = Pick<
  Ligne<'biens_proprietaires'>,
  'bien_id' | 'contact_id' | 'created_at' | 'archived_at'
>

/** Une activité du journal, sauf les notes : une note n'est pas un échange. */
export type EchangeConnu = Pick<
  Ligne<'activites'>,
  | 'bien_id'
  | 'contact_id'
  | 'zone_id'
  | 'type'
  | 'porte_numero'
  | 'porte_resultat'
  | 'date_activite'
>

export type LigneChangement = Pick<
  LigneHistorique,
  'objet_id' | 'champ' | 'ancienne' | 'change_le' | 'jour'
> & { nouvelle: Json }

export type LecturePasse = {
  /** Tous les biens, archivés compris, tels qu'ils sont aujourd'hui. */
  biens: readonly BienConnu[]
  /** Leurs changements de statut et d'archivage (sans les valeurs de départ). */
  changementsBiens: readonly LigneChangement[]
  liens: readonly LienProprietaire[]
  echanges: readonly EchangeConnu[]
  /** Les contacts en température « Veille » aujourd'hui, et les entrées et sorties de « Veille ». */
  contactsEnVeille: readonly string[]
  changementsVeille: readonly LigneChangement[]
  contactsArchives: readonly string[]
  changementsArchivage: readonly LigneChangement[]
}

// ---------------------------------------------------------------------------
// Une valeur à une date
// ---------------------------------------------------------------------------

export type Changement<V> = { jour: string; avant: V; apres: V }

/**
 * La valeur à la fin d'un jour, d'après ses changements (du plus ancien au plus récent) et sa
 * valeur d'aujourd'hui. Avant le premier changement : ce qu'elle valait avant lui.
 */
export function valeurAuJour<V>(
  changements: readonly Changement<V>[],
  jour: string,
  actuelle: V,
): V {
  let valeur = changements[0] === undefined ? actuelle : changements[0].avant
  for (const changement of changements) {
    if (changement.jour > jour) break
    valeur = changement.apres
  }
  return valeur
}

// ---------------------------------------------------------------------------
// Ranger par bien
// ---------------------------------------------------------------------------

type Proprietaire = {
  depuis: string
  jusqua: string | null
  /** Jours de ses échanges, du plus ancien au plus récent. */
  echanges: readonly string[]
  enVeille: boolean
  veille: readonly Changement<boolean>[]
  archive: boolean
  archivages: readonly Changement<boolean>[]
}

type BienSuivi = {
  /** Le point, sans ce qui dépend de la date. */
  base: Omit<PointCarte, 'statut' | 'dernierEchange' | 'proprietaireVeille' | 'categorie'>
  cree: string
  statut: string
  statuts: readonly Changement<string>[]
  archive: boolean
  archivages: readonly Changement<boolean>[]
  /** Échanges sur le bien lui-même ou à sa porte. */
  echanges: readonly string[]
  proprietaires: readonly Proprietaire[]
}

/** Tout ce que l'on sait des biens, prêt pour n'importe quelle date. */
export type Passe = { readonly suivis: readonly BienSuivi[] }

const AUCUN: readonly never[] = []

function ajouter<V>(liste: Map<string, V[]>, cle: string, valeur: V) {
  const connus = liste.get(cle)
  if (connus === undefined) liste.set(cle, [valeur])
  else connus.push(valeur)
}

/** Les changements de chaque fiche, dans l'ordre où ils ont eu lieu. */
function parObjet<V>(
  lignes: readonly LigneChangement[],
  champ: string,
  lire: (valeur: Json) => V,
): Map<string, Changement<V>[]> {
  const rangees = lignes
    .filter((ligne) => ligne.champ === champ)
    .sort((a, b) => (a.change_le < b.change_le ? -1 : a.change_le > b.change_le ? 1 : 0))
  const changements = new Map<string, Changement<V>[]>()
  for (const { objet_id, ancienne, nouvelle, jour } of rangees) {
    ajouter(changements, objet_id, { jour, avant: lire(ancienne), apres: lire(nouvelle) })
  }
  return changements
}

const estArchive = (valeur: Json) => valeur !== null
const estVeille = (valeur: Json) => valeur === 'veille'
const lireStatut = (valeur: Json) => (typeof valeur === 'string' ? valeur : 'repere')
const jourDe = (moment: string) => dateDuJour(new Date(moment))

/** La porte d'un bien dans sa rue, comme la base la compare : « 12 Bis » et « 12bis ». */
const clePorte = (rue: string, porte: string) =>
  `${rue}/${porte.replaceAll(' ', '').toLocaleLowerCase('fr')}`

/** Comme `carte_biens` : six décimales, soit dix centimètres. */
const arrondi = (degres: number) => Math.round(degres * 1e6) / 1e6

export function preparerPasse(lecture: LecturePasse): Passe {
  const statuts = parObjet(lecture.changementsBiens, 'statut', lireStatut)
  const archivages = parObjet(lecture.changementsBiens, 'archived_at', estArchive)
  const veilles = parObjet(lecture.changementsVeille, 'temperature', estVeille)
  const archivagesContacts = parObjet(lecture.changementsArchivage, 'archived_at', estArchive)
  const enVeille = new Set(lecture.contactsEnVeille)
  const contactsArchives = new Set(lecture.contactsArchives)

  const duBien = new Map<string, string[]>()
  const duContact = new Map<string, string[]>()
  const deLaPorte = new Map<string, string[]>()
  const echanges = [...lecture.echanges].sort((a, b) =>
    a.date_activite < b.date_activite ? -1 : a.date_activite > b.date_activite ? 1 : 0,
  )
  for (const echange of echanges) {
    const jour = echange.date_activite
    if (echange.bien_id !== null) ajouter(duBien, echange.bien_id, jour)
    if (echange.contact_id !== null) ajouter(duContact, echange.contact_id, jour)
    if (
      echange.type === 'porte_a_porte' &&
      echange.zone_id !== null &&
      echange.porte_numero !== '' &&
      echange.porte_resultat !== 'absent'
    ) {
      ajouter(deLaPorte, clePorte(echange.zone_id, echange.porte_numero), jour)
    }
  }

  const proprietaires = new Map<string, Proprietaire[]>()
  for (const lien of lecture.liens) {
    const contact = lien.contact_id
    ajouter(proprietaires, lien.bien_id, {
      depuis: jourDe(lien.created_at),
      jusqua: lien.archived_at === null ? null : jourDe(lien.archived_at),
      echanges: duContact.get(contact) ?? AUCUN,
      enVeille: enVeille.has(contact),
      veille: veilles.get(contact) ?? AUCUN,
      archive: contactsArchives.has(contact),
      archivages: archivagesContacts.get(contact) ?? AUCUN,
    })
  }

  const suivis: BienSuivi[] = []
  for (const bien of lecture.biens) {
    if (bien.latitude === null || bien.longitude === null) continue
    const porte =
      bien.zone_id === null || bien.adresse_numero === null
        ? undefined
        : deLaPorte.get(clePorte(bien.zone_id, `${bien.adresse_numero}${bien.adresse_suffixe}`))
    const directs = duBien.get(bien.id)
    suivis.push({
      base: {
        id: bien.id,
        latitude: arrondi(bien.latitude),
        longitude: arrondi(bien.longitude),
        type: bien.type,
        zoneId: bien.zone_id,
        approximative: bien.position_source === 'commune',
      },
      cree: jourDe(bien.created_at),
      statut: bien.statut,
      statuts: statuts.get(bien.id) ?? AUCUN,
      archive: bien.archived_at !== null,
      archivages: archivages.get(bien.id) ?? AUCUN,
      echanges:
        directs !== undefined && porte !== undefined
          ? [...directs, ...porte].sort()
          : (directs ?? porte ?? AUCUN),
      proprietaires: proprietaires.get(bien.id) ?? AUCUN,
    })
  }
  return { suivis }
}

/**
 * Range les biens dans l'ordre de la carte du jour, les archivés à la fin. Le regroupement des
 * points dépend de leur ordre : sans cela, les bulles sauteraient en quittant aujourd'hui.
 */
export function rangerComme(passe: Passe, points: readonly { id: string }[]): Passe {
  const rangs = new Map(points.map(({ id }, rang) => [id, rang]))
  const rangDe = ({ base }: BienSuivi) => rangs.get(base.id) ?? points.length
  return { suivis: [...passe.suivis].sort((a, b) => rangDe(a) - rangDe(b)) }
}

// ---------------------------------------------------------------------------
// Les points à une date
// ---------------------------------------------------------------------------

/** Le dernier jour de la liste (rangée) qui ne dépasse pas `jour`. */
function dernierAvant(jours: readonly string[], jour: string): string | null {
  for (let rang = jours.length - 1; rang >= 0; rang -= 1) {
    const candidat = jours[rang]
    if (candidat !== undefined && candidat <= jour) return candidat
  }
  return null
}

const plusRecent = (a: string | null, b: string | null) =>
  a === null || (b !== null && b > a) ? b : a

/** Les biens connus à la fin d'un jour, avec la couleur de leur situation ce jour-là. */
export function pointsAuJour(passe: Passe, jour: string): PointCarte[] {
  const points: PointCarte[] = []
  for (const bien of passe.suivis) {
    if (bien.cree > jour || valeurAuJour(bien.archivages, jour, bien.archive)) continue
    let dernierEchange = dernierAvant(bien.echanges, jour)
    let proprietaireVeille = false
    for (const personne of bien.proprietaires) {
      if (personne.depuis > jour || (personne.jusqua !== null && personne.jusqua <= jour)) continue
      dernierEchange = plusRecent(dernierEchange, dernierAvant(personne.echanges, jour))
      proprietaireVeille ||=
        valeurAuJour(personne.veille, jour, personne.enVeille) &&
        !valeurAuJour(personne.archivages, jour, personne.archive)
    }
    const statut = valeurAuJour(bien.statuts, jour, bien.statut)
    points.push({
      ...bien.base,
      statut,
      dernierEchange,
      proprietaireVeille,
      categorie: categorieBien(statut, dernierEchange, proprietaireVeille),
    })
  }
  return points
}

/** « Jamais contacté » pour un bien repéré, sinon son statut (« Sous offre »). */
const situation = ({ statut, categorie }: Pick<PointCarte, 'statut' | 'categorie'>) =>
  statut === 'repere' ? libelleCategorie(categorie) : statutAffiche(statut).libelle

/** « En mandat au 31 mars 2027, vendu aujourd'hui ». `actuel` absent : le bien est archivé. */
export function phraseSituation(
  alors: Pick<PointCarte, 'statut' | 'categorie'>,
  actuel: Pick<PointCarte, 'statut' | 'categorie'> | undefined,
  jour: string,
): string {
  const avant = situation(alors)
  const maintenant = actuel === undefined ? null : situation(actuel)
  const suite =
    maintenant === null
      ? 'fiche archivée depuis'
      : maintenant === avant
        ? 'comme aujourd’hui'
        : `${maintenant.charAt(0).toLocaleLowerCase('fr')}${maintenant.slice(1)} aujourd’hui`
  return `${avant} au ${formaterDate(jour)}, ${suite}`
}

// ---------------------------------------------------------------------------
// Les contours : ceux d'aujourd'hui, et on le dit s'ils ont changé
// ---------------------------------------------------------------------------

export type ContourChange = { nom: string } & ChangementContour

/** Les zones affichées dont le tracé n'était pas le même à la fin de ce jour. */
export function contoursChanges(
  lignes: readonly Omit<LigneChangement, 'champ'>[],
  zones: readonly { id: string; nom: string }[],
  jour: string,
): ContourChange[] {
  return zones.flatMap(({ id, nom }) => {
    const depuis = lignes
      .filter((ligne) => ligne.objet_id === id && ligne.ancienne !== null && ligne.jour > jour)
      .sort((a, b) => (a.change_le < b.change_le ? -1 : 1))
    const premier = depuis[0]
    const dernier = depuis.at(-1)
    if (premier === undefined || dernier === undefined) return []
    if (JSON.stringify(premier.ancienne) === JSON.stringify(dernier.nouvelle)) return []
    return [{ nom, jour: dernier.jour, sens: sensDuChangement(premier.ancienne, dernier.nouvelle) }]
  })
}

const NOMS_CITES = 3

export function phraseContours(
  contours: readonly ContourChange[],
  aujourdhui: string,
): string | null {
  const premier = contours[0]
  if (premier === undefined) return null
  if (contours.length === 1) {
    return `Le contour de « ${premier.nom} » affiché est celui d’aujourd’hui : il a été ${premier.sens} le ${formaterJourMois(premier.jour, aujourdhui)}.`
  }
  const noms = contours.slice(0, NOMS_CITES).map(({ nom }) => nom)
  const reste = contours.length - noms.length
  const liste =
    reste > 0
      ? `${noms.join(', ')} et ${reste} autre${reste > 1 ? 's' : ''}`
      : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`
  return `Les contours affichés sont ceux d’aujourd’hui : ${contours.length} ont changé depuis (${liste}).`
}
