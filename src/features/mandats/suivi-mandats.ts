import type { SupabaseClient } from '@supabase/supabase-js'
import { listerPage, type Resultat } from '../../lib/donnees'
import { avancementChecklist } from '../checklists/regles-checklist'
import { etatCompteRendu, type SuiviMandat } from './suivi-vendeur'

/**
 * Ce que la liste des mandats montre en troisième ligne (revue de design n° 3,
 * proposition 8) : pour chaque mandat, l'état du prochain compte rendu au vendeur,
 * l'avancement de la mise en vente et l'étape de la vente en cours. Trois lectures pour
 * toute la liste, quel que soit le nombre de mandats.
 */

/** Garde-fou : au plus autant de lignes lues par table (en plusieurs demandes s'il le faut). */
const MAX_LIGNES = 20000

export type SuiviLu = Omit<SuiviMandat, 'mandat'>

export async function lireSuiviMandats(
  client: SupabaseClient,
  ids: readonly string[],
  aujourdhui: string,
): Promise<Resultat<Map<string, SuiviLu>>> {
  if (ids.length === 0) return { ok: true, donnees: new Map() }
  const parmi = [...ids]
  const [taches, checklist, ventes] = await Promise.all([
    listerPage(client, 'taches', {
      filtres: [
        { colonne: 'compte_rendu_mandat_id', genre: 'parmi', valeur: parmi },
        { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
      ],
      tri: [{ colonne: 'echeance' }, { colonne: 'id' }],
      debut: 0,
      taille: MAX_LIGNES,
    }),
    listerPage(client, 'mandats_checklist', {
      filtres: [{ colonne: 'mandat_id', genre: 'parmi', valeur: parmi }],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: MAX_LIGNES,
    }),
    listerPage(client, 'transactions', {
      filtres: [
        { colonne: 'mandat_id', genre: 'parmi', valeur: parmi },
        { colonne: 'etat', genre: 'egal', valeur: 'en_cours' },
      ],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: MAX_LIGNES,
    }),
  ])
  if (!taches.ok) return taches
  if (!checklist.ok) return checklist
  if (!ventes.ok) return ventes

  const suivis = new Map<string, SuiviLu>()
  for (const id of ids) {
    // Les tâches sont lues par échéance : la première est le prochain compte rendu.
    const tache = taches.donnees.lignes.find((t) => t.compte_rendu_mandat_id === id)
    const lignes = checklist.donnees.lignes.filter((ligne) => ligne.mandat_id === id)
    const vente = ventes.donnees.lignes.find((t) => t.mandat_id === id)
    suivis.set(id, {
      compteRendu: etatCompteRendu(tache?.echeance ?? null, aujourdhui),
      miseEnVente: avancementChecklist(lignes),
      etapeVente: vente?.etape ?? null,
    })
  }
  return { ok: true, donnees: suivis }
}
