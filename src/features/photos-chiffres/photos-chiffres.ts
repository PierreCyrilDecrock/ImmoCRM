import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterSiAbsentes, listerValeurs, type Creation } from '../../lib/donnees'
import { lireObjectifs } from '../objectifs/objectifs'
import { objectifDeLAnnee } from '../tableau-de-bord/effort'
import { lireHygiene, nombresHygiene } from '../tableau-de-bord/hygiene'
import { lireDossiers } from '../tableau-de-bord/pilotage'
import { calculerRevenu } from '../tableau-de-bord/revenu'
import { lireEtatZones } from '../zones/lecture-zones'
import { periodesEnCours } from './periodes'

/**
 * Les photos régulières des chiffres (étape J.6, table `photos_chiffres`) : un relevé à une
 * date, sans aucun nom (rien à voir avec les photos d'un bien). Chaque semaine, la prévision
 * de revenu mois par mois et les trois compteurs d'hygiène ; chaque mois, les compteurs de
 * chaque zone dessinée.
 *
 * Les lectures et les calculs sont ceux du tableau de bord et de la page Zones : la photo est
 * égale à l'écran du même moment. Une photo est complète ou n'est pas prise. La base refuse
 * une autre période que celle en cours : une période manquée reste vide.
 */

type Photo = Creation<'photos_chiffres'>

/** Une seule photo par compte, genre, période et zone (contrainte de la base). */
const COLONNES_UNIQUES = ['user_id', 'genre', 'periode', 'zone_id'] as const

/** La prévision de revenu, mois par mois : le graphique de l'onglet Revenu. */
async function photoRevenu(
  client: SupabaseClient,
  jour: string,
  semaine: string,
): Promise<Photo[] | null> {
  const [dossiers, objectifs] = await Promise.all([
    lireDossiers(client, jour),
    lireObjectifs(client),
  ])
  // Sans les objectifs, l'écran montre un potentiel sans pondération : pas une photo fidèle.
  if (!dossiers.ok || !objectifs.ok) return null
  const revenu = calculerRevenu(dossiers.donnees, jour, objectifDeLAnnee(objectifs.donnees, jour))
  const chiffres = { mois: revenu.projection.mois }
  return [{ genre: 'revenu', periode: semaine, zone_id: null, chiffres }]
}

/** Les trois compteurs de l'onglet Hygiène. */
async function photoHygiene(
  client: SupabaseClient,
  jour: string,
  semaine: string,
): Promise<Photo[] | null> {
  const hygiene = await lireHygiene(client, jour)
  const chiffres = hygiene.ok ? nombresHygiene(hygiene.donnees.compteurs) : null
  if (chiffres === null) return null
  return [{ genre: 'hygiene', periode: semaine, zone_id: null, chiffres }]
}

/** Les compteurs de chaque zone dessinée active, ceux de la page Zones (pas les rues). */
async function photosZones(client: SupabaseClient, mois: string): Promise<Photo[] | null> {
  const lecture = await lireEtatZones(client)
  if (lecture.phase !== 'pret') return null
  const photos: Photo[] = []
  for (const zone of lecture.zones) {
    if (zone.type !== 'zone') continue
    const synthese = lecture.syntheses.get(zone.id)
    // La base rend une synthèse par zone active, même vide : une absence est un trou.
    if (synthese === undefined) return null
    const { biens, contacts, mandats, ventes } = synthese
    photos.push({
      genre: 'zone',
      periode: mois,
      zone_id: zone.id,
      chiffres: { biens, contacts, mandats, ventes },
    })
  }
  return photos
}

/**
 * Prend les photos qui manquent à la semaine et au mois de ce jour. Rend `true` quand il n'y a
 * plus rien à prendre avant la période suivante ; `false` s'il faut réessayer plus tard.
 */
export async function prendrePhotos(client: SupabaseClient, jour: string): Promise<boolean> {
  const { semaine, mois } = periodesEnCours(jour)
  const [deLaSemaine, duMois] = await Promise.all([
    listerValeurs(client, 'photos_chiffres', 'genre', {
      filtres: [
        { colonne: 'genre', genre: 'parmi', valeur: ['revenu', 'hygiene'] },
        { colonne: 'periode', genre: 'egal', valeur: semaine },
      ],
      tri: [{ colonne: 'genre' }],
      limite: 2,
    }),
    listerValeurs(client, 'photos_chiffres', 'genre', {
      filtres: [
        { colonne: 'genre', genre: 'egal', valeur: 'zone' },
        { colonne: 'periode', genre: 'egal', valeur: mois },
      ],
      tri: [{ colonne: 'id' }],
      limite: 1,
    }),
  ])
  if (!deLaSemaine.ok || !duMois.ok) return false

  const aPrendre: Promise<Photo[] | null>[] = []
  if (!deLaSemaine.donnees.includes('revenu')) aPrendre.push(photoRevenu(client, jour, semaine))
  if (!deLaSemaine.donnees.includes('hygiene')) aPrendre.push(photoHygiene(client, jour, semaine))
  if (duMois.donnees.length === 0) aPrendre.push(photosZones(client, mois))

  const prises = await Promise.all(
    aPrendre.map(async (lecture) => {
      const photos = await lecture
      if (photos === null) return false
      // Un autre appareil a pu passer entre-temps : sa photo reste, celle-ci est ignorée.
      return (await ajouterSiAbsentes(client, 'photos_chiffres', photos, COLONNES_UNIQUES)).ok
    }),
  )
  return prises.every(Boolean)
}
