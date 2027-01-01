import { formaterDate, formaterJourCourt } from '../../lib/dates'
import { formaterPrix, fourchetteCourte, montantCourt } from '../../lib/nombres'
import { texteMotifVente } from '../../lib/propositions'
import { libelleSource, type Contact } from '../contacts/contacts'
import type { ProjetVendeur } from './pipeline-vendeur'

/**
 * La Vue d'ensemble d'un projet de vente (étape H.12, maquette p02) : la carte « Le projet »
 * dit en quatre lignes ce qu'on relit avant d'appeler le vendeur. Le détail complet est dans
 * l'onglet « Détails et notes ». Fonctions pures.
 */

/**
 * L'estimation en bref : « 380 – 410 k€ · avis à remettre », « 380 – 410 k€ · avis remis le
 * 6 déc. » ; `null` sans estimation.
 */
export function estimationEnBref(
  projet: Pick<ProjetVendeur, 'estimation_basse' | 'estimation_haute' | 'avis_remis_le'>,
  aujourdhui: string,
): string | null {
  const { estimation_basse: basse, estimation_haute: haute } = projet
  if (basse === null && haute === null) return null
  const fourchette =
    basse !== null && haute !== null
      ? fourchetteCourte(basse, haute)
      : montantCourt(haute ?? basse ?? 0)
  const avis =
    projet.avis_remis_le === null
      ? 'avis à remettre'
      : `avis remis le ${formaterJourCourt(projet.avis_remis_le, aujourdhui)}`
  return `${fourchette} · ${avis}`
}

/** La source du vendeur et son détail : « Recommandation · Me Exemple ». */
export function sourceEnBref(
  contact: Pick<Contact, 'source' | 'source_detail'> | null,
): string | null {
  if (contact === null) return null
  const source = libelleSource(contact.source)
  if (source === undefined || source === '') return null
  const detail = contact.source_detail.trim()
  return detail === '' ? source : `${source} · ${detail}`
}

/** Le nom de la ligne de l'échéance, sous laquelle la fiche dit si elle a été repoussée. */
export const LIGNE_DELAI = 'Délai'

/**
 * Les lignes de « Le projet » : Motif, Délai, Source, Estimation (ou, sans estimation, le prix
 * espéré). Seules les lignes renseignées ; une liste vide fait dire « Rien de noté ».
 */
export function lignesLeProjet(
  projet: Pick<
    ProjetVendeur,
    | 'motif_vente'
    | 'motif_vente_choix'
    | 'echeance_souhaitee'
    | 'estimation_basse'
    | 'estimation_haute'
    | 'avis_remis_le'
    | 'prix_espere'
  >,
  contact: Pick<Contact, 'source' | 'source_detail'> | null,
  aujourdhui: string,
): [string, string][] {
  const estimation = estimationEnBref(projet, aujourdhui)
  const lignes: [string, string | null][] = [
    ['Motif', texteMotifVente(projet) || null],
    [
      LIGNE_DELAI,
      projet.echeance_souhaitee === null
        ? null
        : `Vendre avant le ${formaterDate(projet.echeance_souhaitee)}`,
    ],
    ['Source', sourceEnBref(contact)],
    estimation !== null
      ? ['Estimation', estimation]
      : ['Prix espéré', projet.prix_espere === null ? null : formaterPrix(projet.prix_espere)],
  ]
  return lignes.filter((ligne): ligne is [string, string] => ligne[1] !== null)
}
