import { dateDuJour, formaterDateCourte } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import type { Contact } from '../contacts/contacts'
import { etatAnnonce, reponseClose, type AnnoncePige, type ReponsePige } from './campagnes'

/**
 * La pige de la nouvelle interface (étape H.14, maquettes r07 et r08) : quatre onglets, une
 * ligne par annonce (« T3 · 41 rue de Paris · 235 000 € », « Leboncoin · notée le 12 déc. »),
 * et la préparation de l'appel noté depuis la fiche, qui exige un motif sans accord.
 * Fonctions pures, testées.
 */

export type OngletPige = 'a_appeler' | 'a_rappeler' | 'en_cours' | 'closes'

export const ONGLETS_PIGE: readonly { valeur: OngletPige; libelle: string }[] = [
  { valeur: 'a_appeler', libelle: 'Pas encore appelées' },
  { valeur: 'a_rappeler', libelle: 'À rappeler' },
  { valeur: 'en_cours', libelle: 'En cours' },
  { valeur: 'closes', libelle: 'Closes' },
]

/** L'onglet d'une annonce : un rappel à venir est « en cours », un rappel dû « à rappeler ». */
export function ongletDeLAnnonce(
  annonce: Pick<AnnoncePige, 'reponse' | 'rappel_le' | 'appels'>,
  aujourdhui: string,
): OngletPige {
  const etat = etatAnnonce(annonce, aujourdhui)
  if (etat === 'close') return 'closes'
  if (etat === 'a_appeler' || etat === 'a_rappeler') return etat
  return 'en_cours'
}

/**
 * L'onglet ouvert quand l'adresse n'en dit rien : les rappels dus d'abord, s'il y en a (ils
 * passaient en tête de la pige avant l'étape H.14), sinon les annonces pas encore appelées.
 */
export function ongletPigeParDefaut(aRappeler: number): OngletPige {
  return aRappeler > 0 ? 'a_rappeler' : 'a_appeler'
}

const PORTAILS: readonly [RegExp, string][] = [
  [/(^|\.)leboncoin\.fr$/, 'Leboncoin'],
  [/(^|\.)pap\.fr$/, 'PAP'],
  [/(^|\.)seloger\.com$/, 'SeLoger'],
  [/(^|\.)bienici\.com$/, 'Bien’ici'],
  [/(^|\.)logic-immo\.com$/, 'Logic-Immo'],
  [/(^|\.)paruvendu\.fr$/, 'ParuVendu'],
  [/(^|\.)facebook\.com$/, 'Facebook'],
]

/**
 * Le site de l'annonce, d'après son lien : « Leboncoin », « PAP » ; un autre site par son nom
 * de domaine (« exemple.fr ») ; `null` sans lien lisible.
 */
export function portailAnnonce(lien: string): string | null {
  if (lien.trim() === '') return null
  let hote: string
  try {
    hote = new URL(lien.trim()).hostname.toLowerCase()
  } catch {
    return null
  }
  const connu = PORTAILS.find(([motif]) => motif.test(hote))
  return connu === undefined ? hote.replace(/^www\./, '') : connu[1]
}

/** Le vendeur a dit qu'il refuse le démarchage : opposition notée ou refus d'être appelé. */
export function refusDemarchage(
  vendeur: Pick<Contact, 'opposition_demarchage' | 'accord_appel'> | null,
): boolean {
  return vendeur !== null && (vendeur.opposition_demarchage || vendeur.accord_appel === 'non')
}

/**
 * Les annonces à rappeler aujourd'hui ou en retard, les plus anciens rappels d'abord, pour
 * l'écran « Aujourd'hui ». Jamais une annonce close, ni un vendeur qui refuse le démarchage.
 */
export function rappelsDePige<
  A extends Pick<AnnoncePige, 'id' | 'reponse' | 'rappel_le' | 'contact_id'>,
>(
  annonces: readonly A[],
  vendeurs: ReadonlyMap<string, Pick<Contact, 'opposition_demarchage' | 'accord_appel'>>,
  aujourdhui: string,
): A[] {
  return annonces
    .filter(
      (a) =>
        a.rappel_le !== null &&
        a.rappel_le <= aujourdhui &&
        !reponseClose(a.reponse) &&
        !refusDemarchage(a.contact_id === null ? null : (vendeurs.get(a.contact_id) ?? null)),
    )
    .sort(
      (a, b) => (a.rappel_le ?? '').localeCompare(b.rappel_le ?? '') || a.id.localeCompare(b.id),
    )
}

/** Le titre d'une ligne : « T3 · 41 rue de Paris · 235 000 € ». */
export function titreLigneAnnonce(
  annonce: Pick<AnnoncePige, 'type_bien' | 'adresse' | 'ville' | 'prix'>,
  nomZone: string | null,
): string {
  const adresse = annonce.adresse.trim()
  const ou =
    adresse !== ''
      ? annonce.ville.trim() === '' || adresse.includes(annonce.ville.trim())
        ? adresse
        : `${adresse}, ${annonce.ville.trim()}`
      : (nomZone ?? 'Adresse inconnue')
  return [annonce.type_bien.trim(), ou, annonce.prix === null ? '' : formaterPrix(annonce.prix)]
    .filter((m) => m !== '')
    .join(' · ')
}

/**
 * Sous le titre : le site, le jour où l'annonce a été notée, et le refus de démarchage s'il
 * est connu (« Leboncoin · notée le 12 déc. · refus de démarchage indiqué »).
 */
export function detailLigneAnnonce(
  annonce: Pick<AnnoncePige, 'lien' | 'created_at'>,
  vendeur: Pick<Contact, 'opposition_demarchage' | 'accord_appel'> | null,
  aujourdhui: string,
): string {
  return [
    portailAnnonce(annonce.lien) ?? '',
    `notée le ${formaterDateCourte(dateDuJour(new Date(annonce.created_at)), aujourdhui)}`,
    refusDemarchage(vendeur) ? 'refus de démarchage indiqué' : '',
  ]
    .filter((m) => m !== '')
    .join(' · ')
}

// ---------------------------------------------------------------------------
// Noter l'appel (fiche annonce)
// ---------------------------------------------------------------------------

/** L'accord pour le démarchage, tel qu'on le choisit en notant l'appel. */
export type AccordDemarchage = 'oui' | 'non' | 'inconnu'

export const ACCORDS_DEMARCHAGE: readonly { valeur: AccordDemarchage; libelle: string }[] = [
  { valeur: 'oui', libelle: 'Oui' },
  { valeur: 'non', libelle: 'Non' },
  { valeur: 'inconnu', libelle: 'Pas demandé' },
]

export function accordDuVendeur(vendeur: Pick<Contact, 'accord_appel'>): AccordDemarchage {
  return vendeur.accord_appel === 'oui' || vendeur.accord_appel === 'non'
    ? vendeur.accord_appel
    : 'inconnu'
}

/** Le motif tient en 300 caractères (table des appels sans accord). */
export const LONGUEUR_MAX_MOTIF_PIGE = 300

export type SaisieAppelPige = {
  accord: AccordDemarchage
  motif: string
  reponse: ReponsePige | ''
  rappelLe: string
  note: string
}

export type PreparationAppelPige =
  | {
      ok: true
      /** L'accord à écrire sur la fiche du vendeur, s'il change. */
      nouvelAccord: AccordDemarchage | null
      /** Le motif de l'appel à enregistrer avant de le noter (sans accord préalable). */
      motif: string | null
      reponse: ReponsePige
      rappelLe: string
      note: string
    }
  | { ok: false; erreurs: Partial<Record<'reponse' | 'motif' | 'rappelLe' | 'appel', string>> }

/**
 * Vérifie l'appel à noter. **Sans accord enregistré sur la fiche avant l'appel, le motif est
 * obligatoire** (sauf s'il a déjà été noté aujourd'hui), même si la personne a dit oui pendant
 * l'appel : l'accord vaut pour les appels suivants, pas pour celui-ci. Une personne opposée au démarchage n'est jamais
 * appelée. La base refait ces contrôles (`pige_noter_appel`).
 */
export function preparerAppelPige(
  vendeur: Pick<Contact, 'accord_appel' | 'opposition_demarchage'>,
  saisie: SaisieAppelPige,
  aujourdhui: string,
  /** Un motif a déjà été noté aujourd'hui (« Appeler quand même… » avant l'appel). */
  motifDuJour = false,
): PreparationAppelPige {
  if (vendeur.opposition_demarchage) {
    return {
      ok: false,
      erreurs: { appel: 'Appel refusé : ce vendeur s’oppose au démarchage.' },
    }
  }
  const erreurs: Partial<Record<'reponse' | 'motif' | 'rappelLe', string>> = {}
  const motif = saisie.motif.trim().replace(/\s+/g, ' ')
  const accordAvant = accordDuVendeur(vendeur)
  if (accordAvant !== 'oui' && motif === '' && !motifDuJour) {
    erreurs.motif = 'Sans accord, notez le motif de l’appel : sinon il est refusé.'
  }
  if (motif.length > LONGUEUR_MAX_MOTIF_PIGE) {
    erreurs.motif = `Le motif tient en ${LONGUEUR_MAX_MOTIF_PIGE} caractères.`
  }
  if (saisie.reponse === '') erreurs.reponse = 'Choisissez la réponse obtenue.'
  if (saisie.rappelLe !== '' && saisie.rappelLe < aujourdhui) {
    erreurs.rappelLe = 'La date de rappel ne peut pas être passée.'
  }
  if (saisie.reponse === '' || Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return {
    ok: true,
    nouvelAccord: saisie.accord === accordAvant ? null : saisie.accord,
    motif: accordAvant === 'oui' || motif === '' ? null : motif,
    reponse: saisie.reponse,
    rappelLe: saisie.rappelLe,
    note: saisie.note.trim(),
  }
}

/** La preuve écrite avec un accord donné pendant un appel de pige. */
export function preuveAccordPige(titre: string, jour: string): string {
  return `Accord donné par téléphone le ${jour.split('-').reverse().join('/')}, pige : ${titre}`.slice(
    0,
    500,
  )
}

/**
 * Le téléphone du vendeur tant que l'appel n'est pas permis : le début seul (« 06 98 … »),
 * comme la maquette r08. Le numéro entier vient avec l'accord, ou le motif noté.
 */
export function telephoneMasque(numeroFormate: string): string {
  const chiffres = numeroFormate.replace(/\s+/g, ' ').trim().split(' ')
  return chiffres.length <= 2 ? `${chiffres[0] ?? ''} …` : `${chiffres.slice(0, 2).join(' ')} …`
}
