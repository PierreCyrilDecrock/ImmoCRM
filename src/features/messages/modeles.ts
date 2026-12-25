import type { Ligne } from '../../lib/donnees'
import { estDateValide, formaterHeure } from '../../lib/dates'
import { formaterPrix, formaterSurface } from '../../lib/nombres'
import { adresseBien, libelleTypes, type Bien } from '../biens/biens'
import { nomComplet, type Contact } from '../contacts/contacts'
import type { Tache } from '../taches/taches'

/**
 * Modèles de messages (étape 2.8). Règle du cadrage : un message est prérempli avec les
 * données de la fiche, relu, puis envoyé d'un geste depuis l'application du téléphone ; le
 * CRM n'envoie jamais rien lui-même.
 *
 * Un modèle est un texte avec des variables entre accolades : « Bonjour {prénom} ». Le nom
 * d'une variable se lit sans tenir compte des accents, des majuscules ni des espaces en trop :
 * {Prenom} vaut {prénom}. Fonctions pures, testées.
 */

export type ModeleMessage = Ligne<'modeles_messages'>
export type CanalMessage = 'sms' | 'courriel'

export const CANAUX_MESSAGE: readonly { valeur: CanalMessage; libelle: string }[] = [
  { valeur: 'sms', libelle: 'SMS' },
  { valeur: 'courriel', libelle: 'Courriel' },
]

export const libelleCanal = (canal: string) =>
  CANAUX_MESSAGE.find((option) => option.valeur === canal)?.libelle ?? canal

/** Le modèle de départ dont vient un modèle (colonne `usage`), dans l'ordre d'un dossier. */
export type UsageModele =
  | 'confirmation_visite'
  | 'rappel_rendez_vous'
  | 'avis_valeur'
  | 'compte_rendu_vendeur'
  | 'proposition_bien'
  | 'avis_client'
  | 'recommandation'
  | 'nouvelles'

export const USAGES: readonly UsageModele[] = [
  'confirmation_visite',
  'rappel_rendez_vous',
  'avis_valeur',
  'compte_rendu_vendeur',
  'proposition_bien',
  'avis_client',
  'recommandation',
  'nouvelles',
]

/** Le nom des modèles de départ, pour annoncer le modèle adapté à une tâche. */
export const LIBELLES_USAGE: Record<UsageModele, string> = {
  confirmation_visite: 'Confirmation de visite',
  rappel_rendez_vous: 'Rappel de rendez-vous',
  avis_valeur: 'Envoi de l’avis de valeur',
  compte_rendu_vendeur: 'Compte rendu au vendeur',
  proposition_bien: 'Proposition d’un bien',
  avis_client: 'Demande d’avis client',
  recommandation: 'Demande de recommandation',
  nouvelles: 'Prise de nouvelles',
}

export function estUsage(valeur: string | null): valeur is UsageModele {
  return valeur !== null && (USAGES as readonly string[]).includes(valeur)
}

export const LONGUEURS_MAX_MODELE = { nom: 80, objet: 200, texte: 4000 } as const

/** Le journal garde 5 000 caractères au plus par activité (objet compris). */
export const LONGUEUR_MAX_ENVOI = 5000

// ---------------------------------------------------------------------------
// Variables
// ---------------------------------------------------------------------------

export type GroupeVariable = 'contact' | 'bien' | 'rendez_vous' | 'suivi' | 'vous'

export type Variable = {
  /** Le nom écrit entre accolades, tel qu'on l'insère : « prénom ». */
  nom: string
  /** Ce qu'elle donne, pour l'aide de la page Modèles. */
  exemple: string
  groupe: GroupeVariable
}

export const GROUPES_VARIABLES: readonly { valeur: GroupeVariable; libelle: string }[] = [
  { valeur: 'contact', libelle: 'Le contact' },
  { valeur: 'bien', libelle: 'Le bien' },
  { valeur: 'rendez_vous', libelle: 'Le rendez-vous' },
  { valeur: 'suivi', libelle: 'Le suivi du vendeur' },
  { valeur: 'vous', libelle: 'Vous' },
]

export const VARIABLES: readonly Variable[] = [
  { nom: 'prénom', exemple: 'Camille', groupe: 'contact' },
  { nom: 'nom', exemple: 'Fictif', groupe: 'contact' },
  { nom: 'civilité', exemple: 'Madame', groupe: 'contact' },
  { nom: 'adresse du bien', exemple: '12 rue des Essais, 69600 Oullins', groupe: 'bien' },
  { nom: 'ville du bien', exemple: 'Oullins', groupe: 'bien' },
  { nom: 'type du bien', exemple: 'appartement ancien', groupe: 'bien' },
  { nom: 'surface', exemple: '72 m²', groupe: 'bien' },
  { nom: 'prix', exemple: '250 000 €', groupe: 'bien' },
  { nom: 'nombre de visites', exemple: '4', groupe: 'bien' },
  { nom: 'date du rendez-vous', exemple: 'jeudi 17 décembre', groupe: 'rendez_vous' },
  { nom: 'heure du rendez-vous', exemple: '14 h 30', groupe: 'rendez_vous' },
  {
    nom: 'lieu du rendez-vous',
    exemple: '12 rue des Essais, 69600 Oullins',
    groupe: 'rendez_vous',
  },
  { nom: 'début de la période', exemple: '1er décembre 2026', groupe: 'suivi' },
  { nom: 'bilan des visites', exemple: 'Visites : 2. Retours des visiteurs…', groupe: 'suivi' },
  { nom: 'évolution proposée', exemple: 'Nous poursuivons au prix actuel…', groupe: 'suivi' },
  { nom: 'signature', exemple: 'Votre nom (Réglages)', groupe: 'vous' },
]

/** Un nom de variable sans accent, sans majuscule, sans espace en trop. */
export function normaliserVariable(nom: string): string {
  return nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const PAR_CLE = new Map(VARIABLES.map((v) => [normaliserVariable(v.nom), v]))

/** Les variables qui ne valent que pour le compte rendu au vendeur (page du mandat). */
const VARIABLES_SUIVI = new Set(
  VARIABLES.filter((v) => v.groupe === 'suivi').map((v) => normaliserVariable(v.nom)),
)

const ACCOLADES = /\{([^{}\n]{1,60})\}/g

/** Les variables d'un texte, dans l'ordre et sans doublon, par leur nom écrit. */
export function variablesDuTexte(texte: string): { ecrite: string; connue: boolean }[] {
  const vues = new Set<string>()
  const trouvees: { ecrite: string; connue: boolean }[] = []
  for (const [, ecrite = ''] of texte.matchAll(ACCOLADES)) {
    const cle = normaliserVariable(ecrite)
    if (vues.has(cle)) continue
    vues.add(cle)
    trouvees.push({ ecrite, connue: PAR_CLE.has(cle) })
  }
  return trouvees
}

/** Ce que le CRM sait au moment d'écrire : la fiche, le bien, le rendez-vous. */
export type ContexteMessage = {
  contact: Pick<Contact, 'type' | 'civilite' | 'prenom' | 'nom' | 'raison_sociale'> | null
  bien: Pick<
    Bien,
    'adresse' | 'complement' | 'code_postal' | 'ville' | 'type' | 'categorie' | 'prix' | 'surface'
  > | null
  /** Un rendez-vous ou une visite : une tâche avec une heure. */
  rendezVous: Pick<Tache, 'echeance' | 'heure' | 'lieu'> | null
  /** Visites faites sur le bien ; `null` si on ne les a pas comptées. */
  nbVisites: number | null
  /** Le nom affiché dans les Réglages ; vide s'il n'est pas renseigné. */
  signature: string
  /** Compte rendu au vendeur : la période et ce que la page a préparé. */
  suivi?: { debut: string; bilan: string; evolution: string }
}

const JOUR_RENDEZ_VOUS = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const JOUR_RENDEZ_VOUS_ANNEE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const DATE_LONGUE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** « jeudi 17 décembre » ; l'année seulement si elle n'est pas celle d'aujourd'hui. */
export function jourRendezVous(date: string, aujourdhui: string): string {
  if (!estDateValide(date)) return ''
  const format =
    date.slice(0, 4) === aujourdhui.slice(0, 4) ? JOUR_RENDEZ_VOUS : JOUR_RENDEZ_VOUS_ANNEE
  return format.format(new Date(`${date}T00:00:00Z`))
}

/** « 1er décembre 2026 ». */
function dateLongue(date: string): string {
  if (!estDateValide(date)) return ''
  return DATE_LONGUE.format(new Date(`${date}T00:00:00Z`)).replace(/^1 /, '1er ')
}

function nonVide(texte: string | null | undefined): string | null {
  const net = (texte ?? '').trim()
  return net === '' ? null : net
}

/** Ce que vaut chaque variable dans ce contexte, par clé ; `null` : inconnue ici. */
export function valeursVariables(
  contexte: ContexteMessage,
  aujourdhui: string,
): Map<string, string | null> {
  const { contact, bien, rendezVous, suivi } = contexte
  const civilite =
    contact?.civilite === 'mme' ? 'Madame' : contact?.civilite === 'm' ? 'Monsieur' : null
  const typeBien = bien === null ? null : libelleTypes(bien)
  const valeurs: Record<string, string | null> = {
    // Sans prénom (société, fiche incomplète), le nom tel qu'on le dit.
    prénom: contact === null ? null : (nonVide(contact.prenom) ?? nonVide(nomComplet(contact))),
    nom:
      contact === null
        ? null
        : contact.type === 'societe'
          ? nonVide(contact.raison_sociale)
          : nonVide(contact.nom),
    civilité: civilite,
    'adresse du bien': bien === null ? null : nonVide(adresseBien(bien)),
    'ville du bien': nonVide(bien?.ville),
    'type du bien': typeBien === null ? null : typeBien.charAt(0).toLowerCase() + typeBien.slice(1),
    surface: bien?.surface == null ? null : formaterSurface(bien.surface),
    prix: bien?.prix == null ? null : formaterPrix(bien.prix),
    'nombre de visites': contexte.nbVisites === null ? null : String(contexte.nbVisites),
    'date du rendez-vous':
      rendezVous === null ? null : nonVide(jourRendezVous(rendezVous.echeance, aujourdhui)),
    'heure du rendez-vous': rendezVous === null ? null : nonVide(formaterHeure(rendezVous.heure)),
    'lieu du rendez-vous':
      nonVide(rendezVous?.lieu) ?? (bien === null ? null : nonVide(adresseBien(bien))),
    'début de la période': suivi === undefined ? null : nonVide(dateLongue(suivi.debut)),
    'bilan des visites': nonVide(suivi?.bilan),
    'évolution proposée': nonVide(suivi?.evolution),
    signature: nonVide(contexte.signature),
  }
  return new Map(Object.entries(valeurs).map(([nom, valeur]) => [normaliserVariable(nom), valeur]))
}

export type Remplissage = {
  texte: string
  /** Variables connues sans valeur ici : elles restent entre accolades, à compléter. */
  manquantes: string[]
}

/**
 * Remplace les variables par leur valeur. Une variable sans valeur, ou inconnue, reste telle
 * quelle entre accolades : le texte se relit avant l'envoi.
 */
export function remplir(texte: string, valeurs: Map<string, string | null>): Remplissage {
  const manquantes: string[] = []
  const rempli = texte.replace(ACCOLADES, (tout, ecrite: string) => {
    const cle = normaliserVariable(ecrite)
    if (!valeurs.has(cle)) return tout
    const valeur = valeurs.get(cle) ?? null
    if (valeur === null) {
      const nom = PAR_CLE.get(cle)?.nom ?? ecrite
      if (!manquantes.includes(nom)) manquantes.push(nom)
      return tout
    }
    return valeur
  })
  return { texte: rempli, manquantes }
}

/** Les variables connues encore présentes dans un texte (corrigé à la main ou non). */
export function variablesRestantes(texte: string): string[] {
  return variablesDuTexte(texte)
    .filter((v) => v.connue)
    .map((v) => PAR_CLE.get(normaliserVariable(v.ecrite))?.nom ?? v.ecrite)
}

/** Le modèle ne vaut que dans la page du compte rendu au vendeur (variables du suivi). */
export function demandeLeSuivi(texte: string): boolean {
  return variablesDuTexte(texte).some((v) => VARIABLES_SUIVI.has(normaliserVariable(v.ecrite)))
}

// ---------------------------------------------------------------------------
// Saisie d'un modèle (Réglages → Modèles)
// ---------------------------------------------------------------------------

export type BrouillonModele = {
  nom: string
  canal: CanalMessage
  objet: string
  texte: string
  prospection: boolean
}

export type ErreursModele = Partial<Record<'nom' | 'objet' | 'texte', string>>

export function brouillonModele(modele: ModeleMessage | null): BrouillonModele {
  if (modele === null) return { nom: '', canal: 'sms', objet: '', texte: '', prospection: false }
  return {
    nom: modele.nom,
    canal: modele.canal === 'courriel' ? 'courriel' : 'sms',
    objet: modele.objet,
    texte: modele.texte,
    prospection: modele.prospection,
  }
}

/** La saisie diffère-t-elle du modèle ouvert (`null` : un nouveau) ? */
export function brouillonModeleModifie(
  brouillon: BrouillonModele,
  modele: ModeleMessage | null,
): boolean {
  const reference = brouillonModele(modele)
  return (Object.keys(reference) as (keyof BrouillonModele)[]).some(
    (cle) => brouillon[cle] !== reference[cle],
  )
}

/** Vérifie la saisie ; une variable inconnue est refusée (faute de frappe probable). */
export function validerModele(brouillon: BrouillonModele): ErreursModele {
  const erreurs: ErreursModele = {}
  const nom = brouillon.nom.trim()
  if (nom === '') erreurs.nom = 'Donnez un nom au modèle.'
  else if (nom.length > LONGUEURS_MAX_MODELE.nom)
    erreurs.nom = `${LONGUEURS_MAX_MODELE.nom} caractères au plus.`

  if (brouillon.objet.length > LONGUEURS_MAX_MODELE.objet)
    erreurs.objet = `${LONGUEURS_MAX_MODELE.objet} caractères au plus.`
  else {
    const inconnues = variablesDuTexte(brouillon.objet).filter((v) => !v.connue)
    if (inconnues.length > 0) erreurs.objet = phraseInconnues(inconnues.map((v) => v.ecrite))
  }

  const texte = brouillon.texte.trim()
  if (texte === '') erreurs.texte = 'Écrivez le texte du message.'
  else if (texte.length > LONGUEURS_MAX_MODELE.texte)
    erreurs.texte = `${LONGUEURS_MAX_MODELE.texte} caractères au plus.`
  else {
    const inconnues = variablesDuTexte(brouillon.texte).filter((v) => !v.connue)
    if (inconnues.length > 0) erreurs.texte = phraseInconnues(inconnues.map((v) => v.ecrite))
  }
  return erreurs
}

function phraseInconnues(ecrites: string[]): string {
  const liste = ecrites.map((e) => `{${e}}`).join(', ')
  return ecrites.length === 1
    ? `Variable inconnue : ${liste}. Choisissez-la dans la liste des variables.`
    : `Variables inconnues : ${liste}. Choisissez-les dans la liste des variables.`
}

/** Les valeurs envoyées à la base. L'objet ne sert qu'au courriel. */
export function valeursModele(brouillon: BrouillonModele) {
  return {
    nom: brouillon.nom.trim(),
    canal: brouillon.canal,
    objet: brouillon.canal === 'courriel' ? brouillon.objet.trim() : '',
    texte: brouillon.texte.trim(),
    prospection: brouillon.prospection,
  }
}

/** Un contexte d'exemple, pour l'aperçu de la page Modèles (données clairement fictives). */
export function contexteExemple(signature: string, aujourdhui: string): ContexteMessage {
  return {
    contact: {
      type: 'personne',
      civilite: 'mme',
      prenom: 'Camille',
      nom: 'Fictif',
      raison_sociale: '',
    },
    bien: {
      adresse: '12 rue des Essais',
      complement: '',
      code_postal: '69600',
      ville: 'Oullins',
      type: 'appartement',
      categorie: 'ancien',
      prix: 250000,
      surface: 72,
    },
    rendezVous: { echeance: aujourdhui, heure: '14:30:00', lieu: '' },
    nbVisites: 4,
    signature: signature.trim() === '' ? 'Votre nom' : signature,
    suivi: {
      debut: aujourdhui,
      bilan: 'Visites : 2.\nRetours des visiteurs :\n- Belle luminosité ; cuisine à refaire.',
      evolution:
        'Nous poursuivons la commercialisation au prix actuel ; je vous refais un point dans 15 jours.',
    },
  }
}

// ---------------------------------------------------------------------------
// Choix du modèle
// ---------------------------------------------------------------------------

/**
 * Un contact qui a refusé le démarchage (opposition, ou refus d'être appelé) ne reçoit
 * aucun message de prospection. Règle à faire valider par un juriste, comme le consentement.
 */
export function prospectionPermise(
  contact: Pick<Contact, 'opposition_demarchage' | 'accord_appel'>,
): boolean {
  return !contact.opposition_demarchage && contact.accord_appel !== 'non'
}

function rangModele(modele: ModeleMessage): number {
  return estUsage(modele.usage) ? USAGES.indexOf(modele.usage) : USAGES.length
}

/** Les modèles dans l'ordre : ceux de départ dans l'ordre d'un dossier, puis par nom. */
export function trierModeles(modeles: readonly ModeleMessage[]): ModeleMessage[] {
  return [...modeles].sort(
    (a, b) => rangModele(a) - rangModele(b) || a.nom.localeCompare(b.nom, 'fr'),
  )
}

/** Les modèles proposés pour ce contact, et le nombre écarté par respect du consentement. */
export function modelesProposes(
  modeles: readonly ModeleMessage[],
  contact: Pick<Contact, 'opposition_demarchage' | 'accord_appel'>,
): { proposes: ModeleMessage[]; ecartes: number } {
  const permis = prospectionPermise(contact)
  const actifs = modeles.filter((m) => m.archived_at === null)
  const proposes = trierModeles(actifs.filter((m) => permis || !m.prospection))
  return { proposes, ecartes: actifs.length - proposes.length }
}

/**
 * Le modèle adapté à une tâche, d'après la règle qui l'a créée (sa clé) ou ce qu'elle est :
 * avis de valeur, avis client, recommandation, nouvelles, compte rendu, proposition d'un bien,
 * visite ou rendez-vous à venir. `null` : pas de modèle évident.
 */
export function usageConseille(
  tache: Pick<
    Tache,
    | 'automatisation'
    | 'automatisation_cle'
    | 'categorie'
    | 'heure'
    | 'titre'
    | 'bien_id'
    | 'projet_acquereur_id'
    | 'compte_rendu_mandat_id'
  >,
  contact: Pick<Contact, 'temperature'> | null,
): UsageModele | null {
  const suite = tache.automatisation_cle?.split(':').at(-1) ?? null
  if (tache.automatisation === 'estimation_realisee' && suite === 'avis_valeur')
    return 'avis_valeur'
  if (tache.automatisation === 'acte_signe') {
    if (suite === 'avis_client') return 'avis_client'
    if (suite === 'recommandation') return 'recommandation'
    if (suite === 'nouvelles' || suite === 'anniversaire') return 'nouvelles'
  }
  if (tache.automatisation === 'compte_rendu_vendeur' || tache.compte_rendu_mandat_id !== null)
    return 'compte_rendu_vendeur'
  if (
    tache.projet_acquereur_id !== null &&
    tache.bien_id !== null &&
    tache.titre.trim().toLowerCase().startsWith('proposer')
  )
    return 'proposition_bien'
  if (tache.categorie === 'visite' && tache.heure !== null) return 'confirmation_visite'
  if (tache.heure !== null && ['rendez_vous', 'estimation'].includes(tache.categorie))
    return 'rappel_rendez_vous'
  if (tache.categorie === 'relance' && contact?.temperature === 'veille') return 'nouvelles'
  return null
}

/**
 * Le message fait-il la tâche ? Envoyer l'avis de valeur fait la tâche « Envoyer l'avis de
 * valeur » ; confirmer une visite ne fait pas la visite.
 */
export function messageFaitLaTache(usage: UsageModele | null): boolean {
  return usage !== null && usage !== 'confirmation_visite' && usage !== 'rappel_rendez_vous'
}

/** Le modèle à présélectionner : celui de l'usage conseillé, s'il est proposé. */
export function modeleConseille(
  proposes: readonly ModeleMessage[],
  usage: UsageModele | null,
): ModeleMessage | null {
  if (usage === null) return null
  return proposes.find((m) => m.usage === usage) ?? null
}

// ---------------------------------------------------------------------------
// Envoi
// ---------------------------------------------------------------------------

/** Le texte consigné au journal : l'objet d'un courriel, puis le message. */
export function texteJournal(canal: CanalMessage, objet: string, texte: string): string {
  const corps = texte.trim()
  const entete = canal === 'courriel' && objet.trim() !== '' ? `Objet : ${objet.trim()}\n\n` : ''
  return `${entete}${corps}`
}

/** Usages de prospection parmi les modèles de départ : écartés pour un contact qui a refusé. */
const USAGES_PROSPECTION: readonly UsageModele[] = ['recommandation', 'nouvelles']

/**
 * Le modèle à annoncer sur une tâche (« Modèle adapté : Avis de valeur », bouton « Écrire le
 * message » d'une ligne de Tâches et agenda) : le modèle conseillé, sauf le compte rendu au
 * vendeur (il se prépare depuis le mandat) et la prospection pour un contact qui l'a
 * refusée. `null` : rien à annoncer.
 */
export function usageAnnonce(
  tache: Parameters<typeof usageConseille>[0],
  contact: Pick<Contact, 'temperature' | 'opposition_demarchage' | 'accord_appel'>,
): UsageModele | null {
  const usage = usageConseille(tache, contact)
  if (usage === null || usage === 'compte_rendu_vendeur') return null
  if (USAGES_PROSPECTION.includes(usage) && !prospectionPermise(contact)) return null
  return usage
}
