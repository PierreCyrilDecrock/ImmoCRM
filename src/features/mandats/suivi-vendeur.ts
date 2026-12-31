import {
  dateDuJour,
  ecartJours,
  formaterDate,
  formaterDateCourte,
  instantDeParis,
} from '../../lib/dates'
import { textePointsNegatifs } from '../../lib/propositions'
import type { Ligne } from '../../lib/donnees'
import { accorder } from '../../lib/nombres'
import { libelleInteretVisite, libelleSuiteVisite } from '../activites/activites'
import { analyserTelephone } from '../contacts/telephone'
import { diffusionBloquee, type Mandat, type RepereMandat } from './regles-mandat'

/**
 * Suivi du vendeur pendant le mandat (étape 2.2) : échéances à 30 et 15 jours, compte rendu
 * tous les 15 jours, vendeur sans nouvelles. Fonctions pures, testées ; la base applique les
 * mêmes seuils (migration 0021). Le CRM prépare les textes et crée les tâches : il n'envoie
 * jamais rien lui-même.
 */

export type CompteRendu = Ligne<'mandats_comptes_rendus'>
export type CanalCompteRendu = 'sms' | 'courriel' | 'autre'

/** Un mandat est signalé quand il lui reste ce nombre de jours, puis de nouveau à 15. */
export const JOURS_ALERTE_ECHEANCE = 30
export const JOURS_ALERTE_ECHEANCE_PROCHE = 15
/** Un compte rendu au vendeur tous les 15 jours. */
export const JOURS_ENTRE_COMPTES_RENDUS = 15
/** Un vendeur sans nouvelles depuis 15 jours est signalé. */
export const JOURS_SANS_NOUVELLES = 15

export const CANAUX_COMPTE_RENDU: readonly { valeur: CanalCompteRendu; libelle: string }[] = [
  { valeur: 'sms', libelle: 'SMS' },
  { valeur: 'courriel', libelle: 'Courriel' },
  { valeur: 'autre', libelle: 'Autre' },
]

export const libelleCanal = (canal: string) =>
  CANAUX_COMPTE_RENDU.find((option) => option.valeur === canal)?.libelle ?? canal

export const LONGUEUR_MAX_COMPTE_RENDU = 5000

// ---------------------------------------------------------------------------
// Échéances
// ---------------------------------------------------------------------------

/** Le palier d'alerte : 30 (de 30 à 16 jours), 15 (de 15 à 0 jour), 0 (échu). */
export function palierEcheance(jours: number): 30 | 15 | 0 {
  if (jours < 0) return 0
  return jours <= JOURS_ALERTE_ECHEANCE_PROCHE ? 15 : 30
}

/**
 * L'échéance en une ligne, pour le bloc Alertes : « Finit dans 29 jours, le 8 janvier 2027 »,
 * « Finit demain », « Échu depuis 3 jours : prolongez-le ou clôturez-le ».
 */
export function phraseEcheance(dateFin: string, aujourdhui: string): string {
  const jours = ecartJours(aujourdhui, dateFin)
  if (jours < 0) {
    const depuis = jours === -1 ? 'hier' : `${-jours} jours`
    return `Échu depuis ${depuis} : renouvelez-le ou clôturez-le`
  }
  if (jours === 0) return 'Finit aujourd’hui'
  if (jours === 1) return 'Finit demain'
  return `Finit dans ${jours} jours, le ${formaterDate(dateFin)}`
}

/** « Sans nouvelles depuis 18 jours », ou depuis la signature s'il n'y a jamais eu d'échange. */
export function phraseSansNouvelles(
  depuis: string,
  derniereNouvelle: string | null,
  aujourdhui: string,
): string {
  const jours = ecartJours(depuis, aujourdhui)
  return derniereNouvelle === null || derniereNouvelle < depuis
    ? `Aucune nouvelle depuis le début du mandat, il y a ${jours} jours`
    : `Sans nouvelles depuis ${jours} jours`
}

// ---------------------------------------------------------------------------
// État du prochain compte rendu (revue de design n° 3, proposition 2 ; règle 15)
// ---------------------------------------------------------------------------

/**
 * Où en est le prochain compte rendu : pas de tâche (`aucun`), à venir, dû aujourd'hui, ou en
 * retard (`jours` : le retard, en jours). Dû ou en retard, la fiche du mandat le montre en
 * tête, avec le geste pour le préparer.
 */
export type EtatCompteRendu =
  | { genre: 'aucun' }
  | { genre: 'a_venir'; jours: number }
  | { genre: 'du' }
  | { genre: 'en_retard'; jours: number }

export function etatCompteRendu(echeance: string | null, aujourdhui: string): EtatCompteRendu {
  if (echeance === null) return { genre: 'aucun' }
  const jours = ecartJours(aujourdhui, echeance)
  if (jours > 0) return { genre: 'a_venir', jours }
  if (jours === 0) return { genre: 'du' }
  return { genre: 'en_retard', jours: -jours }
}

/** Le compte rendu est à faire maintenant : dû aujourd'hui ou en retard. */
export function compteRenduAFaire(etat: EtatCompteRendu): boolean {
  return etat.genre === 'du' || etat.genre === 'en_retard'
}

/**
 * Quand, en mots : « Aujourd’hui », « Demain », « Dans 4 jours », « En retard de 3 j » ;
 * vide sans compte rendu prévu.
 */
export function quandCompteRendu(etat: EtatCompteRendu): string {
  switch (etat.genre) {
    case 'aucun':
      return ''
    case 'du':
      return 'Aujourd’hui'
    case 'a_venir':
      return etat.jours === 1 ? 'Demain' : `Dans ${etat.jours} jours`
    case 'en_retard':
      return `En retard de ${etat.jours} j`
  }
}

/**
 * Le prochain compte rendu, dans la phrase « Prochain compte rendu au vendeur : … » (maquette
 * b07, étape H.11) : « aujourd’hui », « en retard de 3 j », « demain », « 28 déc., dans
 * 14 jours » ; vide sans compte rendu prévu.
 */
export function quandProchainCompteRendu(
  etat: EtatCompteRendu,
  echeance: string | null,
  aujourdhui: string,
): string {
  switch (etat.genre) {
    case 'aucun':
      return ''
    case 'du':
      return 'aujourd’hui'
    case 'en_retard':
      return `en retard de ${etat.jours} j`
    case 'a_venir':
      if (etat.jours === 1 || echeance === null) return quandCompteRendu(etat).toLowerCase()
      return `${formaterDateCourte(echeance, aujourdhui)}, dans ${etat.jours} jours`
  }
}

/** Le titre de la carte : « … à envoyer aujourd’hui » ou « … en retard de 3 j ». */
export function titreCompteRenduDu(etat: EtatCompteRendu): string {
  return etat.genre === 'en_retard' ? `en retard de ${etat.jours} j` : 'à envoyer aujourd’hui'
}

/**
 * La couleur de l'état du compte rendu : ambre quand il est dû aujourd'hui, rouge en retard,
 * gris sinon (règle 16).
 */
export function tonCompteRendu(etat: EtatCompteRendu): RepereMandat['ton'] {
  if (etat.genre === 'du') return 'alerte'
  if (etat.genre === 'en_retard') return 'danger'
  return 'neutre'
}

/**
 * Le compte rendu, tel que la liste des mandats le signale : « Compte rendu auj. » quand il
 * est dû, « Compte rendu, 3 j de retard » en retard ; rien sinon.
 */
export function gesteCompteRendu(etat: EtatCompteRendu): RepereMandat | null {
  if (etat.genre === 'du') {
    return {
      texte: 'Compte rendu auj.',
      annonce: 'Compte rendu au vendeur à envoyer aujourd’hui',
      ton: 'alerte',
    }
  }
  if (etat.genre === 'en_retard') {
    return {
      texte: `Compte rendu, ${etat.jours} j de retard`,
      annonce: `Compte rendu au vendeur en retard de ${accorder(etat.jours, 'jour')}`,
      ton: 'danger',
    }
  }
  return null
}

/** Ce qu'il faut savoir d'un mandat en cours pour dire ce qui demande un geste. */
export type SuiviMandat = {
  mandat: Pick<
    Mandat,
    'hors_etablissement' | 'demande_expresse' | 'date_signature' | 'etat' | 'archived_at'
  >
  compteRendu: EtatCompteRendu
  /** L'avancement de la checklist de mise en vente ; `null` s'il n'est pas connu. */
  miseEnVente: { faites: number; total: number } | null
  /** L'étape de la vente en cours sur ce mandat (`compromis`…) ; `null` sans vente. */
  etapeVente: string | null
}

/** Les étapes d'une vente où le bien est sous compromis (signé, acte pas encore passé). */
const ETAPES_SOUS_COMPROMIS = ['compromis', 'financement', 'acte']

/**
 * La troisième ligne d'un mandat dans la liste : seulement ce qui demande un geste (règle 11),
 * le plus pressant d'abord. Le compte rendu dû ou en retard ; la diffusion bloquée par la
 * rétractation ; une vente en cours (« Sous compromis », « Offre acceptée ») ; sinon une mise
 * en vente pas finie (« Mise en vente 0/6 »). Rien quand tout suit son cours.
 */
export function gestesMandat(suivi: SuiviMandat, aujourdhui: string): RepereMandat[] {
  const gestes: RepereMandat[] = []
  const compteRendu = gesteCompteRendu(suivi.compteRendu)
  if (compteRendu !== null) gestes.push(compteRendu)
  if (diffusionBloquee(suivi.mandat, aujourdhui)) {
    gestes.push({
      texte: 'Diffusion bloquée',
      annonce: 'Diffusion bloquée pendant la rétractation du vendeur',
      ton: 'alerte',
    })
  }
  if (suivi.etapeVente !== null && ETAPES_SOUS_COMPROMIS.includes(suivi.etapeVente)) {
    gestes.push({ texte: 'Sous compromis', annonce: 'Sous compromis', ton: 'neutre' })
  } else if (suivi.etapeVente === 'offre_acceptee') {
    gestes.push({ texte: 'Offre acceptée', annonce: 'Offre acceptée', ton: 'neutre' })
  } else if (
    suivi.etapeVente === null &&
    suivi.miseEnVente !== null &&
    suivi.miseEnVente.total > 0 &&
    suivi.miseEnVente.faites < suivi.miseEnVente.total
  ) {
    const { faites, total } = suivi.miseEnVente
    gestes.push({
      texte: `Mise en vente ${faites}/${total}`,
      annonce: `Mise en vente : ${faites} sur ${total}`,
      ton: 'neutre',
    })
  }
  return gestes
}

/**
 * La tuile « Compte rendu » de la fiche : le nombre de comptes rendus envoyés ; « 0 · dû » en
 * ambre quand le suivant est à faire (dû ou en retard).
 */
export function tuileCompteRendu(
  envoyes: number | null,
  etat: EtatCompteRendu,
): { nom: string; valeur: string; ton: 'normal' | 'alerte' } {
  const nombre = envoyes === null ? '—' : String(envoyes)
  return compteRenduAFaire(etat)
    ? { nom: 'Compte rendu', valeur: `${nombre} · dû`, ton: 'alerte' }
    : { nom: 'Compte rendu', valeur: nombre, ton: 'normal' }
}

/**
 * Ce que le texte reprendra, en une ligne : « Depuis le 26 novembre · 1 visite · aucune
 * demande », et les visites prévues s'il y en a.
 */
export function resumePeriode(p: {
  depuis: string
  visites: number
  visitesPrevues: number
  demandes: number
}): string {
  return [
    `Depuis le ${formaterDate(p.depuis)}`,
    p.visites === 0 ? 'aucune visite' : accorder(p.visites, 'visite'),
    p.visitesPrevues === 0 ? null : accorder(p.visitesPrevues, 'visite prévue', 'visites prévues'),
    p.demandes === 0 ? 'aucune demande' : accorder(p.demandes, 'demande'),
  ]
    .filter((morceau): morceau is string => morceau !== null)
    .join(' · ')
}

// ---------------------------------------------------------------------------
// Préparation du compte rendu
// ---------------------------------------------------------------------------

/** Une visite faite, telle que le compte rendu en parle (sans le nom du visiteur). */
export type VisiteFaite = Pick<
  Ligne<'activites'>,
  | 'date_activite'
  | 'heure'
  | 'compte_rendu'
  | 'visite_interet'
  | 'visite_suite'
  | 'visite_points_positifs'
  | 'visite_points_negatifs'
  | 'visite_points_negatifs_choix'
>

/**
 * Le début de la période couverte : le dernier compte rendu envoyé (son instant), sinon le
 * début du mandat (minuit, heure de Paris).
 */
export function debutPeriode(
  mandat: { date_debut: string | null; date_signature: string },
  dernier: Pick<CompteRendu, 'envoye_le'> | null,
): { jour: string; instant: string } {
  if (dernier !== null) {
    return { jour: dateDuJour(new Date(dernier.envoye_le)), instant: dernier.envoye_le }
  }
  const jour = mandat.date_debut ?? mandat.date_signature
  return { jour, instant: instantDeParis(jour, '00:00') }
}

/** L'instant d'une activité du journal, lue sur la montre de Paris. */
function instantActivite(activite: Pick<VisiteFaite, 'date_activite' | 'heure'>): string {
  return instantDeParis(activite.date_activite, activite.heure.slice(0, 5))
}

/** Les visites faites après `instant`, de la plus ancienne à la plus récente. */
export function visitesDepuis<V extends VisiteFaite>(visites: readonly V[], instant: string): V[] {
  const depuis = new Date(instant).getTime()
  return visites
    .filter((visite) => new Date(instantActivite(visite)).getTime() > depuis)
    .sort((a, b) => instantActivite(a).localeCompare(instantActivite(b)))
}

/** L'avis (intérêt, suite) et les détails (points positifs, négatifs, à défaut le compte rendu). */
function morceauxRetour(visite: VisiteFaite): { avis: string[]; details: string[] } {
  const avis = [
    visite.visite_interet === null
      ? null
      : `intérêt ${minuscule(libelleInteretVisite(visite.visite_interet))}`,
    visite.visite_suite === null ? null : minuscule(libelleSuiteVisite(visite.visite_suite)),
  ].filter((morceau): morceau is string => morceau !== null && morceau !== '')
  const details = [
    visite.visite_points_positifs.trim() === ''
      ? null
      : `+ ${visite.visite_points_positifs.trim()}`,
    textePointsNegatifs(visite) === '' ? null : `− ${textePointsNegatifs(visite)}`,
  ].filter((morceau): morceau is string => morceau !== null)
  if (details.length === 0 && visite.compte_rendu.trim() !== '')
    details.push(visite.compte_rendu.trim())
  return { avis, details }
}

/**
 * Le même retour, tel qu'il peut partir au vendeur : sans le compte rendu de la visite, qui
 * sont vos notes internes.
 */
export function retourVisitePourVendeur(visite: VisiteFaite): string {
  return retourVisite({ ...visite, compte_rendu: '' })
}

/** Le retour d'un visiteur en une ligne : « 12 décembre : intérêt fort, contre-visite. Lumineux… ». */
export function retourVisite(visite: VisiteFaite): string {
  const { avis, details } = morceauxRetour(visite)
  const tete = `${formaterDate(visite.date_activite)}${avis.length > 0 ? ` : ${avis.join(', ')}` : ''}`
  return details.length > 0 ? `${tete}. ${details.join(' ; ')}` : tete
}

/**
 * Le même retour sans la date, quand elle est déjà écrite (onglet « Visites » de la fiche du
 * mandat, étape H.11) : « Intérêt fort, contre-visite. + Lumineux » ; vide sans retour noté.
 */
export function retourVisiteSansDate(visite: VisiteFaite): string {
  const { avis, details } = morceauxRetour(visite)
  const tete = avis.join(', ')
  const texte = [tete === '' ? null : tete, details.length > 0 ? details.join(' ; ') : null]
    .filter((morceau): morceau is string => morceau !== null)
    .join('. ')
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}

function minuscule(texte: string | null): string {
  return texte === null ? '' : texte.charAt(0).toLowerCase() + texte.slice(1)
}

/** Ce qu'il faut savoir pour proposer une suite au vendeur. */
export type Bilan = {
  visites: readonly VisiteFaite[]
  /** Demandes reçues sur ce bien pendant la période. */
  demandes: number
  /** Jours depuis le début du mandat. */
  joursEnVente: number
  /** Jours entre deux comptes rendus, tels que réglés (15 par défaut). */
  frequence?: number
}

const MOTS_PRIX = /\b(prix|cher|chère|trop élevé|surévalué)/i

/**
 * L'évolution proposée, à relire : une offre se dessine, le prix revient dans les retours,
 * rien ne bouge, ou on continue au même prix.
 */
export function evolutionProposee(bilan: Bilan): string {
  const { visites, demandes, joursEnVente, frequence = JOURS_ENTRE_COMPTES_RENDUS } = bilan
  if (visites.some((v) => v.visite_suite === 'offre')) {
    return 'Un visiteur envisage de faire une offre : je vous tiens informé dès qu’elle se concrétise.'
  }
  if (visites.some((v) => v.visite_interet === 'fort' || v.visite_suite === 'contre_visite')) {
    return 'L’intérêt est réel : je prépare une contre-visite et je vous tiens informé.'
  }
  const prixEnCause = visites.filter(
    (v) =>
      v.visite_points_negatifs_choix.includes('prix_trop_eleve') ||
      MOTS_PRIX.test(v.visite_points_negatifs),
  ).length
  if (prixEnCause > 0 && prixEnCause * 2 >= visites.length) {
    return 'Plusieurs visiteurs trouvent le prix élevé : je vous propose d’en parler pour ajuster le prix.'
  }
  if (visites.length === 0 && demandes === 0) {
    return joursEnVente >= 30
      ? 'Sans visite ni demande depuis le dernier point, je vous propose de revoir ensemble le prix ou la présentation de l’annonce.'
      : 'Le bien vient d’être mis en vente : je relance les acquéreurs de mon fichier et je vous tiens informé.'
  }
  return `Nous poursuivons la commercialisation au prix actuel ; je vous refais un point dans ${frequence} jours.`
}

export type Preparation = {
  /** Prénom du vendeur, vide s'il n'est pas connu. */
  prenom: string
  adresse: string
  /** Premier jour de la période couverte. */
  depuis: string
  visites: readonly VisiteFaite[]
  /** Visites planifiées à venir. */
  visitesPrevues: number
  demandes: number
  evolution: string
  /** Le nom affiché dans les Réglages, pour signer. */
  signature: string
}

/**
 * Le texte du compte rendu, prêt à relire : visites et retours des visiteurs (sans leur
 * nom), demandes reçues, évolution proposée. Écrit pour un SMS comme pour un courriel.
 */
export function texteCompteRendu(p: Preparation): string {
  const lignes: string[] = []
  lignes.push(p.prenom.trim() === '' ? 'Bonjour,' : `Bonjour ${p.prenom.trim()},`)
  lignes.push('')
  lignes.push(
    `Voici le point sur la vente de votre bien, ${p.adresse}, depuis le ${formaterDate(p.depuis)}.`,
  )
  lignes.push('')
  lignes.push(bilanVisites(p))
  lignes.push('')
  lignes.push(p.evolution)
  lignes.push('')
  lignes.push('Je reste à votre disposition.')
  if (p.signature.trim() !== '') lignes.push(p.signature.trim())
  return lignes.join('\n')
}

/**
 * Le bilan de la période : visites et retours des visiteurs (sans leur nom), visites prévues,
 * demandes reçues. C'est la variable {bilan des visites} du modèle « Compte rendu au vendeur ».
 */
export function bilanVisites(
  p: Pick<Preparation, 'visites' | 'visitesPrevues' | 'demandes'>,
): string {
  const lignes: string[] = []
  if (p.visites.length === 0) {
    lignes.push('Visites : aucune sur la période.')
  } else {
    lignes.push(`Visites : ${p.visites.length}.`)
    lignes.push('Retours des visiteurs :')
    for (const visite of p.visites) lignes.push(`- ${retourVisitePourVendeur(visite)}`)
  }
  if (p.visitesPrevues > 0)
    lignes.push(`À venir : ${accorder(p.visitesPrevues, 'visite prévue', 'visites prévues')}.`)
  lignes.push(
    p.demandes === 0
      ? 'Demandes reçues : aucune sur la période.'
      : `Demandes reçues : ${p.demandes}.`,
  )
  return lignes.join('\n')
}

// ---------------------------------------------------------------------------
// Envoi : par l'application de l'appareil, jamais par le CRM
// ---------------------------------------------------------------------------

/**
 * Le lien qui ouvre l'application de SMS avec le texte prêt : `sms:+336…?&body=…`. Le `?&`
 * convient aux deux familles de téléphones.
 */
export function lienSmsAvecTexte(numero: string, texte: string): string {
  const analyse = analyserTelephone(numero)
  const destinataire = analyse.ok ? analyse.numero : numero.replace(/\s/g, '')
  return `sms:${destinataire}?&body=${encodeURIComponent(texte)}`
}

/** Le lien qui ouvre la messagerie avec l'objet et le texte prêts. */
export function lienCourrielAvecTexte(adresse: string, objet: string, texte: string): string {
  return `mailto:${encodeURIComponent(adresse).replace('%40', '@')}?subject=${encodeURIComponent(
    objet,
  )}&body=${encodeURIComponent(texte)}`
}

/** Le canal proposé d'office : SMS sur un portable, sinon courriel, sinon autre. */
export function canalPropose(
  contact: { telephones: string[]; courriels: string[] } | null,
): CanalCompteRendu {
  if (contact === null) return 'autre'
  if (contact.telephones.length > 0) return 'sms'
  if (contact.courriels.length > 0) return 'courriel'
  return 'autre'
}

/** « 2 visites · envoyé par SMS » : le résumé d'un compte rendu envoyé. */
export function resumeCompteRendu(compteRendu: Pick<CompteRendu, 'nb_visites' | 'canal'>): string {
  const par: Record<string, string> = {
    sms: 'SMS',
    courriel: 'courriel',
    autre: 'un autre moyen',
  }
  return `${accorder(compteRendu.nb_visites, 'visite')} · envoyé par ${par[compteRendu.canal] ?? compteRendu.canal}`
}
