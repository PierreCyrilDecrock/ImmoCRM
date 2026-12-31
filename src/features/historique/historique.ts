import type { SupabaseClient } from '@supabase/supabase-js'
import { formaterDate } from '../../lib/dates'
import { listerPage, type Ligne, type Resultat } from '../../lib/donnees'
import { formaterPrix, formaterSurface } from '../../lib/nombres'
import type { Json } from '../../lib/types-base'
import { lireToutesLesPages } from '../sauvegarde/export-complet'
import { libelleReaction } from '../acquereurs/biens-proposes'
import {
  libelleEtapeAcquereur,
  libelleFinancement,
  libelleMotifPerteAcquereur,
  libelleUrgence,
} from '../acquereurs/pipeline-acquereur'
import { libelleCategorie, libelleType, statutAffiche } from '../biens/biens'
import { ACCORDS_APPEL, libelleRole, libelleSource, libelleTemperature } from '../contacts/contacts'
import { libelleEtape, libelleEtatProjet, libelleMotifPerte } from '../projets/pipeline-vendeur'

/**
 * L'historique (phase J, docs/historique.md) : les changements que la base note elle-même
 * dans la table `historique`. L'application les lit, sans pouvoir les écrire.
 */
export type LigneHistorique = Ligne<'historique'>

/** Nom de chaque champ suivi. Un champ absent d'ici garde son nom technique. */
export const LIBELLES_CHAMPS: Record<string, string> = {
  temperature: 'température',
  accord_appel: "accord d'appel",
  opposition_demarchage: 'opposition au démarchage',
  client_existant: 'client existant',
  archived_at: 'fiche archivée',
  prochaine_action_le: 'prochaine action',
  sans_prochaine_action_le: 'sans prochaine action, confirmé',
  roles: 'rôles',
  etiquettes: 'étiquettes',
  source: 'source',
  campagne_id: "campagne d'origine",
  recommande_par_id: 'recommandé par',
  statut: 'statut',
  dpe: 'DPE',
  ges: 'GES',
  etape: 'étape',
  sortie: 'état',
  estimation: 'estimation',
  avis_remis_le: 'avis de valeur remis',
  prix_espere: 'prix espéré',
  motif_vente: 'motif de la vente',
  echeance_souhaitee: 'échéance souhaitée',
  agences_consultees: 'agences consultées',
  mandat_ailleurs: 'mandat ailleurs',
  budget: 'budget',
  secteurs: 'secteurs',
  types_biens: 'types de biens',
  categories_biens: 'ancien, neuf ou viager',
  surface_min: 'surface minimale',
  pieces_min: 'pièces au minimum',
  urgence: 'urgence',
  financement: 'financement',
  accord_principe: 'accord de principe',
  apport: 'apport',
  bien_a_vendre: "doit vendre avant d'acheter",
  reaction: 'réaction',
  proposition: 'proposition',
}

/** Le dossier concerné, quand ce n'est pas la fiche du contact elle-même. */
const LIBELLES_OBJETS: Record<string, string> = {
  biens: 'bien',
  projets_vendeurs: 'projet de vente',
  projets_acquereurs: 'projet d’achat',
  biens_proposes: 'bien proposé',
}

/** Ordre de lecture des groupes : la base range leurs colonnes par longueur de nom. */
const ORDRES_GROUPES: Record<string, readonly string[]> = {
  sortie: ['etat', 'motif_perte', 'motif_perte_detail', 'recontacter_le', 'offre_le', 'etape'],
  estimation: ['estimation_basse', 'estimation_haute', 'estimation_le'],
  budget: ['budget_min', 'budget_max'],
  dpe: ['dpe_classe', 'dpe_valeur', 'dpe_date'],
  ges: ['ges_classe', 'ges_valeur', 'ges_date'],
  proposition: ['prix_propose', 'propose_le'],
}

/** Ce qui précède une valeur dans un groupe, quand elle ne se comprend pas seule. */
const PREFIXES_GROUPES: Record<string, string> = {
  etape: 'étape ',
  recontacter_le: 'rappel le ',
  offre_le: 'offre du ',
  estimation_le: 'le ',
  propose_le: 'le ',
  budget_min: 'au moins ',
  budget_max: 'au plus ',
}

const COLONNES_PRIX = new Set([
  'estimation_basse',
  'estimation_haute',
  'prix_espere',
  'budget_min',
  'budget_max',
  'apport',
  'prix_propose',
])

const COLONNES_DATES = new Set(['echeance_souhaitee', 'mandat_ailleurs_fin'])

const LIBELLES_ORIGINES: Record<string, string> = {
  echange: 'lors d’un échange',
  automatisation: 'par automatisme',
  fusion: 'lors d’une fusion de fiches',
}

/** Une valeur seule, en clair ; `null` si elle est vide. */
function valeurSimple(champ: string, valeur: Json | undefined): string | null {
  if (valeur === null || valeur === undefined || valeur === '') return null
  if (typeof valeur === 'boolean') return valeur ? 'oui' : 'non'
  if (Array.isArray(valeur)) {
    if (valeur.length === 0) return null
    return valeur.map((element) => valeurSimple(champ, element)).join(', ')
  }
  if (typeof valeur === 'number') {
    if (COLONNES_PRIX.has(champ)) return formaterPrix(valeur)
    return champ === 'surface_min' ? formaterSurface(valeur) : String(valeur)
  }
  if (typeof valeur !== 'string') return JSON.stringify(valeur)
  // Un lien vers une autre fiche : son identifiant ne dirait rien, ni son nom à cette personne.
  if (champ.endsWith('_id')) return 'renseigné'
  if (/_(le|at|date)$/.test(champ) || COLONNES_DATES.has(champ)) {
    return formaterDate(valeur) || valeur
  }
  switch (champ) {
    case 'temperature':
      return (libelleTemperature(valeur) ?? valeur).toLowerCase()
    case 'accord_appel':
      return (ACCORDS_APPEL.find((a) => a.valeur === valeur)?.libelle ?? valeur).toLowerCase()
    case 'source':
      return libelleSource(valeur) ?? valeur
    case 'roles':
      return libelleRole(valeur).toLowerCase()
    case 'statut':
      return statutAffiche(valeur).libelle.toLowerCase()
    // Les étapes et les motifs des deux pipelines ont les mêmes noms, ou des noms distincts.
    case 'etape':
      return libelleEtapeAcquereur(libelleEtape(valeur)).toLowerCase()
    case 'etat':
      return valeur === 'gagne' ? 'gagné' : libelleEtatProjet(valeur).toLowerCase()
    case 'motif_perte':
      return libelleMotifPerteAcquereur(libelleMotifPerte(valeur)).toLowerCase()
    case 'types_biens':
      return libelleType(valeur).toLowerCase()
    case 'categories_biens':
      return (libelleCategorie(valeur) ?? valeur).toLowerCase()
    case 'urgence':
      return libelleUrgence(valeur).toLowerCase()
    case 'financement':
      return libelleFinancement(valeur).toLowerCase()
    case 'reaction':
      return libelleReaction(valeur).toLowerCase()
    default:
      return valeur
  }
}

/** Les colonnes d'un groupe, dans l'ordre de lecture : à défaut, celle qui le nomme d'abord. */
function colonnesDuGroupe(champ: string, valeur: { [colonne: string]: Json | undefined }) {
  return (
    ORDRES_GROUPES[champ] ??
    Object.keys(valeur).sort((a, b) => Number(b === champ) - Number(a === champ))
  )
}

/** Une valeur, ou un groupe de colonnes qui changent ensemble (« oui, 12 décembre 2026 »). */
export function texteValeur(champ: string, valeur: Json): string {
  const texte =
    valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)
      ? colonnesDuGroupe(champ, valeur)
          .map((colonne) => {
            const partie = valeurSimple(colonne, valeur[colonne])
            return partie === null ? null : `${PREFIXES_GROUPES[colonne] ?? ''}${partie}`
          })
          .filter((partie) => partie !== null)
          .join(', ')
      : valeurSimple(champ, valeur)
  return texte === null || texte === '' ? 'vide' : texte
}

/** Une ligne d'historique en une phrase, pour l'export d'un contact. */
export function resumeChangement(
  ligne: Pick<LigneHistorique, 'objet' | 'jour' | 'champ' | 'ancienne' | 'nouvelle' | 'origine'>,
): string {
  const objet = LIBELLES_OBJETS[ligne.objet]
  const nom = LIBELLES_CHAMPS[ligne.champ] ?? ligne.champ
  const champ =
    objet === undefined ? nom : `${objet}, ${ligne.champ === 'archived_at' ? 'archivé' : nom}`
  const apres = texteValeur(ligne.champ, ligne.nouvelle)
  const changement =
    ligne.ancienne === null ? apres : `${texteValeur(ligne.champ, ligne.ancienne)} → ${apres}`
  const origine = LIBELLES_ORIGINES[ligne.origine]
  return [formaterDate(ligne.jour), `${champ} : ${changement}`, origine]
    .filter((morceau) => morceau !== undefined)
    .join(' — ')
}

/** Tout l'historique d'une personne (fiches fusionnées comprises), du plus ancien au plus récent. */
export async function listerHistoriqueContact(
  client: SupabaseClient,
  contactId: string,
): Promise<Resultat<LigneHistorique[]>> {
  const lues = await lireToutesLesPages(async (debut, taille) => {
    const page = await listerPage(client, 'historique', {
      filtres: [{ colonne: 'contact_id', genre: 'egal', valeur: contactId }],
      tri: [{ colonne: 'change_le' }, { colonne: 'id' }],
      debut,
      taille,
    })
    return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
  })
  return lues.ok ? { ok: true, donnees: lues.donnees as LigneHistorique[] } : lues
}
