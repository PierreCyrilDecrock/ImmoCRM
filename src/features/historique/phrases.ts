import type { Json } from '../../lib/types-base'
import { dateDuJour, formaterDate, formaterJourMois } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { texteMotifPrix } from '../../lib/propositions'
import { libelleEtapeAcquereur, libelleMotifPerteAcquereur } from '../acquereurs/pipeline-acquereur'
import { libelleEtape, libelleMotifPerte } from '../projets/pipeline-vendeur'
import { libelleEtapeTransaction } from '../transactions/regles-transaction'
import { LIBELLES_CHAMPS, texteValeur, type LigneHistorique } from './historique'
import { DEBUT_HISTORIQUE } from './lecture'
import { partie } from './passages'

/**
 * Un changement en une phrase simple, pour le Journal et les fiches (étape J.8) :
 * « Température : tiède, puis chaud ». Jamais un nom de colonne ; une ligne qui n'apprend rien
 * (un motif corrigé, un doublon de l'étape) donne `null` et ne s'affiche pas.
 */
export type LigneLisible = Pick<LigneHistorique, 'objet' | 'champ' | 'ancienne' | 'nouvelle'>

const PROJETS: Record<string, string> = {
  projets_vendeurs: 'Projet de vente',
  projets_acquereurs: 'Projet d’achat',
}

/** Les étapes et les motifs des deux pipelines portent des noms distincts, ou les mêmes. */
export const nomEtape = (etape: string) => libelleEtapeAcquereur(libelleEtape(etape))
export const nomMotifPerte = (motif: string) => libelleMotifPerteAcquereur(libelleMotifPerte(motif))

/** « tiède, puis chaud » ; « chaud » si rien n'était noté ; « chaud, puis plus rien ». */
export function avantPuisApres(avant: string | null, apres: string | null): string {
  if (avant === null) return apres ?? 'plus rien'
  return `${avant}, puis ${apres ?? 'plus rien'}`
}

/** La valeur en clair, ou `null` si elle est vide. */
function clair(champ: string, valeur: Json): string | null {
  const lue = texteValeur(champ, valeur)
  return lue === 'vide' ? null : lue
}

const majuscule = (phrase: string) => phrase.charAt(0).toLocaleUpperCase('fr') + phrase.slice(1)

const aLEtape = (etape: string | null) => (etape === null ? '' : ` à l’étape ${nomEtape(etape)}`)

/** Une sortie du pipeline, ou un retour : « Projet de vente perdu à l'étape Suivi : … ». */
function phraseSortie(projet: string, ligne: LigneLisible, aujourdhui: string): string | null {
  const de = partie(ligne.ancienne, 'etat')
  const vers = partie(ligne.nouvelle, 'etat')
  // Un motif ou une date de rappel corrigés ne sont ni une perte ni une reprise.
  if (vers === null || de === vers) return null
  const etape = partie(ligne.nouvelle, 'etape')
  if (vers === 'perdu') {
    const motif = partie(ligne.nouvelle, 'motif_perte')
    return `${projet} perdu${aLEtape(etape)}${
      motif === null ? '' : ` : ${nomMotifPerte(motif).toLocaleLowerCase('fr')}`
    }`
  }
  if (vers === 'a_recontacter') {
    const le = partie(ligne.nouvelle, 'recontacter_le')
    return `${projet} mis de côté${aLEtape(etape)}${
      le === null ? '' : `, à recontacter le ${formaterJourMois(le, aujourdhui)}`
    }`
  }
  if (vers === 'gagne') {
    // Pour une vente, le passage à l'étape « Mandat signé » le dit déjà.
    return ligne.objet === 'projets_vendeurs' ? null : `${projet} : offre acceptée`
  }
  return `${projet} repris${aLEtape(etape)}`
}

/** L'étape d'une vente ; une annulation l'emporte sur le passage. */
function phraseVente(ligne: LigneLisible): string | null {
  const avant = partie(ligne.ancienne, 'etape')
  const apres = partie(ligne.nouvelle, 'etape')
  const etat = partie(ligne.nouvelle, 'etat')
  if (etat === 'annulee' && partie(ligne.ancienne, 'etat') !== 'annulee') {
    return apres === null
      ? 'Vente annulée'
      : `Vente annulée à l’étape ${libelleEtapeTransaction(apres)}`
  }
  if (apres === null || avant === apres) return null
  return `Vente : ${avantPuisApres(
    avant === null ? null : libelleEtapeTransaction(avant).toLocaleLowerCase('fr'),
    libelleEtapeTransaction(apres).toLocaleLowerCase('fr'),
  )}`
}

/** La classe d'un diagnostic, et sa valeur quand la classe n'a pas bougé. */
function phraseDiagnostic(nom: string, ligne: LigneLisible): string {
  const avant = partie(ligne.ancienne, `${ligne.champ}_classe`)
  const apres = partie(ligne.nouvelle, `${ligne.champ}_classe`)
  return avant !== apres
    ? `${nom} : ${avantPuisApres(avant, apres)}`
    : `${nom} : ${apres === null ? '' : `classe ${apres}, `}diagnostic mis à jour`
}

export function phraseChangement(ligne: LigneLisible, aujourdhui: string): string | null {
  const projet = PROJETS[ligne.objet]
  if (ligne.champ === 'sortie' && projet !== undefined) {
    return phraseSortie(projet, ligne, aujourdhui)
  }
  if (ligne.champ === 'etape') {
    if (ligne.objet === 'transactions') return phraseVente(ligne)
    return `${projet ?? 'Étape'} : ${avantPuisApres(
      clair('etape', ligne.ancienne),
      clair('etape', ligne.nouvelle),
    )}`
  }
  if (ligne.champ === 'dpe') return phraseDiagnostic('Diagnostic énergie', ligne)
  if (ligne.champ === 'ges') return phraseDiagnostic('Gaz à effet de serre', ligne)
  if (ligne.champ === 'prix' && ligne.objet === 'biens') {
    const avant = clair('prix', ligne.ancienne)
    return `Prix demandé effacé${avant === null ? '' : `, il était de ${avant}`}`
  }
  const nom =
    ligne.champ === 'prix' && ligne.objet === 'annonces_pige'
      ? 'Prix de l’annonce'
      : LIBELLES_CHAMPS[ligne.champ]
  // Un champ sans nom en clair ne s'affiche pas : mieux vaut rien qu'un nom de colonne.
  if (nom === undefined) return null
  return `${majuscule(nom)} : ${avantPuisApres(
    clair(ligne.champ, ligne.ancienne),
    clair(ligne.champ, ligne.nouvelle),
  )}`
}

/** « Prix demandé : 299 000 €, puis 289 000 €, retours des visites ». */
export function phrasePrix(
  prix: { prix: number; motif: string | null; motif_detail: string },
  precedent: number | null,
): string {
  const motif = texteMotifPrix(prix.motif, prix.motif_detail)
  const evolution = avantPuisApres(
    precedent === null || precedent === prix.prix ? null : formaterPrix(precedent),
    formaterPrix(prix.prix),
  )
  return `Prix demandé : ${evolution}${
    motif === '' ? '' : `, ${motif.charAt(0).toLocaleLowerCase('fr')}${motif.slice(1)}`
  }`
}

/** « Suivi depuis le 31 décembre 2026. Avant cette date, rien n'est connu. » */
export const mentionDebut = (debut: string) =>
  `Suivi depuis le ${formaterDate(debut)}. Avant cette date, rien n’est connu.`

/**
 * Sous la suite d'une fiche : elle a été anonymisée, ou elle existait avant l'historique.
 * `null` quand il n'y a rien à préciser.
 */
export function mentionSuivi(
  fiche: { created_at: string; anonymise_le?: string | null },
  debut = DEBUT_HISTORIQUE,
): string | null {
  if ((fiche.anonymise_le ?? null) !== null) {
    return 'Fiche anonymisée : les textes ont été effacés, les dates restent.'
  }
  return dateDuJour(new Date(fiche.created_at)) < debut ? mentionDebut(debut) : null
}
