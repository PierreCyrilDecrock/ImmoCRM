import type { SupabaseClient } from '@supabase/supabase-js'
import { ESPACE_PHOTOS } from '../features/biens/photos'
import { cheminsJustificatifs, ESPACE_JUSTIFICATIFS } from '../features/finances/depenses'
import { cheminsAttestations } from '../features/obligations/formations'
import { appeler, listerPage } from './donnees'
import type { Environnement } from './environnement'
import { supprimerFichiers } from './stockage'

/**
 * Remise à zéro du projet de test : efface toutes les fiches du compte (contacts, biens,
 * tâches, journal, projets, photos…) pour essayer l'application depuis une base vide. Les
 * réglages (délais de relance, apparence, nom affiché) sont gardés.
 *
 * Deux garde-fous : l'application refuse d'agir ailleurs que sur le projet de test, et la
 * fonction de la base (`vider_donnees_test`, migration 0019) refuse d'agir sur une base qui
 * n'a pas été marquée comme projet de test. Rien ne peut donc être effacé sur le projet réel.
 */

export type BilanRemiseAZero = { ok: true; lignes: number } | { ok: false; message: string }

/** Nombre de fichiers retirés du stockage par requête. */
const FICHIERS_PAR_REQUETE = 100
/** Nombre de photos lues par page. */
const PHOTOS_PAR_PAGE = 1000

/** Tous les fichiers des photos du compte (photo et vignette), page par page. */
async function cheminsDesPhotos(
  client: SupabaseClient,
): Promise<{ ok: true; chemins: string[] } | { ok: false; message: string }> {
  const chemins: string[] = []
  for (let debut = 0; ; debut += PHOTOS_PAR_PAGE) {
    const page = await listerPage(client, 'biens_photos', {
      tri: [{ colonne: 'id' }],
      debut,
      taille: PHOTOS_PAR_PAGE,
    })
    if (!page.ok) return { ok: false, message: page.erreur.message }
    for (const photo of page.donnees.lignes) chemins.push(photo.chemin, photo.chemin_vignette)
    if (page.donnees.lignes.length < PHOTOS_PAR_PAGE) return { ok: true, chemins }
  }
}

/**
 * Vide les données du compte sur le projet de test. Les fichiers des photos partent d'abord
 * (le stockage n'accepte de les retirer que tant que leur bien existe), puis la base efface
 * toutes les lignes en une seule opération : tout part, ou rien.
 */
export async function viderDonneesTest(
  client: SupabaseClient,
  environnement: Environnement,
): Promise<BilanRemiseAZero> {
  if (environnement !== 'test') {
    return { ok: false, message: 'Les données ne peuvent être vidées que sur le projet de test.' }
  }
  const photos = await cheminsDesPhotos(client)
  if (!photos.ok) return photos
  for (let debut = 0; debut < photos.chemins.length; debut += FICHIERS_PAR_REQUETE) {
    const lot = photos.chemins.slice(debut, debut + FICHIERS_PAR_REQUETE)
    const retrait = await supprimerFichiers(client, ESPACE_PHOTOS, lot)
    if (!retrait.ok) {
      return {
        ok: false,
        message: `Les photos n'ont pas pu être retirées. ${retrait.erreur.message}`,
      }
    }
  }
  // Les photos des justificatifs de dépenses et des attestations de formation, de même.
  const [depenses, attestations] = await Promise.all([
    cheminsJustificatifs(client),
    cheminsAttestations(client),
  ])
  if (!depenses.ok) return { ok: false, message: depenses.erreur.message }
  if (!attestations.ok) return { ok: false, message: attestations.erreur.message }
  const justificatifs = { donnees: [...depenses.donnees, ...attestations.donnees] }
  for (let debut = 0; debut < justificatifs.donnees.length; debut += FICHIERS_PAR_REQUETE) {
    const lot = justificatifs.donnees.slice(debut, debut + FICHIERS_PAR_REQUETE)
    const retrait = await supprimerFichiers(client, ESPACE_JUSTIFICATIFS, lot)
    if (!retrait.ok) {
      return {
        ok: false,
        message: `Les justificatifs n'ont pas pu être retirés. ${retrait.erreur.message}`,
      }
    }
  }
  const vidage = await appeler(client, 'vider_donnees_test')
  if (!vidage.ok) return { ok: false, message: vidage.erreur.message }
  return { ok: true, lignes: vidage.donnees }
}
