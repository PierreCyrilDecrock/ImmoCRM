import { ajouterJours, ecartJours } from '../../lib/dates'
import { ancienneteExport } from '../sauvegarde/rappel-export'
import { SANS_ACTION_A_L_ACCUEIL } from '../contacts/jamais-contactes'
import { JOURS_SANS_NOUVELLES } from '../mandats/suivi-vendeur'
import { JOURS_ENTRE_EXPORTS, JOURS_SAUVEGARDE_EN_RETARD } from '../sauvegarde/rappel-export'
import { prochainTri } from '../hygiene/fiches-inactives'
import { MAX_PASTILLE } from '../taches/retards'
import { JOURS_SANS_ACTIVITE } from './journee'
import { ADRESSE_ALERTES } from './onglets-journee'
import type { Alerte, GroupeAlertes } from './lecture-journee'

/**
 * Le bloc Alertes de l'écran Aujourd'hui, hiérarchisé (étape 2.10). La V2 a ajouté beaucoup
 * d'alertes ; le matin, il faut voir d'abord ce qui presse. L'étape 4.5 y ajoute les
 * obligations personnelles : échéances professionnelles (à 60 et 30 jours) et formation
 * continue (à partir du 1er novembre, si l'objectif de l'année n'est pas atteint).
 *
 * Chaque alerte a une échéance : le jour où il sera trop tard (fin du délai de rétractation,
 * date d'une condition suspensive, fin du mandat, date prévue d'une étape de la mise en
 * vente, 15 jours sans nouvelles pour un vendeur, 7 jours sans export…). Son urgence se
 * compte en jours avant cette échéance (négatif : dépassée), augmentés d'une marge selon
 * l'enjeu : rien pour une date fixée par la loi ou par le contrat, quelques jours pour ce
 * qui relève de l'organisation. Les alertes d'un groupe vont de la plus urgente à la
 * moins urgente, et les groupes suivent leur alerte la plus urgente.
 */

/** Les groupes du bloc Alertes. L'ordre départage deux groupes d'égale urgence. */
export const ORDRE_GROUPES = [
  'retractation',
  'echeance_vente',
  'mandat_echeance',
  'echeance_pro',
  'checklist_retard',
  'vendeur_sans_nouvelles',
  'export_a_faire',
  'tri_inactives',
  'formation_retard',
  'projet_sans_activite',
  'contact_sans_action',
] as const

export type CleGroupe = (typeof ORDRE_GROUPES)[number]

/** Titre de chaque groupe. */
export const TITRES_GROUPES: Record<CleGroupe, string> = {
  retractation: 'Délais de rétractation',
  echeance_vente: 'Conditions suspensives et échéances des ventes',
  mandat_echeance: 'Mandats qui arrivent à échéance',
  echeance_pro: 'Échéances professionnelles',
  checklist_retard: 'Mises en vente en retard',
  vendeur_sans_nouvelles: `Vendeurs sans nouvelles depuis ${JOURS_SANS_NOUVELLES} jours`,
  export_a_faire: 'Sauvegarde de vos données',
  tri_inactives: 'Tri des fiches inactives',
  formation_retard: 'Formation continue',
  projet_sans_activite: `Projets sans activité depuis ${JOURS_SANS_ACTIVITE} jours`,
  contact_sans_action: 'Contacts sans prochaine action',
}

/**
 * Marge ajoutée aux jours restants, selon l'enjeu. Zéro : délai légal ou contractuel (la
 * rétractation de l'acquéreur, une condition suspensive, l'acte, la fin d'un mandat).
 */
export const MARGES: Record<Alerte['genre'], number> = {
  echeance_vente: 0,
  mandat_echeance: 0,
  // Fin de l'attestation d'habilitation ou de l'assurance : une date fixe.
  echeance_pro: 0,
  checklist_retard: 5,
  // La fin de la rétractation du vendeur ouvre la diffusion : on s'y prépare, sans risque.
  retractation_mandat: 7,
  vendeur_sans_nouvelles: 7,
  export_a_faire: 7,
  // La sauvegarde automatique s'est arrêtée : avant le rappel d'export du même groupe.
  sauvegarde_en_retard: 0,
  // Le tri du trimestre (RGPD) : un rendez-vous d'organisation, sans date couperet.
  tri_inactives: 14,
  // Les heures de formation qui manquent avant le 31 décembre : on s'organise.
  formation_retard: 7,
  projet_sans_activite: 10,
  contact_sans_action: 0,
}

/** Urgence d'une alerte sans échéance (contact sans prochaine action) : après les autres. */
export const URGENCE_SANS_ECHEANCE = 60

/** Au plus, le nombre d'alertes montrées d'emblée dans un groupe ; les autres se déplient. */
export const ALERTES_D_EMBLEE = 3

/** Le groupe d'une alerte : la rétractation de l'acquéreur rejoint celle du vendeur. */
export function groupeDe(alerte: Alerte): CleGroupe {
  switch (alerte.genre) {
    case 'retractation_mandat':
      return 'retractation'
    case 'sauvegarde_en_retard':
      return 'export_a_faire'
    case 'echeance_vente':
      return alerte.echeance.nature === 'retractation' ? 'retractation' : 'echeance_vente'
    default:
      return alerte.genre
  }
}

/**
 * Jours avant l'échéance de l'alerte (0 : c'est aujourd'hui ; négatif : dépassée depuis
 * autant de jours) ; `null` : l'alerte n'a pas d'échéance.
 */
export function joursAvantEcheance(alerte: Alerte, aujourdhui: string): number | null {
  switch (alerte.genre) {
    case 'echeance_vente':
      return alerte.echeance.jours
    case 'mandat_echeance':
      return alerte.echeance.jours
    case 'retractation_mandat':
      return ecartJours(aujourdhui, alerte.retractation.fin)
    case 'checklist_retard':
      return ecartJours(aujourdhui, alerte.retard.premiereEcheance)
    case 'vendeur_sans_nouvelles':
      return JOURS_SANS_NOUVELLES - ecartJours(alerte.suivi.depuis, aujourdhui)
    case 'export_a_faire':
      // Jamais exporté : c'est à faire aujourd'hui.
      return alerte.jours === null ? 0 : JOURS_ENTRE_EXPORTS - alerte.jours
    case 'sauvegarde_en_retard':
      return JOURS_SAUVEGARDE_EN_RETARD - alerte.jours
    case 'tri_inactives':
      // Jamais fait : c'est à faire aujourd'hui.
      return alerte.triLe === null
        ? 0
        : ecartJours(aujourdhui, prochainTri(alerte.triLe, aujourdhui))
    case 'echeance_pro':
      return ecartJours(aujourdhui, alerte.echeance.fin_le)
    case 'formation_retard':
      return ecartJours(aujourdhui, `${alerte.compteur.annee}-12-31`)
    case 'projet_sans_activite':
      return JOURS_SANS_ACTIVITE - ecartJours(alerte.projet.calmeDepuis, aujourdhui)
    case 'contact_sans_action':
      return null
  }
}

/** L'urgence d'une alerte : plus elle est petite, plus l'alerte presse. */
export function urgence(alerte: Alerte, aujourdhui: string): number {
  const jours = joursAvantEcheance(alerte, aujourdhui)
  return jours === null ? URGENCE_SANS_ECHEANCE : jours + MARGES[alerte.genre]
}

/** Une alerte en retard : son échéance est dépassée. */
export function alerteEnRetard(alerte: Alerte, aujourdhui: string): boolean {
  const jours = joursAvantEcheance(alerte, aujourdhui)
  return jours !== null && jours < 0
}

/**
 * Les deux niveaux du bloc Alertes (étape G.4, proposition 7 de la revue n° 3) : « urgente »,
 * une alerte dont l'échéance est dépassée ; « à surveiller », toutes les autres. La sauvegarde
 * et le tri des fiches inactives ne sont jamais urgents : ce sont des rappels calmes.
 */
export type NiveauAlerte = 'urgente' | 'a_surveiller'

export function niveauAlerte(alerte: Alerte, aujourdhui: string): NiveauAlerte {
  const calmes: Alerte['genre'][] = ['export_a_faire', 'sauvegarde_en_retard', 'tri_inactives']
  if (calmes.includes(alerte.genre)) return 'a_surveiller'
  return alerteEnRetard(alerte, aujourdhui) ? 'urgente' : 'a_surveiller'
}

/** Une alerte urgente : le même calcul pour la pastille de l'entrée Aujourd'hui et le bloc. */
export function alerteUrgente(alerte: Alerte, aujourdhui: string): boolean {
  return niveauAlerte(alerte, aujourdhui) === 'urgente'
}

/**
 * Range les alertes lues en groupes hiérarchisés : retire celles qui sont traitées ou
 * reportées (`masquees` : leurs clés), range chaque groupe de la plus urgente à la moins
 * urgente, puis les groupes par leur alerte la plus urgente. `totaux` : le nombre total
 * d'alertes de chaque genre connu de la base (les lectures sont bornées) ; un groupe vide
 * n'apparaît pas. Les contacts sans prochaine action gardent leur ordre (rôle, température)
 * et n'en montrent que trois.
 */
export function hierarchiser(
  alertes: readonly Alerte[],
  totaux: Partial<Record<Alerte['genre'], number>>,
  masquees: ReadonlySet<string>,
  aujourdhui: string,
): GroupeAlertes[] {
  const groupes = new Map<CleGroupe, { alertes: Alerte[]; total: number }>()
  function groupe(cle: CleGroupe) {
    const existant = groupes.get(cle)
    if (existant !== undefined) return existant
    const nouveau = { alertes: [] as Alerte[], total: 0 }
    groupes.set(cle, nouveau)
    return nouveau
  }
  const genres = new Set([
    ...alertes.map((alerte) => alerte.genre),
    ...(Object.keys(totaux) as Alerte['genre'][]),
  ])
  for (const genre of genres) {
    const lues = alertes.filter((alerte) => alerte.genre === genre)
    const visibles = lues.filter((alerte) => !masquees.has(alerte.cle))
    // Le total connu de la base (sinon les alertes lues), moins les alertes masquées.
    const total = (totaux[genre] ?? lues.length) - (lues.length - visibles.length)
    for (const alerte of visibles) {
      const leSien = groupe(groupeDe(alerte))
      leSien.alertes.push(alerte)
      leSien.total += 1
    }
    // Les alertes non lues (au-delà de la limite de lecture) comptent dans le groupe du genre.
    const nonLues = total - visibles.length
    if (nonLues > 0) {
      const cle =
        genre === 'retractation_mandat'
          ? 'retractation'
          : genre === 'sauvegarde_en_retard'
            ? 'export_a_faire'
            : genre
      groupe(cle).total += nonLues
    }
  }

  const resultat: (GroupeAlertes & { plusUrgente: number })[] = []
  for (const cle of ORDRE_GROUPES) {
    const lu = groupes.get(cle)
    if (lu === undefined || lu.total <= 0) continue
    const rangees =
      cle === 'contact_sans_action'
        ? lu.alertes.slice(0, SANS_ACTION_A_L_ACCUEIL)
        : lu.alertes
            .map((alerte, rang) => ({ alerte, rang, urgence: urgence(alerte, aujourdhui) }))
            .sort((a, b) => a.urgence - b.urgence || a.rang - b.rang)
            .map(({ alerte }) => alerte)
    resultat.push({
      cle,
      titre: TITRES_GROUPES[cle],
      alertes: rangees,
      total: lu.total,
      enRetard: lu.alertes.filter((alerte) => alerteUrgente(alerte, aujourdhui)).length,
      plusUrgente: Math.min(
        URGENCE_SANS_ECHEANCE,
        ...lu.alertes.map((alerte) => urgence(alerte, aujourdhui)),
      ),
    })
  }
  // Tri stable : à urgence égale, l'ordre des groupes.
  return resultat
    .sort((a, b) => a.plusUrgente - b.plusUrgente)
    .map((groupe) => ({
      cle: groupe.cle,
      titre: groupe.titre,
      alertes: groupe.alertes,
      total: groupe.total,
      enRetard: groupe.enRetard,
    }))
}

/**
 * Le nombre d'alertes urgentes : la pastille de l'entrée Aujourd'hui et le nombre « urgentes »
 * de l'en-tête du bloc Alertes (un seul calcul, pour qu'ils soient toujours égaux).
 */
export function compterAlertesUrgentes(groupes: readonly GroupeAlertes[]): number {
  return groupes.reduce((somme, groupe) => somme + groupe.enRetard, 0)
}

/** Le bloc Alertes en deux niveaux : les groupes urgents, puis les groupes à surveiller. */
export type NiveauxAlertes = {
  urgentes: GroupeAlertes[]
  aSurveiller: GroupeAlertes[]
  /** Égal à `compterAlertesUrgentes` : la pastille de la navigation. */
  nombreUrgentes: number
  nombreASurveiller: number
}

/**
 * Partage les groupes hiérarchisés en deux niveaux (étape G.4) : chaque groupe donne sa part
 * urgente (ses alertes dont l'échéance est dépassée) et sa part à surveiller (les autres, et
 * celles qui n'ont pas été lues, au-delà de la limite de lecture). Un groupe peut donc paraître
 * dans les deux niveaux ; une part vide ne paraît pas. L'ordre des groupes est gardé.
 */
export function niveauxAlertes(
  groupes: readonly GroupeAlertes[],
  aujourdhui: string,
): NiveauxAlertes {
  const urgentes: GroupeAlertes[] = []
  const aSurveiller: GroupeAlertes[] = []
  for (const groupe of groupes) {
    const presse = groupe.alertes.filter((alerte) => alerteUrgente(alerte, aujourdhui))
    if (presse.length > 0) {
      urgentes.push({ ...groupe, alertes: presse, total: presse.length, enRetard: presse.length })
    }
    const reste = groupe.total - presse.length
    if (reste > 0) {
      aSurveiller.push({
        ...groupe,
        alertes: groupe.alertes.filter((alerte) => !alerteUrgente(alerte, aujourdhui)),
        total: reste,
        enRetard: 0,
      })
    }
  }
  const somme = (liste: readonly GroupeAlertes[]) =>
    liste.reduce((total, groupe) => total + groupe.total, 0)
  return {
    urgentes,
    aSurveiller,
    nombreUrgentes: somme(urgentes),
    nombreASurveiller: somme(aSurveiller),
  }
}

/** L'en-tête du bloc Alertes : « 2 urgentes » (en rouge) et « 7 à surveiller » (en gris). */
export function enTeteAlertes(
  niveaux: Pick<NiveauxAlertes, 'nombreUrgentes' | 'nombreASurveiller'>,
): {
  texte: string
  urgent: boolean
}[] {
  const morceaux: { texte: string; urgent: boolean }[] = []
  if (niveaux.nombreUrgentes > 0) {
    morceaux.push({
      texte: `${niveaux.nombreUrgentes} ${niveaux.nombreUrgentes > 1 ? 'urgentes' : 'urgente'}`,
      urgent: true,
    })
  }
  if (niveaux.nombreASurveiller > 0) {
    morceaux.push({ texte: `${niveaux.nombreASurveiller} à surveiller`, urgent: false })
  }
  return morceaux
}

/**
 * La sauvegarde dans les alertes (étape G.4) : elle n'y revient, « à surveiller », qu'après
 * 7 jours sans export ; sans aucun export, une fois la base utilisée depuis 7 jours (compté
 * depuis la première fiche créée). `joursDepuisExport` et `joursDUtilisation` : `null` s'il
 * n'y a jamais eu d'export, ou encore aucune fiche.
 */
export function exportDansAlertes(
  joursDepuisExport: number | null,
  joursDUtilisation: number | null,
): boolean {
  if (joursDepuisExport !== null) return joursDepuisExport >= JOURS_ENTRE_EXPORTS
  return joursDUtilisation !== null && joursDUtilisation >= JOURS_ENTRE_EXPORTS
}

/**
 * La ligne calme du pied de l'écran Aujourd'hui : « Dernier export de vos données : il y a
 * 3 jours », « … : aujourd'hui » ; sans export, « Aucun export de vos données pour l'instant ».
 */
export function ligneExport(joursDepuisExport: number | null): string {
  return joursDepuisExport === null
    ? 'Aucun export de vos données pour l’instant'
    : `Dernier export de vos données : ${ancienneteExport(joursDepuisExport)}`
}

/** Les alertes montrées d'emblée dans un groupe, et le nombre de celles qui se déplient. */
export function alertesMontrees(
  groupe: GroupeAlertes,
  deplie: boolean,
): { montrees: Alerte[]; reste: number } {
  if (deplie || groupe.alertes.length <= ALERTES_D_EMBLEE + 1) {
    return { montrees: groupe.alertes, reste: 0 }
  }
  return {
    montrees: groupe.alertes.slice(0, ALERTES_D_EMBLEE),
    reste: groupe.alertes.length - ALERTES_D_EMBLEE,
  }
}

/**
 * Le jour où une alerte revient : « traitée », le lendemain ; reportée, le jour choisi
 * (jamais avant demain : une alerte traitée ou reportée ne réapparaît pas le jour même).
 */
export function retourAlerte(jour: string | 'traitee', aujourdhui: string): string {
  const demain = ajouterJours(aujourdhui, 1)
  return jour === 'traitee' || jour < demain ? demain : jour
}

/** « Retard de 3 jours » ; « d'un jour » au singulier. */
function retardDe(jours: number): string {
  return jours <= 1 ? 'en retard d’un jour' : `en retard de ${jours} jours`
}

/**
 * La ligne d'une mise en vente en retard : les étapes (deux au plus, puis « et 2 autres ») et
 * le retard de la plus ancienne. « Photos, Annonce rédigée · en retard de 3 jours ».
 */
export function phraseMiseEnVenteEnRetard(
  libelles: readonly string[],
  premiereEcheance: string,
  aujourdhui: string,
): string {
  const premieres = libelles.slice(0, 2).join(', ')
  const autres = libelles.length - 2
  const etapes =
    autres <= 0 ? premieres : `${premieres} et ${autres === 1 ? 'une autre' : `${autres} autres`}`
  return `${etapes} · ${retardDe(ecartJours(premiereEcheance, aujourdhui))}`
}

/** La fin de la rétractation du vendeur : « Rétractation possible jusqu'à demain ». */
export function phraseRetractationMandat(fin: string, aujourdhui: string): string {
  const jours = ecartJours(aujourdhui, fin)
  if (jours <= 0) return 'Rétractation possible jusqu’à ce soir'
  if (jours === 1) return 'Rétractation possible jusqu’à demain soir'
  return `Rétractation possible encore ${jours} jours`
}

/**
 * Les groupes sans les alertes que l'on vient de traiter ou de reporter (avant la relecture) :
 * le total et le nombre en retard suivent ; un groupe vidé disparaît.
 */
export function sansAlertes(
  groupes: readonly GroupeAlertes[],
  masquees: ReadonlySet<string>,
  aujourdhui: string,
): GroupeAlertes[] {
  if (masquees.size === 0) return [...groupes]
  return groupes.flatMap((groupe) => {
    const retirees = groupe.alertes.filter((alerte) => masquees.has(alerte.cle))
    if (retirees.length === 0) return [groupe]
    const total = groupe.total - retirees.length
    if (total <= 0) return []
    return [
      {
        ...groupe,
        alertes: groupe.alertes.filter((alerte) => !masquees.has(alerte.cle)),
        total,
        enRetard:
          groupe.enRetard - retirees.filter((alerte) => alerteUrgente(alerte, aujourdhui)).length,
      },
    ]
  })
}

/**
 * La seconde pastille, sur l'entrée Aujourd'hui : les alertes urgentes (`alerteUrgente`), le
 * même nombre que le chiffre rouge de l'onglet Alertes. Elle mène à cet onglet (étape H.5).
 * Celle des Tâches ne compte que les tâches, pour ne pas contredire l'écran Tâches.
 */
export function pastilleAlertes(
  nombre: number | null,
): { texte: string; annonce: string; vers: string } | null {
  if (nombre === null || nombre <= 0) return null
  return {
    texte: nombre > MAX_PASTILLE ? `${MAX_PASTILLE}+` : String(nombre),
    annonce: nombre === 1 ? '1 alerte urgente' : `${nombre} alertes urgentes`,
    vers: ADRESSE_ALERTES,
  }
}

/** Le lien sous les contacts sans prochaine action : « Voir les 12 dans Contacts ». */
export function lienVersContacts(total: number): string {
  return total === 1 ? 'Voir le contact dans Contacts' : `Voir les ${total} dans Contacts`
}
