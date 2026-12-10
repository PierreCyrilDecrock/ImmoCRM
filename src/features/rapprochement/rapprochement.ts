import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, listerPage, type Resultat } from '../../lib/donnees'
import { formaterPrix } from '../../lib/nombres'
import type { ProjetAcquereur } from '../acquereurs/pipeline-acquereur'
import type { Bien } from '../biens/biens'
import { nomComplet, type Contact } from '../contacts/contacts'
import { fichesDe, lireFiches } from '../liens/fiches-liees'
import { LONGUEURS_MAX_TACHE, type Tache } from '../taches/taches'
import { lireCriteres, type Critere } from './score'

/**
 * Lecture des rapprochements calculés par la base (migrations 0027 à 0029) et geste
 * « Proposer ce bien ». Voir `score.ts` pour le calcul.
 */

/** Un acquéreur correspondant à un bien (fiche Bien). */
export type AcquereurCorrespondant = {
  projet: ProjetAcquereur
  contact: Contact | null
  score: number
  criteres: Critere[]
  /** Déjà proposé à ce prix, plus élevé : reproposé après une baisse. `null` : jamais proposé. */
  prixPropose: number | null
}

/** Un bien correspondant à un projet acquéreur. */
export type BienCorrespondant = {
  bien: Bien
  score: number
  criteres: Critere[]
  prixPropose: number | null
}

/** Nombre de lignes lues pour une fiche. */
export const LIMITE_CORRESPONDANTS = 50

async function lireProjets(
  client: SupabaseClient,
  ids: readonly string[],
): Promise<Resultat<Map<string, ProjetAcquereur>>> {
  if (ids.length === 0) return { ok: true, donnees: new Map() }
  const lus = await listerPage(client, 'projets_acquereurs', {
    filtres: [{ colonne: 'id', genre: 'parmi', valeur: [...ids] }],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: ids.length,
  })
  if (!lus.ok) return lus
  return { ok: true, donnees: new Map(lus.donnees.lignes.map((p) => [p.id, p])) }
}

/** Les acquéreurs à qui proposer un bien, du meilleur score au moins bon. */
export async function listerAcquereursCorrespondants(
  client: SupabaseClient,
  bienId: string,
): Promise<Resultat<AcquereurCorrespondant[]>> {
  const lignes = await appeler(client, 'acquereurs_correspondants', {
    p_bien: bienId,
    p_limite: LIMITE_CORRESPONDANTS,
  })
  if (!lignes.ok) return lignes
  const [projets, fiches] = await Promise.all([
    lireProjets(
      client,
      lignes.donnees.map((l) => l.projet_acquereur_id),
    ),
    lireFiches(
      client,
      lignes.donnees.map((l) => ({ contact_id: l.contact_id, bien_id: null })),
    ),
  ])
  if (!projets.ok) return projets
  if (!fiches.ok) return fiches
  return {
    ok: true,
    donnees: lignes.donnees.flatMap((ligne) => {
      const projet = projets.donnees.get(ligne.projet_acquereur_id)
      if (projet === undefined) return []
      return [
        {
          projet,
          contact: fichesDe({ contact_id: ligne.contact_id, bien_id: null }, fiches.donnees)
            .contact,
          score: ligne.score,
          criteres: lireCriteres(ligne.criteres),
          prixPropose: ligne.prix_propose,
        },
      ]
    }),
  }
}

/** Les biens en mandat à proposer à un acquéreur, du meilleur score au moins bon. */
export async function listerBiensCorrespondants(
  client: SupabaseClient,
  projetId: string,
): Promise<Resultat<BienCorrespondant[]>> {
  const lignes = await appeler(client, 'biens_correspondants', {
    p_projet: projetId,
    p_limite: LIMITE_CORRESPONDANTS,
  })
  if (!lignes.ok) return lignes
  const fiches = await lireFiches(
    client,
    lignes.donnees.map((l) => ({ contact_id: null, bien_id: l.bien_id })),
  )
  if (!fiches.ok) return fiches
  return {
    ok: true,
    donnees: lignes.donnees.flatMap((ligne) => {
      const bien = fiches.donnees.biens.get(ligne.bien_id)
      if (bien === undefined) return []
      return [
        {
          bien,
          score: ligne.score,
          criteres: lireCriteres(ligne.criteres),
          prixPropose: ligne.prix_propose,
        },
      ]
    }),
  }
}

// ---------------------------------------------------------------------------
// Proposer ce bien
// ---------------------------------------------------------------------------

/** Ce que dit la tâche de contact créée en proposant un bien. */
export function texteTacheProposition(contexte: {
  bien: Pick<Bien, 'adresse' | 'prix'>
  contact: Contact | null
  score: number
  prixPropose: number | null
}): { titre: string; motif: string } {
  const { bien, contact, score, prixPropose } = contexte
  const qui = contact === null ? '' : ` à ${nomComplet(contact)}`
  const motif = [`Correspond à ${score} % à sa recherche.`]
  if (prixPropose !== null && bien.prix !== null && bien.prix < prixPropose) {
    motif.push(
      `Baisse de prix : proposé à ${formaterPrix(prixPropose)}, désormais ${formaterPrix(bien.prix)}.`,
    )
  }
  return {
    titre: `Proposer ${bien.adresse}${qui}`.slice(0, LONGUEURS_MAX_TACHE.titre),
    motif: motif.join(' ').slice(0, LONGUEURS_MAX_TACHE.motif),
  }
}

/**
 * Propose un bien en une opération : il entre dans la sélection du projet (ou y est reproposé
 * après une baisse de prix) et une tâche de contact est créée pour aujourd'hui.
 */
export async function proposerBienCorrespondant(
  client: SupabaseClient,
  contexte: {
    projetId: string
    bien: Pick<Bien, 'id' | 'adresse' | 'prix'>
    contact: Contact | null
    score: number
    prixPropose: number | null
  },
): Promise<Resultat<Tache>> {
  const { titre, motif } = texteTacheProposition(contexte)
  const resultat = await appeler(client, 'proposer_bien_correspondant', {
    p_projet: contexte.projetId,
    p_bien: contexte.bien.id,
    p_titre: titre,
    p_motif: motif,
  })
  if (!resultat.ok) return resultat
  const tache = resultat.donnees[0]
  return tache === undefined
    ? { ok: false, erreur: { genre: 'inconnue', message: 'Le bien n’a pas été proposé.' } }
    : { ok: true, donnees: tache }
}

// ---------------------------------------------------------------------------
// Bloc Nouveautés de l'écran Aujourd'hui
// ---------------------------------------------------------------------------

/** Une ligne renvoyée par `rapprochements_nouveaux`. */
export type LigneRapprochementNouveau = {
  bien_id: string
  evenement: string
  evenement_le: string
  ancien_prix: number | null
  projet_acquereur_id: string
  contact_id: string
  score: number
  prix_propose: number | null
  total: number
}

/** Un acquéreur à qui proposer le bien. */
export type AcquereurAProposer = {
  projetId: string
  contact: Contact | null
  score: number
  prixPropose: number | null
}

/** Un bien entré en mandat ou baissé de prix, et les acquéreurs à qui le proposer. */
export type BienAProposer = {
  bien: Bien | null
  bienId: string
  evenement: 'mandat' | 'baisse'
  le: string
  ancienPrix: number | null
  acquereurs: AcquereurAProposer[]
}

/** Regroupe les lignes par bien, dans l'ordre reçu (le plus récent d'abord). */
export function grouperParBien(
  lignes: readonly LigneRapprochementNouveau[],
  fiches: {
    contact: (id: string) => Contact | null
    bien: (id: string) => Bien | null
  },
): BienAProposer[] {
  const groupes = new Map<string, BienAProposer>()
  for (const ligne of lignes) {
    let groupe = groupes.get(ligne.bien_id)
    if (groupe === undefined) {
      groupe = {
        bien: fiches.bien(ligne.bien_id),
        bienId: ligne.bien_id,
        evenement: ligne.evenement === 'baisse' ? 'baisse' : 'mandat',
        le: ligne.evenement_le,
        ancienPrix: ligne.ancien_prix,
        acquereurs: [],
      }
      groupes.set(ligne.bien_id, groupe)
    }
    groupe.acquereurs.push({
      projetId: ligne.projet_acquereur_id,
      contact: fiches.contact(ligne.contact_id),
      score: ligne.score,
      prixPropose: ligne.prix_propose,
    })
  }
  return [...groupes.values()]
}

/** « Entré en mandat le 8 déc. », « Baisse de prix : 250 000 € → 235 000 € ». */
export function libelleEvenement(
  groupe: Pick<BienAProposer, 'evenement' | 'ancienPrix'> & { prix: number | null },
  formaterJour: () => string,
): string {
  if (groupe.evenement === 'baisse' && groupe.ancienPrix !== null && groupe.prix !== null) {
    return `Baisse de prix : ${formaterPrix(groupe.ancienPrix)} → ${formaterPrix(groupe.prix)}`
  }
  if (groupe.evenement === 'baisse') return `Baisse de prix le ${formaterJour()}`
  return `Entré en mandat le ${formaterJour()}`
}
