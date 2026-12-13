import type { Objectif } from '../objectifs/objectifs'
import type { Dossier } from './pilotage'

/**
 * Un jeu fictif connu pour les tests des volets Transformation et Revenu (étape 3.3), avec les
 * résultats attendus calculés à la main dans les tests. Adresses et noms inventés.
 * Jour de référence : samedi 12 décembre 2026 ; période de 12 mois : du 13 décembre 2025 au
 * 12 décembre 2026.
 */

export const AUJOURDHUI = '2026-12-12'

/** Un dossier vide d'un genre donné, à compléter. */
export function dossier(genre: Dossier['genre'], valeurs: Partial<Dossier>): Dossier {
  return {
    genre,
    id: null,
    bienId: null,
    titre: null,
    personne: null,
    le: AUJOURDHUI,
    estimeLe: null,
    type: null,
    etat: null,
    etatLe: null,
    motif: null,
    honoraires: null,
    part: null,
    prevuLe: null,
    finLe: null,
    encaisseLe: null,
    compromisLe: null,
    mandatLe: null,
    vendu: false,
    nombre: 0,
    encaisse: null,
    encaissementPrevuLe: null,
    ...valeurs,
  }
}

const projet = (id: string, le: string, estimeLe: string | null, etat: string, motif?: string) =>
  dossier('projet_vendeur', {
    id,
    bienId: `bien-${id}`,
    titre: `${id} rue de l’Exemple, Villefictive`,
    personne: `Vendeur ${id}`,
    le,
    estimeLe,
    etat,
    motif: motif ?? null,
  })

export const PROJETS: Dossier[] = [
  projet('P1', '2026-02-01', '2026-02-10', 'gagne'),
  projet('P2', '2026-03-01', '2026-03-05', 'gagne'),
  projet('P3', '2026-04-01', '2026-04-03', 'perdu', 'mandat_ailleurs'),
  projet('P4', '2026-05-01', '2026-05-02', 'perdu', 'mandat_ailleurs'),
  projet('P5', '2026-06-01', '2026-06-02', 'perdu', 'vente_particuliers'),
  projet('P6', '2026-07-01', '2026-07-02', 'actif'),
  projet('P7', '2026-08-01', null, 'perdu', 'abandon'),
  projet('P8', '2026-09-01', null, 'actif'),
  // Hors période : estimé en juin 2025.
  projet('P9', '2025-06-01', '2025-06-10', 'gagne'),
]

const mandat = (
  id: string,
  le: string,
  type: string,
  etat: string,
  honoraires: number | null,
  vendu: boolean,
) =>
  dossier('mandat', {
    id,
    bienId: `bien-${id}`,
    titre: `${id} avenue Imaginaire, Villefictive`,
    le,
    type,
    etat,
    honoraires,
    vendu,
  })

export const MANDATS: Dossier[] = [
  mandat('M1', '2026-02-15', 'exclusif', 'vendu', 10000, true),
  mandat('M2', '2026-03-10', 'simple', 'actif', 8000, true),
  mandat('M3', '2026-01-10', 'exclusif', 'expire', 6000, false),
  mandat('M4', '2026-09-01', 'semi_exclusif', 'actif', 12000, false),
  mandat('M5', '2026-10-01', 'simple', 'actif', null, false),
]

export const VENTES: Dossier[] = [
  dossier('vente', {
    id: 'V1',
    titre: '1 place Inventée, Villefictive',
    mandatLe: '2026-02-15',
    le: '2026-04-15',
    etat: 'vendue',
    compromisLe: '2026-05-01',
    finLe: '2026-07-15',
    encaisseLe: '2026-07-20',
    honoraires: 10000,
    part: 7000,
  }),
  dossier('vente', {
    id: 'V2',
    titre: '2 place Inventée, Villefictive',
    mandatLe: '2026-03-10',
    le: '2026-05-09',
    etat: 'en_cours',
    compromisLe: '2026-06-01',
    prevuLe: '2027-01-20',
    honoraires: 8000,
    part: 5000,
  }),
  dossier('vente', {
    id: 'V3',
    titre: '3 place Inventée, Villefictive',
    mandatLe: '2026-01-01',
    le: '2026-06-01',
    etat: 'annulee',
    motif: 'refus_pret',
    honoraires: 9000,
  }),
  dossier('vente', {
    id: 'V4',
    titre: '4 place Inventée, Villefictive',
    mandatLe: '2026-08-01',
    le: '2026-11-30',
    etat: 'en_cours',
    honoraires: 6000,
  }),
]

export const OFFRES_ET_VISITES: Dossier[] = [
  dossier('offre', { id: 'O1', bienId: 'B1', titre: 'Bien B1', le: '2026-04-10', etat: 'refusee' }),
  dossier('offre', {
    id: 'O2',
    bienId: 'B1',
    titre: 'Bien B1',
    le: '2026-04-14',
    etat: 'acceptee',
  }),
  dossier('offre', {
    id: 'O3',
    bienId: 'B2',
    titre: 'Bien B2',
    le: '2026-05-05',
    etat: 'en_cours',
  }),
  dossier('offre', { id: 'O4', bienId: 'B2', titre: 'Bien B2', le: '2025-01-01', etat: 'refusee' }),
  dossier('visites', { bienId: 'B1', titre: 'Bien B1', le: '2026-04-01', nombre: 3 }),
  dossier('visites', { bienId: 'B1', titre: 'Bien B1', le: '2026-04-05', nombre: 2 }),
  dossier('visites', { bienId: 'B2', titre: 'Bien B2', le: '2026-05-01', nombre: 4 }),
]

export const JEU: Dossier[] = [...PROJETS, ...MANDATS, ...VENTES, ...OFFRES_ET_VISITES]

/** Un objectif 2026 de 60 000 €, taux mandats → ventes de 50 %. */
export const OBJECTIF_2026: Objectif = {
  id: 'objectif-2026',
  user_id: 'compte',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  annee: 2026,
  honoraires_vises: 60000,
  honoraire_moyen: 6000,
  taux_contacts_estimations: 10,
  taux_estimations_mandats: 40,
  taux_mandats_ventes: 50,
  effort_appels: null,
  effort_portes: null,
  effort_contacts: null,
  effort_estimations: null,
}
