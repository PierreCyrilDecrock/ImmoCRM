/**
 * Le catalogue des automatisations (étape 2.6). Principe du cadrage : le CRM automatise la
 * création de tâches et de rappels, jamais l'envoi d'un message sans validation.
 *
 * Une règle = un déclencheur, et ce qu'il produit : des tâches (la plupart), une proposition
 * à valider (la relance suivante), des alertes (fin de mandat) ou une liste de revue (contacts
 * sans prochaine action). La base applique les règles qui créent des tâches (migrations 0025
 * et 0026) avec les mêmes identifiants, les mêmes délais conseillés et les mêmes clés de
 * déclenchement que `moteur.ts`, qui les décrit et les teste.
 */

import { dateDuJour, formaterJourMois } from '../../lib/dates'

/** Identifiant d'une règle, identique dans la base (`taches.automatisation`). */
export type IdRegle =
  | 'relance_suivante'
  | 'estimation_realisee'
  | 'visite_terminee'
  | 'checklist_mise_en_vente'
  | 'compte_rendu_vendeur'
  | 'alertes_mandat'
  | 'echeancier_compromis'
  | 'acte_signe'
  | 'revue_sans_action'
  | 'rapprochement'

/** Ce que produit la règle. */
export type EffetRegle = 'taches' | 'proposition' | 'alertes' | 'liste'

/** Un délai réglable : en jours (ou en mois) après le déclencheur, ou avant une échéance. */
export type DefinitionDelai = {
  cle: string
  libelle: string
  defaut: number
  min: number
  max: number
  /** Un délai, ou une marge en pourcentage (rapprochement). */
  unite: 'jours' | 'mois' | 'pourcent'
}

export type Regle = {
  id: IdRegle
  nom: string
  /**
   * Le nom en deux ou trois mots, sur la ligne d'une tâche qu'elle a créée (« Auto · Mise en
   * vente », étape G.6).
   */
  nomCourt: string
  /** Le déclencheur, en une phrase. */
  declencheur: string
  /** Ce qui est créé, en une phrase. */
  action: string
  effet: EffetRegle
  /**
   * La règle en une ligne (étape G.5) : le déclencheur et ce qu'il produit, en quelques mots.
   * `{cle}` est remplacé par la valeur réglée du délai de cette clé (« tous les {frequence} »).
   */
  resume: { quand: string; alors: string }
  delais: readonly DefinitionDelai[]
  /** Ce qui ne se règle pas ici, et pourquoi. */
  remarque?: string
}

const jours = (cle: string, libelle: string, defaut: number, min = 0, max = 365) => ({
  cle,
  libelle,
  defaut,
  min,
  max,
  unite: 'jours' as const,
})

/** Les règles, dans l'ordre de la vie d'un dossier. */
export const REGLES: readonly Regle[] = [
  {
    id: 'relance_suivante',
    nom: 'Relance suivante',
    nomCourt: 'Relance',
    declencheur: 'Une tâche liée à un contact est cochée.',
    action:
      'La prochaine relance est proposée à la date que donne la température du contact ; vous la validez ou la changez.',
    effet: 'proposition',
    resume: { quand: 'Tâche d’un contact cochée', alors: 'relance suivante proposée' },
    delais: [],
    remarque: 'Les délais par température se règlent dans « Rythme des relances », ci-dessous.',
  },
  {
    id: 'estimation_realisee',
    nom: 'Estimation réalisée',
    nomCourt: 'Estimation',
    declencheur:
      'Une tâche d’estimation est cochée, ou une estimation du jour est notée au journal.',
    action: 'Deux tâches : envoyer l’avis de valeur, puis rappeler le vendeur.',
    effet: 'taches',
    resume: { quand: 'Estimation faite', alors: 'avis de valeur, puis rappel du vendeur' },
    delais: [
      jours('avis_valeur', 'Envoi de l’avis de valeur', 2, 0, 30),
      jours('rappel_vendeur', 'Rappel du vendeur', 7, 0, 60),
    ],
  },
  {
    id: 'visite_terminee',
    nom: 'Visite terminée',
    nomCourt: 'Visite',
    declencheur: 'Une tâche de visite est cochée.',
    action:
      'Deux tâches : recueillir le compte rendu à chaud (le compte rendu saisi la clôt), puis rappeler l’acquéreur.',
    effet: 'taches',
    resume: { quand: 'Visite faite', alors: 'compte rendu, puis rappel de l’acquéreur' },
    delais: [
      jours('compte_rendu', 'Compte rendu à chaud', 0, 0, 7),
      jours('rappel_acquereur', 'Rappel de l’acquéreur', 1, 0, 30),
    ],
  },
  {
    id: 'checklist_mise_en_vente',
    nom: 'Checklist de mise en vente',
    nomCourt: 'Mise en vente',
    declencheur: 'Un mandat est signé.',
    action:
      'Une tâche par ligne datée de la checklist : diagnostics, photos, annonce, panneau, diffusion.',
    effet: 'taches',
    resume: { quand: 'Mandat signé', alors: 'tâches de mise en vente' },
    delais: [],
    remarque: 'Les lignes et leurs délais se règlent dans le modèle « Mise en vente » (Réglages).',
  },
  {
    id: 'rapprochement',
    nom: 'Rapprochement acquéreurs-biens',
    nomCourt: 'Rapprochement',
    declencheur: 'Un bien entre en mandat ou baisse de prix.',
    action:
      'Les acquéreurs dont la recherche correspond sont listés dans le bloc Nouveautés de l’écran Aujourd’hui ; « Proposer » ajoute le bien à leur sélection et crée la tâche de contact.',
    effet: 'liste',
    resume: { quand: 'Bien en mandat ou baisse de prix', alors: 'acquéreurs à proposer' },
    delais: [
      {
        cle: 'marge',
        libelle: 'Marge au-dessus du budget',
        defaut: 5,
        min: 0,
        max: 30,
        unite: 'pourcent',
      },
      jours('jours', 'Durée dans les Nouveautés', 14, 1, 60),
    ],
    remarque:
      'La marge vaut aussi pour les listes « Acquéreurs correspondants » et « Biens correspondants » des fiches, qui restent calculées quand la règle est désactivée.',
  },
  {
    id: 'compte_rendu_vendeur',
    nom: 'Compte rendu au vendeur',
    nomCourt: 'Compte rendu',
    declencheur: 'Un mandat est actif.',
    action:
      'Une tâche « Compte rendu au vendeur » à intervalle régulier, avec le texte préparé à l’ouverture.',
    effet: 'taches',
    resume: { quand: 'Mandat actif', alors: 'compte rendu au vendeur tous les {frequence}' },
    delais: [jours('frequence', 'Fréquence', 15, 7, 60)],
  },
  {
    id: 'alertes_mandat',
    nom: 'Mandat proche de son terme',
    nomCourt: 'Fin de mandat',
    declencheur: 'Un mandat actif approche de sa date de fin.',
    action:
      'Une alerte sur l’écran Aujourd’hui, à deux paliers : renouveler, renégocier le prix ou clôturer.',
    effet: 'alertes',
    resume: { quand: 'Fin de mandat à {premiere} puis {seconde}', alors: 'alerte' },
    delais: [
      jours('premiere', 'Première alerte, jours avant la fin', 30, 2, 120),
      jours('seconde', 'Seconde alerte, jours avant la fin', 15, 1, 60),
    ],
  },
  {
    id: 'echeancier_compromis',
    nom: 'Échéancier du compromis',
    nomCourt: 'Compromis',
    declencheur: 'Un compromis est signé.',
    action:
      'L’échéancier du dossier et une tâche par échéance : rétractation, dépôt du prêt, accord de prêt, acte.',
    effet: 'taches',
    resume: { quand: 'Compromis signé', alors: 'une tâche par échéance' },
    delais: [
      jours('depot_pret', 'Dépôt de la demande de prêt', 10, 1, 60),
      jours('obtention_pret', 'Obtention du prêt', 45, 30, 120),
      jours('acte', 'Signature de l’acte', 90, 30, 365),
    ],
    remarque:
      'Jours après le compromis. Le délai de rétractation de l’acquéreur (10 jours) est fixé par la loi.',
  },
  {
    id: 'acte_signe',
    nom: 'Acte signé',
    nomCourt: 'Après l’acte',
    declencheur: 'L’acte authentique est signé.',
    action:
      'Pour le vendeur et l’acquéreur : demande d’avis client, demande de recommandation, nouvelles, appel à la date anniversaire. Ils passent en veille client.',
    effet: 'taches',
    resume: { quand: 'Acte signé', alors: 'avis, recommandation, nouvelles' },
    delais: [
      jours('avis_client', 'Demande d’avis client', 7, 0, 60),
      jours('recommandation', 'Demande de recommandation', 30, 0, 120),
      {
        cle: 'nouvelles',
        libelle: 'Prise de nouvelles',
        defaut: 6,
        min: 1,
        max: 11,
        unite: 'mois',
      },
    ],
    remarque: 'L’appel d’anniversaire tombe un an après l’acte.',
  },
  {
    id: 'revue_sans_action',
    nom: 'Contacts sans prochaine action',
    nomCourt: 'Revue',
    declencheur: 'Un contact n’a plus aucune tâche à faire.',
    action:
      'Il est signalé sur l’écran Aujourd’hui et listé dans Contacts, onglet « Sans prochaine action », pour la revue du vendredi.',
    effet: 'liste',
    resume: { quand: 'Contact sans tâche à faire', alors: 'revue du vendredi' },
    delais: [],
  },
]

export const IDS_REGLES: readonly IdRegle[] = REGLES.map((regle) => regle.id)

export function regle(id: IdRegle): Regle {
  const trouvee = REGLES.find((r) => r.id === id)
  if (trouvee === undefined) throw new Error(`Règle inconnue : ${id}`)
  return trouvee
}

export function estIdRegle(valeur: unknown): valeur is IdRegle {
  return typeof valeur === 'string' && (IDS_REGLES as readonly string[]).includes(valeur)
}

/** Le nom d'une règle, pour la mention portée par une tâche ; `null` si elle est inconnue. */
export function nomRegle(id: string | null): string | null {
  return estIdRegle(id) ? regle(id).nom : null
}

/** Le nom court d'une règle (« Mise en vente ») ; `null` si elle est inconnue. */
export function nomCourtRegle(id: string | null): string | null {
  return estIdRegle(id) ? regle(id).nomCourt : null
}

/** La page des automatisations, où chaque règle se règle. */
export const ADRESSE_AUTOMATISATIONS = '/plus/reglages/automatisations'

/**
 * D'où vient une tâche créée par une règle (étape G.6, règle 17 : un symbole dit d'où il
 * vient) : « Créée par la règle « Checklist de mise en vente », le 27 octobre ». Le jour est
 * celui de la création, à Paris ; l'année n'est écrite que si elle diffère. `null` pour une
 * tâche saisie à la main (ou une règle inconnue).
 */
export function origineTache(
  tache: { automatisation: string | null; created_at: string },
  aujourdhui: string,
): string | null {
  const nom = nomRegle(tache.automatisation)
  if (nom === null) return null
  const instant = new Date(tache.created_at)
  const jour = Number.isNaN(instant.getTime())
    ? ''
    : formaterJourMois(dateDuJour(instant), aujourdhui)
  // Espaces insécables dans les guillemets : « et » ne passent pas seuls à la ligne.
  const regleCitee = `la règle «\u00a0${nom}\u00a0»`
  return jour === '' ? `Créée par ${regleCitee}` : `Créée par ${regleCitee}, le ${jour}`
}

// ---------------------------------------------------------------------------
// Réglages
// ---------------------------------------------------------------------------

export type ReglageRegle = { active: boolean; delais: Record<string, number> }
export type ReglagesAutomatisations = Record<IdRegle, ReglageRegle>

function reglageParDefaut(r: Regle): ReglageRegle {
  return {
    active: true,
    delais: Object.fromEntries(r.delais.map((delai) => [delai.cle, delai.defaut])),
  }
}

export const AUTOMATISATIONS_PAR_DEFAUT: ReglagesAutomatisations = Object.fromEntries(
  REGLES.map((r) => [r.id, reglageParDefaut(r)]),
) as ReglagesAutomatisations

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function delaiAccepte(definition: DefinitionDelai, valeur: unknown): valeur is number {
  return (
    typeof valeur === 'number' &&
    Number.isInteger(valeur) &&
    valeur >= definition.min &&
    valeur <= definition.max
  )
}

/**
 * Les réglages tels que l'application les utilise, depuis la colonne `reglages.automatisations`.
 * Ce qui manque ou n'est pas lisible reprend la valeur conseillée : une règle est active par
 * défaut.
 */
export function lireAutomatisations(colonne: unknown): ReglagesAutomatisations {
  const brut = estObjet(colonne) ? colonne : {}
  const lus = REGLES.map((r): [IdRegle, ReglageRegle] => {
    const entree = brut[r.id]
    const contenu = estObjet(entree) ? entree : {}
    const delais = estObjet(contenu.delais) ? contenu.delais : {}
    return [
      r.id,
      {
        active: contenu.active !== false,
        delais: Object.fromEntries(
          r.delais.map((d) => [d.cle, delaiAccepte(d, delais[d.cle]) ? delais[d.cle] : d.defaut]),
        ) as Record<string, number>,
      },
    ]
  })
  return Object.fromEntries(lus) as ReglagesAutomatisations
}

/**
 * Ce qui est enregistré dans la base : seules les différences avec les valeurs conseillées,
 * pour qu'un délai conseillé changé plus tard s'applique à qui ne l'a pas modifié.
 */
export function versColonneAutomatisations(
  reglages: ReglagesAutomatisations,
): Record<string, { active?: boolean; delais?: Record<string, number> }> {
  const colonne: Record<string, { active?: boolean; delais?: Record<string, number> }> = {}
  for (const r of REGLES) {
    const reglage = reglages[r.id]
    const delais = Object.fromEntries(
      r.delais
        .filter((d) => reglage.delais[d.cle] !== d.defaut)
        .map((d) => [d.cle, reglage.delais[d.cle] ?? d.defaut]),
    )
    const entree: { active?: boolean; delais?: Record<string, number> } = {}
    if (!reglage.active) entree.active = false
    if (Object.keys(delais).length > 0) entree.delais = delais
    if (Object.keys(entree).length > 0) colonne[r.id] = entree
  }
  return colonne
}

export type ErreursAutomatisations = Partial<Record<IdRegle, Record<string, string>>>

/** Vérifie les délais saisis. Renvoie les erreurs par règle et par délai (vide : tout va bien). */
export function validerAutomatisations(reglages: ReglagesAutomatisations): ErreursAutomatisations {
  const erreurs: ErreursAutomatisations = {}
  const noter = (id: IdRegle, cle: string, message: string) => {
    erreurs[id] = { ...erreurs[id], [cle]: message }
  }
  for (const r of REGLES) {
    for (const d of r.delais) {
      if (!delaiAccepte(d, r.id in reglages ? reglages[r.id].delais[d.cle] : undefined)) {
        const unite = d.unite === 'pourcent' ? '%' : d.unite
        noter(r.id, d.cle, `Un nombre entier de ${d.min} à ${d.max} ${unite}.`)
      }
    }
  }
  const alertes = reglages.alertes_mandat.delais
  const premiere = alertes.premiere ?? 30
  const seconde = alertes.seconde ?? 15
  if (erreurs.alertes_mandat === undefined && seconde >= premiere) {
    noter(
      'alertes_mandat',
      'seconde',
      'La seconde alerte vient après la première : moins de jours.',
    )
  }
  return erreurs
}

/** Vrai si les deux réglages sont identiques. */
export function memesAutomatisations(
  a: ReglagesAutomatisations,
  b: ReglagesAutomatisations,
): boolean {
  return (
    JSON.stringify(versColonneAutomatisations(a)) === JSON.stringify(versColonneAutomatisations(b))
  )
}

/** « 2 jours », « le jour même », « 6 mois », « 5 % ». */
export function libelleDuree(nombre: number, unite: DefinitionDelai['unite']): string {
  if (unite === 'pourcent') return `${nombre} %`
  if (unite === 'mois') return `${nombre} mois`
  if (nombre === 0) return 'le jour même'
  return nombre === 1 ? '1 jour' : `${nombre} jours`
}

/** « 15 j », « le jour même », « 6 mois », « 5 % » : un délai dit court, pour une ligne. */
export function libelleDureeCourt(nombre: number, unite: DefinitionDelai['unite']): string {
  if (unite === 'pourcent') return `${nombre} %`
  if (unite === 'mois') return `${nombre} mois`
  return nombre === 0 ? 'le jour même' : `${nombre} j`
}

/**
 * La règle en une phrase courte, « quand → alors » (étape G.5) : « Mandat actif → compte rendu
 * au vendeur tous les 15 j ». Un délai cité prend sa valeur réglée, ou la valeur conseillée si
 * elle n'est pas lisible.
 */
export function phraseRegle(r: Regle, reglage?: ReglageRegle): string {
  const remplir = (texte: string) =>
    texte.replace(/\{(\w+)\}/g, (entier, cle: string) => {
      const definition = r.delais.find((d) => d.cle === cle)
      if (definition === undefined) return entier
      const valeur = reglage?.delais[cle]
      const retenue = delaiAccepte(definition, valeur) ? valeur : definition.defaut
      return libelleDureeCourt(retenue, definition.unite)
    })
  return `${remplir(r.resume.quand)} → ${remplir(r.resume.alors)}`
}

/** Une saisie de délai lue en nombre entier ; `null` si elle n'en est pas un. */
function entierSaisi(saisie: string | number): number | null {
  const texte = String(saisie).trim()
  if (texte === '') return null
  const nombre = Number(texte)
  return Number.isInteger(nombre) ? nombre : null
}

/**
 * Ce qui s'écrit sous un délai (étape G.5) : rien quand il vaut la valeur conseillée (ou qu'il
 * n'est pas lisible : l'erreur le dira), sinon « Modifié · conseillé 15 j ».
 */
export function ecartAuConseil(
  definition: DefinitionDelai,
  saisie: string | number,
): string | null {
  const nombre = entierSaisi(saisie)
  if (nombre === null || nombre === definition.defaut) return null
  return `Modifié · conseillé ${libelleDureeCourt(definition.defaut, definition.unite)}`
}

/** Vrai si un délai de la règle s'écarte de la valeur conseillée : la ligne repliée le dit. */
export function regleModifiee(
  r: Regle,
  saisies: Readonly<Record<string, string | number>>,
): boolean {
  return r.delais.some((d) => {
    const saisie = saisies[d.cle]
    return saisie !== undefined && ecartAuConseil(d, saisie) !== null
  })
}

/**
 * Le nombre de réglages qui diffèrent entre deux états (un interrupteur ou un délai compte
 * pour un) : ce que la barre d'enregistrement annonce.
 */
export function nombreReglagesModifies(
  courants: ReglagesAutomatisations,
  enregistres: ReglagesAutomatisations,
): number {
  let nombre = 0
  for (const r of REGLES) {
    if (courants[r.id].active !== enregistres[r.id].active) nombre += 1
    for (const d of r.delais) {
      if (!Object.is(courants[r.id].delais[d.cle], enregistres[r.id].delais[d.cle])) nombre += 1
    }
  }
  return nombre
}

/**
 * Le texte de la barre d'enregistrement collée en bas : « 1 réglage modifié », « 3 réglages
 * modifiés » ; `null` quand rien n'a changé (la barre ne s'affiche pas).
 */
export function phraseBarreReglages(nombre: number): string | null {
  if (nombre <= 0) return null
  return nombre === 1 ? '1 réglage modifié' : `${nombre} réglages modifiés`
}

/** Ce que la question « Quitter sans enregistrer ? » dit de la perte. */
export function phrasePerteReglages(nombre: number): string {
  return nombre <= 1
    ? 'Le réglage modifié sera perdu.'
    : `Les ${nombre} réglages modifiés seront perdus.`
}
