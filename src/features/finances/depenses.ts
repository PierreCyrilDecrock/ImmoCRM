import type { SupabaseClient } from '@supabase/supabase-js'
import { estDateValide } from '../../lib/dates'
import { archiver, creer, listerPage, modifier, type Ligne, type Resultat } from '../../lib/donnees'
import { compresserPhoto } from '../../lib/image'
import { envoyerFichier, signerAdresses, supprimerFichiers } from '../../lib/stockage'
import { centimesEnSaisie, lireCentimes } from './montants'

/**
 * Les dépenses professionnelles (étape 4.4) : un suivi, pas une comptabilité. Montant en
 * centimes, catégorie, note et photo du justificatif (compressée dans le téléphone, rangée
 * dans l'espace privé « justificatifs »). Voir docs/donnees.md, « Commissions et frais ».
 */

export type Depense = Ligne<'depenses'>

export type CategorieDepense =
  'publicite' | 'diagnostics' | 'abonnements' | 'deplacements' | 'formation' | 'autres'

/** Les catégories, dans l'ordre des pastilles de la saisie. */
export const CATEGORIES_DEPENSE: readonly { valeur: CategorieDepense; libelle: string }[] = [
  { valeur: 'publicite', libelle: 'Publicité' },
  { valeur: 'diagnostics', libelle: 'Diagnostics offerts' },
  { valeur: 'abonnements', libelle: 'Abonnements' },
  { valeur: 'deplacements', libelle: 'Déplacements' },
  { valeur: 'formation', libelle: 'Formation' },
  { valeur: 'autres', libelle: 'Autres' },
]

export function libelleCategorie(categorie: string): string {
  return CATEGORIES_DEPENSE.find((option) => option.valeur === categorie)?.libelle ?? 'Autres'
}

function estCategorie(valeur: string): valeur is CategorieDepense {
  return CATEGORIES_DEPENSE.some((option) => option.valeur === valeur)
}

/** Longueur maximale de la note (la base la vérifie aussi). */
export const NOTE_MAX = 500

/** Nom de l'espace de stockage privé des justificatifs. */
export const ESPACE_JUSTIFICATIFS = 'justificatifs'

/** Durée de validité de l'adresse d'un justificatif, en secondes (15 minutes). */
export const DUREE_ADRESSE_JUSTIFICATIF = 15 * 60

// ---------------------------------------------------------------------------
// Saisie
// ---------------------------------------------------------------------------

export type BrouillonDepense = {
  montant: string
  categorie: CategorieDepense | ''
  le: string
  note: string
}

export type ErreursDepense = Partial<Record<keyof BrouillonDepense, string>>

export type ValeursDepense = {
  montant: number
  categorie: CategorieDepense
  depense_le: string
  note: string
}

/** Une dépense vide, datée du jour : seul le montant et la catégorie restent à donner. */
export function brouillonDepense(aujourdhui: string, depense?: Depense): BrouillonDepense {
  if (depense === undefined) return { montant: '', categorie: '', le: aujourdhui, note: '' }
  return {
    montant: centimesEnSaisie(depense.montant),
    categorie: estCategorie(depense.categorie) ? depense.categorie : 'autres',
    le: depense.depense_le,
    note: depense.note,
  }
}

/** Vérifie la saisie d'une dépense : montant, catégorie, date (pas dans le futur), note. */
export function preparerDepense(
  saisie: BrouillonDepense,
  aujourdhui: string,
): { ok: true; valeurs: ValeursDepense } | { ok: false; erreurs: ErreursDepense } {
  const erreurs: ErreursDepense = {}
  const montant = lireCentimes(saisie.montant)
  if (montant === null) erreurs.montant = 'Indiquez le montant.'
  else if (montant === 'invalide') erreurs.montant = 'Montant illisible (exemple : 12,50).'
  if (saisie.categorie === '') erreurs.categorie = 'Choisissez une catégorie.'
  if (!estDateValide(saisie.le)) erreurs.le = 'Indiquez la date de la dépense.'
  else if (saisie.le > aujourdhui) erreurs.le = 'Cette date ne peut pas être dans le futur.'
  else if (saisie.le < '2000-01-01') erreurs.le = 'Date trop ancienne.'
  const note = saisie.note.trim()
  if (note.length > NOTE_MAX) erreurs.note = `${NOTE_MAX} caractères au plus.`
  if (Object.keys(erreurs).length > 0 || typeof montant !== 'number' || saisie.categorie === '') {
    return { ok: false, erreurs }
  }
  return {
    ok: true,
    valeurs: { montant, categorie: saisie.categorie, depense_le: saisie.le, note },
  }
}

/** Emplacement du justificatif : `<compte>/<dépense>/<nom>.jpg`. */
export function cheminJustificatif(userId: string, depenseId: string, nom: string): string {
  return `${userId}/${depenseId}/${nom}.jpg`
}

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

/** Lignes lues par requête ; une année en compte rarement plus. */
const PAR_PAGE = 1000

/** Les dépenses d'une année civile (non archivées), des plus récentes aux plus anciennes. */
export async function listerDepenses(
  client: SupabaseClient,
  annee: number,
): Promise<Resultat<Depense[]>> {
  const depenses: Depense[] = []
  for (let debut = 0; ; debut += PAR_PAGE) {
    const page = await listerPage(client, 'depenses', {
      filtres: [
        { colonne: 'depense_le', genre: 'min', valeur: `${annee}-01-01` },
        { colonne: 'depense_le', genre: 'max', valeur: `${annee}-12-31` },
      ],
      tri: [{ colonne: 'depense_le', croissant: false }, { colonne: 'id' }],
      debut,
      taille: PAR_PAGE,
    })
    if (!page.ok) return page
    depenses.push(...page.donnees.lignes)
    if (page.donnees.lignes.length < PAR_PAGE) return { ok: true, donnees: depenses }
  }
}

/** Le jour de la plus ancienne dépense (non archivée) ; `null` s'il n'y en a pas. */
export async function premiereDepense(client: SupabaseClient): Promise<Resultat<string | null>> {
  const page = await listerPage(client, 'depenses', {
    tri: [{ colonne: 'depense_le' }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  if (!page.ok) return page
  return { ok: true, donnees: page.donnees.lignes[0]?.depense_le ?? null }
}

export function creerDepense(
  client: SupabaseClient,
  valeurs: ValeursDepense,
): Promise<Resultat<Depense>> {
  return creer(client, 'depenses', valeurs)
}

export function modifierDepense(
  client: SupabaseClient,
  id: string,
  valeurs: ValeursDepense,
): Promise<Resultat<Depense>> {
  return modifier(client, 'depenses', id, valeurs)
}

/** Retire une dépense des listes et des totaux (elle reste dans l'export complet). */
export function retirerDepense(client: SupabaseClient, id: string): Promise<Resultat<unknown>> {
  return archiver(client, 'depenses', id)
}

/**
 * Joint la photo d'un justificatif à une dépense : compressée dans l'appareil (1 600 px,
 * moins de 300 Ko), envoyée dans l'espace privé, puis notée sur la dépense. Si la dépense
 * avait déjà une photo, l'ancienne est retirée après coup.
 */
export async function joindreJustificatif(
  client: SupabaseClient,
  valeurs: { userId: string; depense: Pick<Depense, 'id' | 'justificatif'>; fichier: Blob },
): Promise<Resultat<Depense>> {
  const image = await compresserPhoto(valeurs.fichier)
  if (image === null) {
    return {
      ok: false,
      erreur: { genre: 'invalide', message: 'Cette image ne peut pas être lue par l’appareil.' },
    }
  }
  const nom = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const chemin = cheminJustificatif(valeurs.userId, valeurs.depense.id, nom)
  const envoi = await envoyerFichier(client, ESPACE_JUSTIFICATIFS, chemin, image.photo)
  if (!envoi.ok) return envoi
  const inscription = await modifier(client, 'depenses', valeurs.depense.id, {
    justificatif: chemin,
    justificatif_taille: image.photo.size,
  })
  if (!inscription.ok) {
    await supprimerFichiers(client, ESPACE_JUSTIFICATIFS, [chemin])
    return inscription
  }
  const ancien = valeurs.depense.justificatif
  if (ancien !== null) await supprimerFichiers(client, ESPACE_JUSTIFICATIFS, [ancien])
  return inscription
}

/** Retire la photo d'un justificatif : le fichier d'abord, puis la mention sur la dépense. */
export async function retirerJustificatif(
  client: SupabaseClient,
  depense: Pick<Depense, 'id' | 'justificatif'>,
): Promise<Resultat<Depense>> {
  if (depense.justificatif !== null) {
    const fichier = await supprimerFichiers(client, ESPACE_JUSTIFICATIFS, [depense.justificatif])
    if (!fichier.ok) return fichier
  }
  return modifier(client, 'depenses', depense.id, { justificatif: null, justificatif_taille: null })
}

/** L'adresse temporaire (15 minutes) d'un justificatif, pour l'afficher. */
export async function adresseJustificatif(
  client: SupabaseClient,
  chemin: string,
): Promise<Resultat<string | null>> {
  const resultat = await signerAdresses(
    client,
    ESPACE_JUSTIFICATIFS,
    [chemin],
    DUREE_ADRESSE_JUSTIFICATIF,
  )
  if (!resultat.ok) return resultat
  return { ok: true, donnees: resultat.donnees.get(chemin) ?? null }
}

/** Tous les justificatifs du compte, archivés compris (pour vider le projet de test). */
export async function cheminsJustificatifs(client: SupabaseClient): Promise<Resultat<string[]>> {
  const chemins: string[] = []
  for (let debut = 0; ; debut += PAR_PAGE) {
    const page = await listerPage(client, 'depenses', {
      archives: 'avec',
      filtres: [{ colonne: 'justificatif', genre: 'nonVide' }],
      tri: [{ colonne: 'id' }],
      debut,
      taille: PAR_PAGE,
    })
    if (!page.ok) return page
    for (const depense of page.donnees.lignes) {
      if (depense.justificatif !== null) chemins.push(depense.justificatif)
    }
    if (page.donnees.lignes.length < PAR_PAGE) return { ok: true, donnees: chemins }
  }
}
