import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours, dateDuJour, instantDeParis } from '../../lib/dates'
import { listerPage, type Filtre, type PageLignes, type Resultat } from '../../lib/donnees'
import type { Bornes } from '../activites/periodes'
import { adresseBien, type PrixBien } from '../biens/biens'
import { nomComplet } from '../contacts/contacts'
import { lireFiches } from '../liens/fiches-liees'
import type { LigneHistorique } from './historique'
import { partie, sansAllerRetour } from './passages'
import { phraseChangement, phrasePrix } from './phrases'

/**
 * Les changements montrés dans le Journal et l'onglet Activité des fiches (ligne 42) : étapes,
 * pertes et reprises, statuts, prix, températures et diagnostics. Ils se lisent à part des
 * échanges, dans deux tables : `historique`, et `biens_prix` qui garde les prix depuis le
 * début. Un changement n'est jamais une activité : il ne compte ni dans le dernier contact, ni
 * dans l'effort, ni dans les relances.
 */
export const TAILLE_PAGE_CHANGEMENTS = 50

/** Une ligne du fil. `texte` vaut `null` si elle n'apprend rien : lue, mais jamais montrée. */
export type Changement = {
  id: string
  jour: string
  /** L'instant exact, pour ranger les lignes d'un même jour. */
  moment: string
  /** La personne, le bien ou l'annonce : dans le Journal seulement. */
  qui: string | null
  texte: string | null
}

/** Une ligne de l'historique, avec de quoi reconnaître un aller-retour du même jour. */
export type ChangementLu = Changement & { suivi?: { cle: string; de: string; vers: string } }

export type CritereChangements = {
  /** Les changements de cette personne et de ses projets. */
  contactId?: string
  /** Les changements de ces fiches seulement (projet, contact, bien). */
  fiches?: readonly string[]
  champs: readonly string[]
  /** Les biens dont on montre les prix ; `null` : tous (Journal). */
  biens: readonly string[] | null
  bornes?: Bornes
  /** Le nom de la fiche devant chaque changement (Journal). */
  noms?: boolean
}

const OBJETS = [
  'contacts',
  'biens',
  'projets_vendeurs',
  'projets_acquereurs',
  'transactions',
  'annonces_pige',
]

function conditionsHistorique(critere: CritereChangements): Filtre<'historique'>[] {
  const { contactId, fiches, champs, bornes = {} } = critere
  const conditions: Filtre<'historique'>[] = [
    // Une valeur de départ, notée à la création de la fiche, n'est pas un changement.
    { colonne: 'ancienne', genre: 'nonVide' },
    { colonne: 'objet', genre: 'parmi', valeur: OBJETS },
    { colonne: 'champ', genre: 'parmi', valeur: [...champs] },
  ]
  if (contactId !== undefined) {
    conditions.push({ colonne: 'contact_id', genre: 'egal', valeur: contactId })
  }
  if (fiches !== undefined) {
    conditions.push({ colonne: 'objet_id', genre: 'parmi', valeur: [...fiches] })
  }
  if (bornes.min !== undefined) {
    conditions.push({ colonne: 'jour', genre: 'min', valeur: bornes.min })
  }
  if (bornes.max !== undefined) {
    conditions.push({ colonne: 'jour', genre: 'max', valeur: bornes.max })
  }
  return conditions
}

const RIEN = { ok: true as const, donnees: { lignes: [], total: 0 } }

/** Les fiches d'une table, par identifiant ; les archivées aussi. */
function lireParIds<T extends 'transactions' | 'annonces_pige'>(
  client: SupabaseClient,
  table: T,
  ids: string[],
) {
  return listerPage(client, table, {
    archives: 'avec',
    filtres: [{ colonne: 'id', genre: 'parmi', valeur: ids }],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: ids.length,
  })
}

/** Le nom à écrire devant chaque ligne ; une fiche introuvable n'a pas de nom. */
async function lireNoms(
  client: SupabaseClient,
  lignes: readonly LigneHistorique[],
): Promise<Resultat<Map<string, string>>> {
  const idsDe = (objet: string) => [
    ...new Set(lignes.filter((ligne) => ligne.objet === objet).map((ligne) => ligne.objet_id)),
  ]
  const [idsVentes, idsAnnonces] = [idsDe('transactions'), idsDe('annonces_pige')]
  const [ventes, annonces] = await Promise.all([
    idsVentes.length === 0 ? null : lireParIds(client, 'transactions', idsVentes),
    idsAnnonces.length === 0 ? null : lireParIds(client, 'annonces_pige', idsAnnonces),
  ])
  if (ventes !== null && !ventes.ok) return ventes
  if (annonces !== null && !annonces.ok) return annonces
  const bienDeVente = new Map((ventes?.donnees.lignes ?? []).map((v) => [v.id, v.bien_id]))
  const bienDe = (ligne: LigneHistorique) =>
    ligne.objet === 'biens' ? ligne.objet_id : (bienDeVente.get(ligne.objet_id) ?? null)
  const fiches = await lireFiches(
    client,
    lignes.map((ligne) => ({
      contact_id: ligne.objet === 'annonces_pige' ? null : ligne.contact_id,
      bien_id: bienDe(ligne),
    })),
  )
  if (!fiches.ok) return fiches
  const noms = new Map<string, string>()
  for (const ligne of lignes) {
    const bien = fiches.donnees.biens.get(bienDe(ligne) ?? '')
    const contact = fiches.donnees.contacts.get(ligne.contact_id ?? '')
    if (bien !== undefined) noms.set(ligne.objet_id, adresseBien(bien))
    else if (contact !== undefined) noms.set(ligne.objet_id, nomComplet(contact))
  }
  for (const { id, adresse } of annonces?.donnees.lignes ?? []) {
    if (adresse !== '') noms.set(id, adresse)
  }
  return { ok: true, donnees: noms }
}

function suiviDe(ligne: LigneHistorique): ChangementLu['suivi'] {
  const lire = (valeur: LigneHistorique['ancienne']) =>
    ligne.champ === 'sortie' ? (partie(valeur, 'etat') ?? '') : JSON.stringify(valeur)
  return {
    cle: `${ligne.objet_id}:${ligne.champ}`,
    de: lire(ligne.ancienne),
    vers: lire(ligne.nouvelle),
  }
}

/** Une page de l'historique, du plus récent au plus ancien. */
export async function lirePageHistorique(
  client: SupabaseClient,
  critere: CritereChangements,
  debut: number,
  aujourdhui: string,
): Promise<Resultat<PageLignes<ChangementLu>>> {
  const page = await listerPage(client, 'historique', {
    filtres: conditionsHistorique(critere),
    tri: [
      { colonne: 'change_le', croissant: false },
      { colonne: 'id', croissant: false },
    ],
    debut,
    taille: TAILLE_PAGE_CHANGEMENTS,
  })
  if (!page.ok) return page
  const { lignes } = page.donnees
  const noms = critere.noms === true ? await lireNoms(client, lignes) : null
  if (noms !== null && !noms.ok) return noms
  return {
    ok: true,
    donnees: {
      total: null,
      lignes: lignes.map((ligne) => ({
        id: ligne.id,
        jour: ligne.jour,
        moment: ligne.change_le,
        qui: noms?.donnees.get(ligne.objet_id) ?? null,
        texte: phraseChangement(ligne, aujourdhui),
        suivi: suiviDe(ligne),
      })),
    },
  }
}

/** Le prix d'avant chaque prix, par identifiant ; `null` pour le premier prix d'un bien. */
export function prixPrecedents(
  prix: readonly Pick<PrixBien, 'id' | 'bien_id' | 'prix' | 'created_at'>[],
): Map<string, number | null> {
  const derniers = new Map<string, number>()
  const precedents = new Map<string, number | null>()
  for (const ligne of [...prix].sort((a, b) => (a.created_at < b.created_at ? -1 : 1))) {
    precedents.set(ligne.id, derniers.get(ligne.bien_id) ?? null)
    derniers.set(ligne.bien_id, ligne.prix)
  }
  return precedents
}

/** Une page des prix, du plus récent au plus ancien, chacun avec celui qu'il remplace. */
export async function lirePagePrix(
  client: SupabaseClient,
  critere: CritereChangements,
  debut: number,
): Promise<Resultat<PageLignes<ChangementLu>>> {
  const { biens, bornes = {}, noms } = critere
  if (biens !== null && biens.length === 0) return RIEN
  const filtres: Filtre<'biens_prix'>[] = []
  if (biens !== null) filtres.push({ colonne: 'bien_id', genre: 'parmi', valeur: [...biens] })
  if (bornes.min !== undefined) {
    const min = instantDeParis(bornes.min, '00:00')
    filtres.push({ colonne: 'created_at', genre: 'min', valeur: min })
  }
  if (bornes.max !== undefined) {
    const max = instantDeParis(ajouterJours(bornes.max, 1), '00:00')
    filtres.push({ colonne: 'created_at', genre: 'max', valeur: max })
  }
  const page = await listerPage(client, 'biens_prix', {
    filtres,
    tri: [
      { colonne: 'created_at', croissant: false },
      { colonne: 'id', croissant: false },
    ],
    debut,
    taille: TAILLE_PAGE_CHANGEMENTS,
  })
  if (!page.ok) return page
  const { lignes } = page.donnees
  if (lignes.length === 0) return RIEN
  const ids = [...new Set(lignes.map((ligne) => ligne.bien_id))]
  // Le prix d'avant peut être hors de la page, ou de la période : il se lit à part.
  const [tous, fiches] = await Promise.all([
    listerPage(client, 'biens_prix', {
      filtres: [{ colonne: 'bien_id', genre: 'parmi', valeur: ids }],
      tri: [{ colonne: 'created_at', croissant: false }, { colonne: 'id' }],
      debut: 0,
      taille: 1000,
    }),
    lireFiches(
      client,
      lignes.map((ligne) => ({ contact_id: null, bien_id: ligne.bien_id })),
    ),
  ])
  if (!tous.ok) return tous
  if (!fiches.ok) return fiches
  const precedents = prixPrecedents(tous.donnees.lignes)
  return {
    ok: true,
    donnees: {
      total: null,
      lignes: lignes.map((ligne) => {
        const bien = fiches.donnees.biens.get(ligne.bien_id)
        const precedent = precedents.get(ligne.id) ?? null
        const jour = dateDuJour(new Date(ligne.created_at))
        // Le prix saisi en créant la fiche est une valeur de départ, pas un changement.
        const depart =
          precedent === null && bien !== undefined && dateDuJour(new Date(bien.created_at)) === jour
        return {
          id: ligne.id,
          jour,
          moment: ligne.created_at,
          qui: noms === true && bien !== undefined ? adresseBien(bien) : null,
          texte: depart ? null : phrasePrix(ligne, precedent),
        }
      }),
    },
  }
}

/** Y a-t-il au moins un changement à montrer ? Une ou deux lignes lues, sans leurs détails. */
export async function existeChangement(
  client: SupabaseClient,
  critere: CritereChangements,
): Promise<boolean> {
  const historique = await listerPage(client, 'historique', {
    filtres: conditionsHistorique(critere),
    tri: [{ colonne: 'change_le', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  // Dans le doute, le filtre se propose : le toucher dira ce qui n'a pas pu être lu.
  if (!historique.ok || historique.donnees.lignes.length > 0) return true
  const prix = await lirePagePrix(client, critere, 0)
  return !prix.ok || prix.donnees.lignes.some((ligne) => ligne.texte !== null)
}

/** Retire les lignes sans texte et les allers-retours d'un même jour. */
export function changementsUtiles(lus: readonly ChangementLu[]): Changement[] {
  const parFiche = new Map<string, ChangementLu[]>()
  for (const lu of lus) {
    if (lu.suivi !== undefined) {
      parFiche.set(lu.suivi.cle, [...(parFiche.get(lu.suivi.cle) ?? []), lu])
    }
  }
  const gardes = new Set<string>()
  for (const suite of parFiche.values()) {
    const ranges = suite
      .flatMap(({ suivi, ...lu }) => (suivi === undefined ? [] : [{ ...lu, ...suivi }]))
      .sort((a, b) => (a.moment < b.moment ? -1 : 1))
    for (const garde of sansAllerRetour(ranges)) gardes.add(garde.id)
  }
  return lus.filter((lu) => lu.texte !== null && (lu.suivi === undefined || gardes.has(lu.id)))
}

/** Ce qui a été lu d'une des listes du fil. `dernier` : le jour de sa dernière ligne. */
export type EtatSource = { dernier: string | null; resteALire: boolean }

/**
 * Le fil mêle plusieurs listes lues par pages : au-delà du jour où l'une d'elles s'est
 * arrêtée, il manquerait des lignes. Seuls les jours lus en entier partout se montrent ;
 * `null` : tous. `aLire` : les listes qui retiennent les autres, à lire ensuite.
 */
export function limiteFil(sources: readonly EtatSource[]): {
  depuis: string | null
  aLire: number[]
} {
  const coupees = sources.flatMap((source, rang) =>
    source.resteALire && source.dernier !== null ? [{ jour: source.dernier, rang }] : [],
  )
  const jour = coupees.reduce<string | null>(
    (max, coupee) => (max === null || coupee.jour > max ? coupee.jour : max),
    null,
  )
  if (jour === null) return { depuis: null, aLire: [] }
  return {
    depuis: ajouterJours(jour, 1),
    aLire: coupees.filter((coupee) => coupee.jour === jour).map((coupee) => coupee.rang),
  }
}
