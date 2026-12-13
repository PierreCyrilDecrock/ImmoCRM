import { formaterDate } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import type { Ligne } from '../../lib/donnees'
import { libelleTypes, type Bien } from '../biens/biens'
import {
  horaireActivite,
  lignesCompteRenduVisite,
  titreActivite,
  type ActiviteAffichee,
} from '../activites/activites'
import { libelleReaction } from '../acquereurs/biens-proposes'
import {
  libelleBudget,
  libelleEtapeAcquereur,
  libelleEtatAcquereur,
  libelleFinancement,
  libelleTypesRecherches,
  libelleUrgence,
} from '../acquereurs/pipeline-acquereur'
import { resumeAccord } from '../contacts/consentement'
import { libelleRole, libelleSource, nomComplet, TEMPERATURES } from '../contacts/contacts'
import type { DonneesContact } from '../contacts/export-contact'
import { titreMandat } from '../mandats/regles-mandat'
import { libelleEtape, libelleEtatProjet } from '../projets/pipeline-vendeur'
import { horaireTache, libelleCategorie } from '../taches/taches'
import {
  libelleEtapeTransaction,
  libelleEtatOffre,
  phraseIssue,
  resumeOffre,
} from '../transactions/regles-transaction'

/**
 * Résumé d'une fiche avant un appel (étape 4.2). L'application n'appelle aucun service
 * extérieur : elle prépare une demande complète (le « prompt ») que l'on colle dans
 * l'assistant d'IA de son choix, puis on colle sa réponse, gardée en cache sur la fiche.
 * Ce fichier ne contient que des calculs, sans accès à la base.
 */

export type ResumeContact = Ligne<'resumes_contacts'>

/** Nombre d'activités du journal fournies à l'IA : les plus récentes. */
export const MAX_ACTIVITES_DEMANDE = 40

/** Longueur maximale d'un compte rendu dans la demande ; au-delà, il est coupé. */
export const LONGUEUR_MAX_COMPTE_RENDU = 800

/** Nombre maximal de tâches à venir fournies à l'IA. */
export const MAX_TACHES_DEMANDE = 15

/** Longueur maximale du résumé enregistré (même limite que la base). */
export const LONGUEUR_MAX_RESUME = 4000

/** Les cinq lignes du résumé, dans l'ordre. */
export const RUBRIQUES_RESUME = [
  { cle: 'qui', libelle: 'Qui' },
  { cle: 'projet', libelle: 'Projet' },
  { cle: 'etat', libelle: 'Où on en est' },
  { cle: 'promis', libelle: 'Promis' },
  { cle: 'aborder', libelle: 'À aborder' },
] as const

export type CleRubrique = (typeof RUBRIQUES_RESUME)[number]['cle']

/** L'état du journal d'un contact à un instant : de quoi savoir s'il a changé depuis. */
export type EtatJournal = {
  /** Nombre d'activités du contact, retirées comprises. */
  nombre: number
  /** Dernière modification d'une activité (création comprise) ; `null` sans activité. */
  majLe: string | null
}

/** La demande prête à copier, avec ce qu'il faudra enregistrer avec la réponse. */
export type Demande = {
  texte: string
  /** Les activités fournies, dans l'ordre des repères A1, A2… */
  activitesIds: string[]
}

const TEXTE_VIDE = 'non renseigné'

function couper(texte: string, longueur: number): string {
  const net = texte.trim().replace(/\s+/g, ' ')
  return net.length <= longueur ? net : `${net.slice(0, longueur - 1).trimEnd()}…`
}

function joindre(morceaux: readonly (string | null | false | undefined)[]): string {
  return morceaux.filter((m): m is string => typeof m === 'string' && m !== '').join(' — ')
}

const date = (valeur: string | null) => (valeur === null ? null : formaterDate(valeur))
const montant = (valeur: number | null) => (valeur === null ? null : formaterPrix(valeur))

/**
 * Un bien décrit sans son adresse précise : type, pièces, surface et commune suffisent à le
 * reconnaître, sans envoyer la rue à l'IA.
 */
export function bienSansAdresse(
  bien: Pick<Bien, 'type' | 'categorie' | 'pieces' | 'surface' | 'ville'>,
): string {
  return [
    libelleTypes(bien),
    bien.pieces === null ? null : `${bien.pieces} pièces`,
    bien.surface === null ? null : `${bien.surface} m²`,
    bien.ville === '' ? null : `à ${bien.ville}`,
  ]
    .filter((m) => m !== null)
    .join(', ')
}

function titre(texte: string): string {
  return `\n=== ${texte.toUpperCase()} ===`
}

function lignesFiche({ contact }: DonneesContact): string[] {
  const temperature = TEMPERATURES.find((option) => option.valeur === contact.temperature)
  const champs: [string, string][] = [
    ['Nom', nomComplet(contact)],
    ['Type', contact.type === 'societe' ? 'société' : 'particulier'],
    ['Rôles', contact.roles.map(libelleRole).join(', ')],
    ['Étiquettes', contact.etiquettes.join(', ')],
    ['Température', temperature === undefined ? '' : temperature.libelle],
    ['Commune', contact.ville],
    [
      'Source',
      [libelleSource(contact.source), contact.source_detail]
        .filter((m) => m !== null && m !== undefined && m !== '')
        .join(', '),
    ],
    ['Client existant', contact.client_existant ? 'oui' : 'non'],
    ['Accord pour être appelé', resumeAccord(contact)],
    ['Opposé au démarchage', contact.opposition_demarchage ? 'oui' : 'non'],
    ['Dernier contact', formaterDate(contact.dernier_contact_le)],
    ['Fiche créée le', formaterDate(contact.created_at)],
    ['Notes', couper(contact.notes, 1500)],
  ]
  return champs.map(([nom, valeur]) => `${nom} : ${valeur === '' ? TEXTE_VIDE : valeur}`)
}

function lignesProjets(donnees: DonneesContact): string[] {
  const lignes: string[] = []
  for (const { projet, bien } of donnees.projetsVendeurs) {
    if (projet.archived_at !== null) continue
    lignes.push(
      `- Vente${bien === null ? '' : ` : ${bienSansAdresse(bien)}`} — ${joindre([
        `étape « ${libelleEtape(projet.etape)} »`,
        libelleEtatProjet(projet.etat).toLowerCase(),
        `ouvert le ${formaterDate(projet.created_at)}`,
        projet.motif_vente === '' ? null : `motif : ${projet.motif_vente}`,
        date(projet.echeance_souhaitee) &&
          `échéance souhaitée : ${date(projet.echeance_souhaitee)}`,
        montant(projet.prix_espere) && `prix espéré : ${montant(projet.prix_espere)}`,
        projet.estimation_basse === null || projet.estimation_haute === null
          ? null
          : `estimé entre ${formaterPrix(projet.estimation_basse)} et ${formaterPrix(projet.estimation_haute)}`,
        date(projet.avis_remis_le) && `avis de valeur remis le ${date(projet.avis_remis_le)}`,
        projet.mandat_ailleurs ? 'mandat signé ailleurs' : null,
        date(projet.recontacter_le) && `à recontacter le ${date(projet.recontacter_le)}`,
        projet.notes === '' ? null : `notes : ${couper(projet.notes, 500)}`,
      ])}`,
    )
  }
  for (const { affiche, proposes } of donnees.projetsAcquereurs) {
    const { projet } = affiche
    if (projet.archived_at !== null) continue
    lignes.push(
      `- Achat — ${joindre([
        `étape « ${libelleEtapeAcquereur(projet.etape)} »`,
        libelleEtatAcquereur(projet.etat).toLowerCase(),
        `ouvert le ${formaterDate(projet.created_at)}`,
        projet.co_acquereur_id === null ? null : 'avec un co-acquéreur',
        libelleTypesRecherches(projet) || null,
        projet.secteurs.length === 0 ? null : `secteurs : ${projet.secteurs.join(', ')}`,
        libelleBudget(projet.budget_min, projet.budget_max) || null,
        projet.surface_min === null ? null : `au moins ${projet.surface_min} m²`,
        projet.pieces_min === null ? null : `au moins ${projet.pieces_min} pièces`,
        projet.criteres_indispensables && `indispensable : ${projet.criteres_indispensables}`,
        projet.criteres_souhaites && `souhaité : ${projet.criteres_souhaites}`,
        projet.urgence === null ? null : `urgence : ${libelleUrgence(projet.urgence)}`,
        projet.financement === null
          ? null
          : `financement : ${libelleFinancement(projet.financement)}`,
        projet.bien_a_vendre ? 'a un bien à vendre avant' : null,
        date(projet.recontacter_le) && `à recontacter le ${date(projet.recontacter_le)}`,
        projet.notes === '' ? null : `notes : ${couper(projet.notes, 500)}`,
      ])}`,
    )
    for (const { propose, bien } of proposes) {
      if (propose.archived_at !== null) continue
      lignes.push(
        `  · bien proposé le ${formaterDate(propose.propose_le)}${bien === null ? '' : ` : ${bienSansAdresse(bien)}`} — réaction : ${libelleReaction(propose.reaction).toLowerCase()}${propose.raison_refus === '' ? '' : ` (${propose.raison_refus})`}`,
      )
    }
  }
  for (const { mandat } of donnees.mandats) {
    if (mandat.archived_at !== null) continue
    lignes.push(
      `- ${joindre([
        titreMandat(mandat),
        `signé le ${formaterDate(mandat.date_signature)}`,
        `prix : ${formaterPrix(mandat.prix_vente)}`,
        mandat.date_fin === null ? null : `fin le ${formaterDate(mandat.date_fin)}`,
        mandat.etat === 'actif' ? 'en cours' : 'terminé',
      ])}`,
    )
  }
  for (const { offre, bien } of donnees.offres) {
    if (offre.archived_at !== null) continue
    lignes.push(
      `- Offre${bien === null ? '' : ` sur ${bienSansAdresse(bien)}`} — ${joindre([
        resumeOffre(offre),
        libelleEtatOffre(offre.etat).toLowerCase(),
        offre.conditions === '' ? null : `conditions : ${offre.conditions}`,
      ])}`,
    )
  }
  for (const { transaction, bien, roles } of donnees.ventes) {
    if (transaction.archived_at !== null) continue
    lignes.push(
      `- Vente en tant que ${roles.join(' et ')}${bien === null ? '' : ` : ${bienSansAdresse(bien)}`} — ${joindre(
        [
          `prix : ${formaterPrix(transaction.prix_vente)}`,
          date(transaction.compromis_le) && `compromis le ${date(transaction.compromis_le)}`,
          date(transaction.acte_le) && `acte le ${date(transaction.acte_le)}`,
          transaction.etat === 'en_cours'
            ? `en cours, étape « ${libelleEtapeTransaction(transaction.etape)} »`
            : phraseIssue(transaction).toLowerCase(),
        ],
      )}`,
    )
  }
  for (const { bien, lien } of donnees.biens) {
    if (lien.archived_at !== null) continue
    lignes.push(`- Propriétaire : ${bienSansAdresse(bien)}`)
  }
  return lignes.length === 0 ? ['Aucun.'] : lignes
}

function lignesTaches(donnees: DonneesContact, aujourdhui: string): string[] {
  const aFaire = donnees.taches
    .filter(({ tache }) => tache.etat === 'a_faire' && tache.archived_at === null)
    .sort((a, b) => a.tache.echeance.localeCompare(b.tache.echeance))
    .slice(0, MAX_TACHES_DEMANDE)
  if (aFaire.length === 0) return ['Aucune.']
  return aFaire.map(({ tache, bien }) => {
    const horaire = horaireTache(tache)
    return `- ${joindre([
      `${formaterDate(tache.echeance)}${horaire === '' ? '' : `, ${horaire}`}${tache.echeance < aujourdhui ? ' (en retard)' : ''}`,
      libelleCategorie(tache.categorie),
      tache.titre,
      bien === null ? null : `bien : ${bienSansAdresse(bien)}`,
      tache.motif === '' ? null : `motif : ${tache.motif}`,
    ])}`
  })
}

/** Les activités fournies : celles qui sont au journal, les plus récentes d'abord. */
export function activitesDeLaDemande(activites: readonly ActiviteAffichee[]): ActiviteAffichee[] {
  return activites
    .filter(({ activite }) => activite.archived_at === null)
    .sort((a, b) =>
      `${b.activite.date_activite} ${b.activite.heure}`.localeCompare(
        `${a.activite.date_activite} ${a.activite.heure}`,
      ),
    )
    .slice(0, MAX_ACTIVITES_DEMANDE)
}

/** Une activité en une ligne, précédée de son repère (`[A3]`). */
export function ligneActivite({ activite, bien }: ActiviteAffichee, rang: number): string {
  return `[A${rang + 1}] ${joindre([
    `${formaterDate(`${activite.date_activite}T12:00:00Z`)}, ${horaireActivite(activite)}`,
    titreActivite(activite),
    bien === null ? null : `bien : ${bienSansAdresse(bien)}`,
    ...lignesCompteRenduVisite(activite).map(
      ([nom, valeur]) => `${nom.toLowerCase()} : ${couper(valeur, 300)}`,
    ),
    activite.compte_rendu === ''
      ? null
      : `compte rendu : ${couper(activite.compte_rendu, LONGUEUR_MAX_COMPTE_RENDU)}`,
  ])}`
}

/**
 * La demande à coller dans un assistant d'IA. Elle contient la fiche (sans téléphone, courriel
 * ni adresse), les projets en cours, les tâches à venir et les dernières activités du journal,
 * chacune avec son repère, que le résumé devra citer. `aujourdhui` : `2026-12-13`.
 */
export function preparerDemande(donnees: DonneesContact, aujourdhui: string): Demande {
  const activites = activitesDeLaDemande(donnees.activites)
  const total = donnees.activites.filter(({ activite }) => activite.archived_at === null).length
  const format = RUBRIQUES_RESUME.map(({ libelle }) => `${libelle} : …`).join('\n')
  const texte = [
    'Tu aides un agent immobilier (mandataire) qui va appeler la personne décrite ci-dessous. Il veut savoir en dix secondes où il en est avec elle.',
    '',
    'Réponds par exactement cinq lignes, sans introduction, sans conclusion, sans mise en forme, dans ce format :',
    format,
    '',
    'Règles :',
    '- Appuie-toi uniquement sur les informations ci-dessous. N’invente rien et ne suppose rien.',
    '- Si une ligne n’a aucune information, écris « Rien d’enregistré. » Si la fiche est presque vide, dis-le simplement.',
    '- Après chaque fait tiré du journal, cite son repère entre crochets, par exemple [A1] ou [A2, A5].',
    '- « Qui » : qui est la personne, en quelques mots. « Projet » : ce qu’elle veut vendre ou acheter. « Où on en est » : le dernier état du dossier. « Promis » : ce que l’agent ou la personne s’est engagé à faire et qui n’est pas encore fait. « À aborder » : ce qu’il faut dire ou demander pendant cet appel.',
    '- Chaque ligne fait au plus 200 caractères, en français simple.',
    `- Nous sommes le ${formaterDate(`${aujourdhui}T12:00:00Z`)}.`,
    titre('Fiche'),
    ...lignesFiche(donnees),
    titre('Projets, mandats, offres et ventes en cours'),
    ...lignesProjets(donnees),
    titre('Tâches et rendez-vous à venir'),
    ...lignesTaches(donnees, aujourdhui),
    titre(
      activites.length < total
        ? `Journal : les ${activites.length} dernières activités sur ${total}, la plus récente d’abord`
        : 'Journal, la plus récente d’abord',
    ),
    ...(activites.length === 0 ? ['Aucune activité.'] : activites.map(ligneActivite)),
  ].join('\n')
  return { texte: `${texte}\n`, activitesIds: activites.map(({ activite }) => activite.id) }
}

/**
 * À jour, ou dépassé : une activité a été ajoutée, modifiée ou retirée depuis la demande.
 */
export function resumeAJour(
  resume: Pick<ResumeContact, 'activites_nombre' | 'activites_maj_le'>,
  journal: EtatJournal,
): boolean {
  if (resume.activites_nombre !== journal.nombre) return false
  if (resume.activites_maj_le === null || journal.majLe === null)
    return resume.activites_maj_le === journal.majLe
  return Date.parse(resume.activites_maj_le) === Date.parse(journal.majLe)
}

/**
 * La réponse collée, nettoyée : sans balises de code ni gras, sans lignes vides au début ou
 * à la fin. `null` si elle est vide.
 */
export function nettoyerReponse(texte: string): string | null {
  const net = texte
    .replace(/```[a-z]*\n?/gi, '')
    .replace(/\*\*|__/g, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((ligne) => ligne.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return net === '' ? null : net
}

/** Erreur à afficher sous le champ de la réponse, ou `null` si elle peut être enregistrée. */
export function erreurReponse(texte: string): string | null {
  const net = nettoyerReponse(texte)
  if (net === null) return "Collez ici la réponse de l'IA."
  if (net.length > LONGUEUR_MAX_RESUME)
    return `La réponse est trop longue (${net.length} caractères, ${LONGUEUR_MAX_RESUME} au plus) : demandez à l'IA de s'en tenir aux cinq lignes.`
  return null
}

function sansAccent(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export type LigneResume = { cle: CleRubrique; libelle: string; texte: string }

/**
 * Les cinq lignes du résumé, reconnues à leur libellé (« Qui : … »), même précédées d'une
 * puce ou d'un numéro. Les lignes qui ne commencent par aucun libellé sont rattachées à la
 * précédente. `lignes` est vide si aucun libellé n'est reconnu : le texte s'affiche alors tel
 * quel.
 */
export function lireLignesResume(texte: string): LigneResume[] {
  const lignes: LigneResume[] = []
  for (const brute of texte.split('\n')) {
    const ligne = brute.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').trim()
    if (ligne === '') continue
    const deuxPoints = ligne.indexOf(':')
    const tete = deuxPoints === -1 ? '' : sansAccent(ligne.slice(0, deuxPoints)).trim()
    const rubrique = RUBRIQUES_RESUME.find(({ libelle }) => sansAccent(libelle) === tete)
    if (rubrique !== undefined && !lignes.some((l) => l.cle === rubrique.cle)) {
      lignes.push({
        cle: rubrique.cle,
        libelle: rubrique.libelle,
        texte: ligne.slice(deuxPoints + 1).trim(),
      })
      continue
    }
    const derniere = lignes.at(-1)
    if (derniere !== undefined) derniere.texte = `${derniere.texte} ${ligne}`.trim()
  }
  return lignes
}

/** Les repères cités par le résumé (`[A2]`, `[A1, A3]`), dans l'ordre, sans doublon : 2, 1, 3. */
export function reperesCites(texte: string): number[] {
  const cites: number[] = []
  for (const groupe of texte.matchAll(/\[([^\]]*)\]/g)) {
    for (const repere of (groupe[1] ?? '').matchAll(/A\s*(\d+)/gi)) {
      const rang = Number(repere[1])
      if (rang > 0 && !cites.includes(rang)) cites.push(rang)
    }
  }
  return cites
}

/**
 * Les activités dont le résumé est tiré : celles qu'il cite, ou toutes celles fournies s'il
 * n'en cite aucune. Un repère inconnu (au-delà des activités fournies) est ignoré.
 */
export function sourcesDuResume(
  texte: string,
  activitesIds: readonly string[],
): { repere: number; id: string }[] {
  const cites = reperesCites(texte).filter((rang) => rang <= activitesIds.length)
  const rangs =
    cites.length > 0 ? [...cites].sort((a, b) => a - b) : activitesIds.map((_, i) => i + 1)
  return rangs.map((rang) => ({ repere: rang, id: activitesIds[rang - 1] ?? '' }))
}
