import type { SupabaseClient } from '@supabase/supabase-js'
import { formaterDate } from '../../lib/dates'
import { listerPage, type Ligne, type Resultat } from '../../lib/donnees'
import type { Json } from '../../lib/types-base'
import { lireToutesLesPages } from '../sauvegarde/export-complet'
import { ACCORDS_APPEL, libelleRole, libelleSource, libelleTemperature } from '../contacts/contacts'

/**
 * L'historique (phase J, docs/historique.md) : les changements que la base note elle-même
 * dans la table `historique`. L'application les lit, sans pouvoir les écrire.
 */
export type LigneHistorique = Ligne<'historique'>

/** Nom de chaque champ suivi. Un champ absent d'ici garde son nom technique. */
const LIBELLES_CHAMPS: Record<string, string> = {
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
}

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
  if (typeof valeur !== 'string') return JSON.stringify(valeur)
  // Un lien vers une autre fiche : son identifiant ne dirait rien, ni son nom à cette personne.
  if (champ.endsWith('_id')) return 'renseigné'
  if (champ.endsWith('_le') || champ.endsWith('_at') || champ.endsWith('_date')) {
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
    default:
      return valeur
  }
}

/** Une valeur, ou un groupe de colonnes qui changent ensemble (« oui, 12 décembre 2026 »). */
export function texteValeur(champ: string, valeur: Json): string {
  const texte =
    valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)
      ? Object.entries(valeur)
          // La colonne qui donne son nom au groupe d'abord : la base range par ordre de longueur.
          .sort(([a], [b]) => Number(b === champ) - Number(a === champ))
          .map(([colonne, partie]) => valeurSimple(colonne, partie))
          .filter((partie) => partie !== null)
          .join(', ')
      : valeurSimple(champ, valeur)
  return texte === null || texte === '' ? 'vide' : texte
}

/** Une ligne d'historique en une phrase, pour l'export d'un contact. */
export function resumeChangement(
  ligne: Pick<LigneHistorique, 'jour' | 'champ' | 'ancienne' | 'nouvelle' | 'origine'>,
): string {
  const champ = LIBELLES_CHAMPS[ligne.champ] ?? ligne.champ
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
