import { ajouterJours, ajouterMois } from '../../lib/dates'
import type { CategorieTache } from '../taches/taches'
import type { IdRegle, ReglagesAutomatisations } from './regles'

/**
 * Le moteur d'automatisations : un déclencheur, des tâches créées. Fonctions pures, qui
 * décrivent exactement ce que fait la base (migrations 0025 et 0026) : mêmes titres, mêmes
 * délais, mêmes clés. L'application s'en sert pour annoncer ce qui va être créé (boucle de
 * relance) et les tests s'en servent pour fixer chaque règle.
 *
 * Deux garanties :
 *   - une règle désactivée ne crée rien ;
 *   - chaque tâche porte une clé (règle, événement, suite) : la base ne crée jamais deux
 *     tâches de même clé, si bien qu'un événement déclenché deux fois ne double rien.
 */

/** Une tâche que la règle crée, telle que la base l'enregistre. */
export type TacheAutomatique = {
  regle: IdRegle
  /** Clé de déclenchement : « règle:événement:suite » (`taches.automatisation_cle`). */
  cle: string
  titre: string
  categorie: CategorieTache
  priorite: 1 | 2 | 3
  echeance: string
  contactId: string | null
  bienId: string | null
  projetVendeurId: string | null
  projetAcquereurId: string | null
}

/** Une partie d'une vente : le contact et son projet. */
export type PartieVente = { contactId: string; projetId: string | null }

/** Ce qui déclenche une règle. */
export type Evenement =
  | {
      genre: 'estimation_realisee'
      /** Jour de l'estimation (tâche cochée aujourd'hui, ou estimation du jour au journal). */
      jour: string
      contactId: string | null
      bienId: string | null
      projetVendeurId: string | null
    }
  | {
      genre: 'visite_terminee'
      tacheId: string
      contactId: string | null
      bienId: string | null
      projetVendeurId: string | null
      projetAcquereurId: string | null
    }
  | {
      genre: 'acte_signe'
      transactionId: string
      acteLe: string
      bienId: string | null
      vendeur: PartieVente | null
      acquereur: PartieVente | null
    }
  | {
      genre: 'compte_rendu_vendeur'
      mandatId: string
      /** Début du mandat, ou jour où le compte rendu précédent a été clos. */
      depuis: string
      contactId: string | null
      bienId: string | null
      projetVendeurId: string | null
    }

const plusTard = (a: string, b: string) => (a > b ? a : b)

const SANS_LIENS = {
  contactId: null,
  bienId: null,
  projetVendeurId: null,
  projetAcquereurId: null,
}

function estimation(
  e: Extract<Evenement, { genre: 'estimation_realisee' }>,
  delais: Record<string, number>,
  aujourdhui: string,
): TacheAutomatique[] {
  const sujet = e.projetVendeurId ?? e.bienId ?? e.contactId
  if (sujet === null) return []
  const liens = {
    ...SANS_LIENS,
    contactId: e.contactId,
    bienId: e.bienId,
    projetVendeurId: e.projetVendeurId,
  }
  const date = (cle: string, defaut: number) =>
    plusTard(ajouterJours(e.jour, delais[cle] ?? defaut), aujourdhui)
  return [
    {
      regle: 'estimation_realisee',
      cle: `estimation_realisee:${sujet}:${e.jour}:avis_valeur`,
      titre: 'Envoyer l’avis de valeur',
      categorie: 'administratif',
      priorite: 1,
      echeance: date('avis_valeur', 2),
      ...liens,
    },
    {
      regle: 'estimation_realisee',
      cle: `estimation_realisee:${sujet}:${e.jour}:rappel_vendeur`,
      titre: 'Rappeler le vendeur après l’estimation',
      categorie: 'relance',
      priorite: 2,
      echeance: date('rappel_vendeur', 7),
      ...liens,
    },
  ]
}

function visite(
  e: Extract<Evenement, { genre: 'visite_terminee' }>,
  delais: Record<string, number>,
  aujourdhui: string,
): TacheAutomatique[] {
  if (e.contactId === null) return []
  const liens = {
    contactId: e.contactId,
    bienId: e.bienId,
    projetVendeurId: e.projetVendeurId,
    projetAcquereurId: e.projetAcquereurId,
  }
  return [
    {
      regle: 'visite_terminee',
      cle: `visite_terminee:${e.tacheId}:compte_rendu`,
      titre: 'Recueillir le compte rendu de la visite',
      categorie: 'relance',
      priorite: 1,
      echeance: ajouterJours(aujourdhui, delais.compte_rendu ?? 0),
      ...liens,
    },
    {
      regle: 'visite_terminee',
      cle: `visite_terminee:${e.tacheId}:rappel_acquereur`,
      titre: 'Rappeler l’acquéreur après la visite',
      categorie: 'relance',
      priorite: 2,
      echeance: ajouterJours(aujourdhui, delais.rappel_acquereur ?? 1),
      ...liens,
    },
  ]
}

function acte(
  e: Extract<Evenement, { genre: 'acte_signe' }>,
  delais: Record<string, number>,
  aujourdhui: string,
): TacheAutomatique[] {
  const parties: { partie: PartieVente; role: 'vendeur' | 'acquereur' }[] = []
  if (e.vendeur !== null) parties.push({ partie: e.vendeur, role: 'vendeur' })
  if (e.acquereur !== null) parties.push({ partie: e.acquereur, role: 'acquereur' })
  return parties.flatMap(({ partie, role }) => {
    const liens = {
      contactId: partie.contactId,
      bienId: e.bienId,
      projetVendeurId: role === 'vendeur' ? partie.projetId : null,
      projetAcquereurId: role === 'acquereur' ? partie.projetId : null,
    }
    const cle = (suite: string) => `acte_signe:${e.transactionId}:${partie.contactId}:${suite}`
    const suites: [string, string, 2 | 3, string][] = [
      [
        'avis_client',
        'Demander un avis client',
        2,
        ajouterJours(e.acteLe, delais.avis_client ?? 7),
      ],
      [
        'recommandation',
        'Demander une recommandation',
        2,
        ajouterJours(e.acteLe, delais.recommandation ?? 30),
      ],
      [
        'nouvelles',
        'Prendre des nouvelles du client',
        3,
        ajouterMois(e.acteLe, delais.nouvelles ?? 6),
      ],
      [
        'anniversaire',
        role === 'vendeur'
          ? 'Anniversaire de la vente : prendre des nouvelles'
          : 'Anniversaire de l’achat : prendre des nouvelles',
        3,
        ajouterMois(e.acteLe, 12),
      ],
    ]
    return suites.map(([suite, titre, priorite, date]) => ({
      regle: 'acte_signe' as const,
      cle: cle(suite),
      titre,
      categorie: 'relance' as const,
      priorite,
      echeance: plusTard(date, aujourdhui),
      ...liens,
    }))
  })
}

function compteRendu(
  e: Extract<Evenement, { genre: 'compte_rendu_vendeur' }>,
  delais: Record<string, number>,
  aujourdhui: string,
): TacheAutomatique[] {
  const echeance = plusTard(ajouterJours(e.depuis, delais.frequence ?? 15), aujourdhui)
  // La base n'enregistre pas cette clé : elle garde au plus une tâche de compte rendu à
  // faire par mandat, ce qui revient au même.
  return [
    {
      regle: 'compte_rendu_vendeur',
      cle: `compte_rendu_vendeur:${e.mandatId}:${echeance}`,
      titre: 'Compte rendu au vendeur',
      categorie: 'administratif',
      priorite: 2,
      echeance,
      contactId: e.contactId,
      bienId: e.bienId,
      projetVendeurId: e.projetVendeurId,
      projetAcquereurId: null,
    },
  ]
}

/** Les tâches que crée un événement, selon les réglages. Rien si la règle est désactivée. */
export function planifier(
  evenement: Evenement,
  reglages: ReglagesAutomatisations,
  aujourdhui: string,
): TacheAutomatique[] {
  const reglage = reglages[evenement.genre]
  if (!reglage.active) return []
  switch (evenement.genre) {
    case 'estimation_realisee':
      return estimation(evenement, reglage.delais, aujourdhui)
    case 'visite_terminee':
      return visite(evenement, reglage.delais, aujourdhui)
    case 'acte_signe':
      return acte(evenement, reglage.delais, aujourdhui)
    case 'compte_rendu_vendeur':
      return compteRendu(evenement, reglage.delais, aujourdhui)
  }
}

/**
 * Ajoute des tâches à une liste sans jamais doubler une clé : ce que fait la base quand un
 * événement se déclenche plusieurs fois.
 */
export function ajouterSansDoublon(
  existantes: readonly TacheAutomatique[],
  nouvelles: readonly TacheAutomatique[],
): TacheAutomatique[] {
  const cles = new Set(existantes.map((tache) => tache.cle))
  const ajout: TacheAutomatique[] = []
  for (const tache of nouvelles) {
    if (cles.has(tache.cle)) continue
    cles.add(tache.cle)
    ajout.push(tache)
  }
  return [...existantes, ...ajout]
}

// ---------------------------------------------------------------------------
// Règles sans tâche : alertes de mandat, délais de l'échéancier
// ---------------------------------------------------------------------------

/**
 * Le palier d'alerte d'un mandat à `jours` de sa fin : `null` s'il n'est pas encore signalé
 * (ou si la règle est désactivée), sinon le premier palier, le second, ou 0 (échu).
 */
export function palierMandat(
  jours: number,
  reglages: ReglagesAutomatisations,
): { palier: number; premier: boolean } | null {
  const reglage = reglages.alertes_mandat
  if (!reglage.active) return null
  const premiere = reglage.delais.premiere ?? 30
  const seconde = Math.min(reglage.delais.seconde ?? 15, premiere)
  if (jours > premiere) return null
  if (jours < 0) return { palier: 0, premier: false }
  return jours <= seconde
    ? { palier: seconde, premier: false }
    : { palier: premiere, premier: true }
}

/** Les délais de l'échéancier du compromis, en jours après sa date. */
export function delaisEcheancier(reglages: ReglagesAutomatisations): {
  depotPret: number
  obtentionPret: number
  acte: number
} {
  const delais = reglages.echeancier_compromis.delais
  return {
    depotPret: delais.depot_pret ?? 10,
    obtentionPret: delais.obtention_pret ?? 45,
    acte: delais.acte ?? 90,
  }
}

/** Vrai si la boucle de relance doit proposer la prochaine relance à la date de la température. */
export function relanceProposee(reglages: ReglagesAutomatisations): boolean {
  return reglages.relance_suivante.active
}

/** Jours entre deux comptes rendus au vendeur, tels que réglés (15 par défaut). */
export function frequenceCompteRendu(reglages: ReglagesAutomatisations | null): number {
  return reglages?.compte_rendu_vendeur.delais.frequence ?? 15
}

/** Vrai si les contacts sans prochaine action sont signalés sur l'écran Aujourd'hui. */
export function revueSansActionActive(reglages: ReglagesAutomatisations): boolean {
  return reglages.revue_sans_action.active
}
