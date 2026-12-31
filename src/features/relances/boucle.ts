import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, type Resultat } from '../../lib/donnees'
import { ajouterJours, estDateValide, estHeureValide } from '../../lib/dates'
import type { Database } from '../../lib/types-base'
import {
  colonnesVisite,
  COMPTE_RENDU_VISITE_VIDE,
  LONGUEUR_MAX_COMPTE_RENDU,
  RESULTATS_APPEL,
  type CompteRenduVisite,
  type ResultatAppel,
  type TypeActivite,
} from '../activites/activites'
import {
  raisonRefusApresVisite,
  type RaisonRefus,
  reactionApresVisite,
  type Reaction,
} from '../acquereurs/biens-proposes'
import { nomComplet, TEMPERATURES, type Contact, type Temperature } from '../contacts/contacts'
import {
  LONGUEURS_MAX_TACHE,
  suivanteDeSerie,
  type CategorieTache,
  type Tache,
} from '../taches/taches'
import { planifier } from '../automatisations/moteur'
import { nomRegle, type IdRegle, type ReglagesAutomatisations } from '../automatisations/regles'
import { proposerRelance, type DelaisRelance } from './delais'

/**
 * Boucle de relance : une tâche liée à un contact est faite. Un seul écran, en trois
 * temps — le résultat, un compte rendu court, la prochaine action préremplie — pour tenir
 * les deux règles du cadrage : clôturer une tâche crée une activité et propose aussitôt la
 * suivante ; aucun contact sans prochaine action datée.
 */

/** Les résultats proposés pour une relance par téléphone. */
export const RESULTATS_RELANCE = RESULTATS_APPEL.filter((option) => option.valeur !== 'rappeler')

/** L'activité qu'une tâche faite inscrit au journal, selon sa catégorie. */
const TYPE_PAR_CATEGORIE: Record<CategorieTache, TypeActivite> = {
  relance: 'appel',
  prospection: 'appel',
  rendez_vous: 'rendez_vous',
  visite: 'visite',
  estimation: 'estimation',
  administratif: 'autre',
  autre: 'autre',
}

export function typeActiviteDeTache(categorie: string): TypeActivite {
  return categorie in TYPE_PAR_CATEGORIE ? TYPE_PAR_CATEGORIE[categorie as CategorieTache] : 'autre'
}

/** Titre proposé pour la prochaine relance : « Relancer Camille Fictif ». */
export function titreRelance(contact: Contact): string {
  return `Relancer ${nomComplet(contact)}`.slice(0, LONGUEURS_MAX_TACHE.titre)
}

/** Après une visite, l'acquéreur est rappelé le lendemain (cadrage, automatisations). */
export const JOURS_RAPPEL_APRES_VISITE = 1

/** Titre proposé après une visite : « Rappeler Camille Fictif après la visite ». */
export function titreRappelVisite(contact: Contact): string {
  return `Rappeler ${nomComplet(contact)} après la visite`.slice(0, LONGUEURS_MAX_TACHE.titre)
}

/**
 * Une action déjà prévue pour le contact une fois la tâche close. `regle` : elle sera créée
 * par une automatisation au moment de l'enregistrement (rappel après une visite, avis de
 * valeur après une estimation).
 */
export type SuitePrevue = { titre: string; echeance: string; serie: boolean; regle?: string }

/**
 * Ce que les automatisations créeront en clôturant la tâche (estimation, visite) : la tâche la
 * plus proche, hors demande de compte rendu à chaud (le compte rendu saisi ici la clôt).
 * `null` si la règle est désactivée ou ne concerne pas la tâche.
 */
export function suiteAutomatique(
  tache: Tache,
  reglages: ReglagesAutomatisations,
  aujourdhui: string,
): SuitePrevue | null {
  const creees =
    tache.categorie === 'estimation'
      ? planifier(
          {
            genre: 'estimation_realisee',
            jour: aujourdhui,
            contactId: tache.contact_id,
            bienId: tache.bien_id,
            projetVendeurId: tache.projet_vendeur_id,
          },
          reglages,
          aujourdhui,
        )
      : tache.categorie === 'visite'
        ? planifier(
            {
              genre: 'visite_terminee',
              tacheId: tache.id,
              contactId: tache.contact_id,
              bienId: tache.bien_id,
              projetVendeurId: tache.projet_vendeur_id,
              projetAcquereurId: tache.projet_acquereur_id,
            },
            reglages,
            aujourdhui,
          ).filter((creee) => !creee.cle.endsWith(':compte_rendu'))
        : []
  const premiere = [...creees].sort((a, b) => a.echeance.localeCompare(b.echeance))[0]
  if (premiere === undefined) return null
  return {
    titre: premiere.titre,
    echeance: premiere.echeance,
    serie: false,
    regle: nomRegle(premiere.regle) ?? undefined,
  }
}

/** La plus proche de deux suites, l'une ou l'autre pouvant manquer. */
export function plusProcheSuite(a: SuitePrevue | null, b: SuitePrevue | null): SuitePrevue | null {
  if (a === null) return b
  if (b === null) return a
  return b.echeance < a.echeance ? b : a
}

/**
 * Ce qui restera prévu pour le contact quand la tâche sera faite : l'occurrence suivante
 * d'une série, ou une autre tâche à faire déjà liée au contact. La plus proche des deux ;
 * `null` s'il n'y a rien.
 */
export function suitePrevue(
  tache: Tache,
  autres: readonly Tache[],
  aujourdhui: string,
): SuitePrevue | null {
  const candidates: SuitePrevue[] = autres
    .filter((autre) => autre.id !== tache.id && autre.etat === 'a_faire')
    .map((autre) => ({ titre: autre.titre, echeance: autre.echeance, serie: false }))
  const suivante = suivanteDeSerie(tache, aujourdhui)
  if (suivante !== null) {
    candidates.push({ titre: tache.titre, echeance: suivante.echeance, serie: true })
  }
  return candidates.sort((a, b) => a.echeance.localeCompare(b.echeance))[0] ?? null
}

/**
 * Ce qu'il advient du contact après la tâche :
 *   - `planifier` : une nouvelle tâche est créée (le cas ordinaire) ;
 *   - `deja_prevue` : rien de plus, une autre action reste prévue ;
 *   - `aucune` : rien n'est prévu, refus confirmé : la fiche est marquée « sans prochaine
 *     action ».
 */
export type ModeSuite = 'planifier' | 'deja_prevue' | 'aucune'

/** L'écran de la boucle, tel qu'il est saisi. */
export type BrouillonBoucle = {
  type: TypeActivite
  resultat: ResultatAppel | ''
  compteRendu: string
  mode: ModeSuite
  /** Température du contact, modifiable pendant la boucle ; vide si elle n'est pas connue. */
  temperature: Temperature | ''
  titre: string
  categorie: CategorieTache
  echeance: string
  /** `HH:MM`, ou vide. */
  heure: string
  motif: string
  /** Compte rendu structuré, quand ce qui a été fait est une visite. */
  visite: CompteRenduVisite
  /**
   * Réaction au bien visité, dans la sélection du projet d'achat : choisie à la main, ou
   * `null` pour suivre ce que suggère le compte rendu (`reactionApresVisite`).
   */
  reactionBien: Reaction | 'inchangee' | null
  /** Raison d'un refus, corrigée à la main ; `null` : elle suit les points négatifs. */
  raisonRefus: RaisonRefus | null
}

/** La visite porte sur un bien d'un projet d'achat : sa réaction peut se mettre à jour. */
export function visiteDeProjetAcquereur(
  tache: Pick<Tache, 'projet_acquereur_id' | 'bien_id'>,
  type: TypeActivite,
): boolean {
  return type === 'visite' && tache.projet_acquereur_id !== null && tache.bien_id !== null
}

/** La réaction qui sera enregistrée : celle choisie, sinon celle que suggère le compte rendu. */
export function reactionBienRetenue(brouillon: BrouillonBoucle): Reaction | 'inchangee' {
  return brouillon.reactionBien ?? reactionApresVisite(brouillon.visite) ?? 'inchangee'
}

/** La raison du refus : celle corrigée à la main, sinon les points négatifs de la visite. */
export function raisonRefusRetenue(
  brouillon: Pick<BrouillonBoucle, 'raisonRefus' | 'visite'>,
): RaisonRefus {
  return raisonRefusApresVisite({
    pointsNegatifs: brouillon.raisonRefus ?? brouillon.visite.pointsNegatifs,
  })
}

export type ErreursBoucle = Partial<
  Record<'compteRendu' | 'titre' | 'echeance' | 'heure' | 'mode', string>
>

function temperatureConnue(valeur: string | null): Temperature | '' {
  return TEMPERATURES.find((option) => option.valeur === valeur)?.valeur ?? ''
}

/**
 * L'écran prérempli : l'activité qui correspond à la tâche, et une relance à la date que
 * donne la température du contact. Si une autre action reste prévue, rien de plus n'est
 * proposé par défaut.
 */
export function brouillonBoucle(
  tache: Tache,
  contact: Contact,
  contexte: {
    aujourdhui: string
    delais: DelaisRelance
    suite: SuitePrevue | null
    /** Règle « Relance suivante » active (par défaut) : la date est proposée. */
    relanceProposee?: boolean
  },
): BrouillonBoucle {
  const proposee = contexte.relanceProposee ?? true
  const temperature = temperatureConnue(contact.temperature)
  const visite = tache.categorie === 'visite'
  return {
    type: typeActiviteDeTache(tache.categorie),
    resultat: '',
    compteRendu: '',
    mode: contexte.suite === null ? 'planifier' : 'deja_prevue',
    temperature,
    // Après une visite : rappeler l'acquéreur dès le lendemain, quelle que soit sa température.
    titre: visite ? titreRappelVisite(contact) : titreRelance(contact),
    categorie: 'relance',
    // Règle « Relance suivante » désactivée : pas de date proposée, elle se choisit.
    echeance: visite
      ? ajouterJours(contexte.aujourdhui, JOURS_RAPPEL_APRES_VISITE)
      : proposee
        ? proposerRelance(contexte.aujourdhui, temperature || null, contexte.delais).echeance
        : '',
    heure: '',
    motif: '',
    visite: COMPTE_RENDU_VISITE_VIDE,
    reactionBien: null,
    raisonRefus: null,
  }
}

/** Ce qui est envoyé à la base (fonction `boucler_tache`). */
export type ParametresBoucle = Database['public']['Functions']['boucler_tache']['Args']

/**
 * Vérifie l'écran et prépare l'envoi. La prochaine action se prévoit à partir
 * d'aujourd'hui ; « rien de plus » n'est possible que si une autre action reste prévue.
 * La température n'est envoyée que si elle a changé.
 */
export function preparerBoucle(
  brouillon: BrouillonBoucle,
  contexte: {
    tache: Tache
    contact: Contact
    aujourdhui: string
    suite: SuitePrevue | null
    relanceProposee?: boolean
  },
): { ok: true; parametres: ParametresBoucle } | { ok: false; erreurs: ErreursBoucle } {
  const { tache, contact, aujourdhui, suite } = contexte
  const erreurs: ErreursBoucle = {}
  const compteRendu = brouillon.compteRendu.trim()
  if (compteRendu.length > LONGUEUR_MAX_COMPTE_RENDU) {
    erreurs.compteRendu = `${LONGUEUR_MAX_COMPTE_RENDU} caractères au plus.`
  }

  const planifier = brouillon.mode === 'planifier'
  const titre = brouillon.titre.trim()
  const heure = brouillon.heure.trim()
  if (planifier) {
    if (titre === '') erreurs.titre = 'Indiquez la prochaine action.'
    else if (titre.length > LONGUEURS_MAX_TACHE.titre) {
      erreurs.titre = `${LONGUEURS_MAX_TACHE.titre} caractères au plus.`
    }
    if (!estDateValide(brouillon.echeance)) erreurs.echeance = 'Choisissez une date.'
    else if (brouillon.echeance < aujourdhui) {
      erreurs.echeance = 'La prochaine action se prévoit à partir d’aujourd’hui.'
    }
    if (heure !== '' && !estHeureValide(heure)) erreurs.heure = 'Heure illisible. Exemple : 14:30.'
  }
  if (brouillon.mode === 'deja_prevue' && suite === null) {
    erreurs.mode =
      'Aucune autre action n’est prévue : prévoyez la suite, ou confirmez qu’il n’y en aura pas.'
  }

  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }

  const serie = suivanteDeSerie(tache, aujourdhui)
  const regle = regleDeLaRelance(brouillon, contexte)
  const visite = colonnesVisite(brouillon.type, brouillon.visite)
  const temperature =
    brouillon.temperature !== '' && brouillon.temperature !== contact.temperature
      ? brouillon.temperature
      : undefined

  return {
    ok: true,
    parametres: {
      p_id: tache.id,
      p_type: brouillon.type,
      ...(brouillon.type === 'appel' && brouillon.resultat !== ''
        ? { p_resultat: brouillon.resultat }
        : {}),
      p_compte_rendu: compteRendu,
      ...(serie === null
        ? {}
        : { p_suivante_echeance: serie.echeance, p_suivante_rang: serie.rang }),
      ...(planifier
        ? {
            p_prochaine_titre: titre,
            p_prochaine_categorie: brouillon.categorie,
            p_prochaine_echeance: brouillon.echeance,
            ...(heure === '' ? {} : { p_prochaine_heure: heure }),
            p_prochaine_motif: brouillon.motif.trim().slice(0, LONGUEURS_MAX_TACHE.motif),
            ...(regle === null ? {} : { p_prochaine_automatisation: regle }),
          }
        : {}),
      ...(temperature === undefined ? {} : { p_temperature: temperature }),
      p_sans_prochaine_action: brouillon.mode === 'aucune',
      ...reactionEnvoyee(brouillon, tache),
      ...(brouillon.type === 'visite'
        ? {
            p_visite_points_positifs: visite.visite_points_positifs,
            p_visite_points_negatifs_choix: visite.visite_points_negatifs_choix,
            p_visite_points_negatifs: visite.visite_points_negatifs,
            ...(visite.visite_interet === null ? {} : { p_visite_interet: visite.visite_interet }),
            ...(visite.visite_suite === null ? {} : { p_visite_suite: visite.visite_suite }),
          }
        : {}),
    },
  }
}

/**
 * La règle à mentionner sur la prochaine action : « Relance suivante » quand la relance
 * proposée par la règle (titre « Relancer … ») est gardée et que la règle est active.
 */
export function regleDeLaRelance(
  brouillon: BrouillonBoucle,
  contexte: { contact: Contact; relanceProposee?: boolean },
): IdRegle | null {
  if (brouillon.mode !== 'planifier' || contexte.relanceProposee === false) return null
  return brouillon.titre.trim() === titreRelance(contexte.contact) ? 'relance_suivante' : null
}

/** Les paramètres de la réaction au bien visité ; rien si elle reste inchangée. */
function reactionEnvoyee(
  brouillon: BrouillonBoucle,
  tache: Tache,
): { p_reaction_bien?: Reaction; p_raison_refus_choix?: string[]; p_raison_refus?: string } {
  if (!visiteDeProjetAcquereur(tache, brouillon.type)) return {}
  const reaction = reactionBienRetenue(brouillon)
  if (reaction === 'inchangee') return {}
  if (reaction !== 'refuse') return { p_reaction_bien: reaction }
  const raison = raisonRefusRetenue(brouillon)
  return {
    p_reaction_bien: reaction,
    p_raison_refus_choix: raison.choix,
    p_raison_refus: raison.precision,
  }
}

/**
 * Enregistre la boucle en une seule opération : tâche faite, activité au journal,
 * prochaine action (ou refus confirmé). Renvoie les tâches créées (suite de la série,
 * prochaine action).
 */
export async function bouclerTache(
  client: SupabaseClient,
  parametres: ParametresBoucle,
): Promise<Resultat<Tache[]>> {
  const resultat = await appeler(client, 'boucler_tache', parametres)
  if (!resultat.ok && resultat.erreur.genre === 'invalide') {
    return {
      ok: false,
      erreur: {
        genre: 'invalide',
        message:
          'La base a refusé l’enregistrement : la tâche a peut-être déjà été close, depuis un autre appareil. Rechargez la page.',
      },
    }
  }
  return resultat
}
