import { ajouterJours, ecartJours } from '../../lib/dates'
import { SANS_ACTION_A_L_ACCUEIL } from '../contacts/jamais-contactes'
import { JOURS_SANS_NOUVELLES } from '../mandats/suivi-vendeur'
import { JOURS_ENTRE_EXPORTS } from '../sauvegarde/rappel-export'
import { MAX_PASTILLE } from '../taches/retards'
import { JOURS_SANS_ACTIVITE } from './journee'
import type { Alerte, GroupeAlertes } from './lecture-journee'

/**
 * Le bloc Alertes de l'écran Aujourd'hui, hiérarchisé (étape 2.10). La V2 a ajouté beaucoup
 * d'alertes ; le matin, il faut voir d'abord ce qui presse.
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
  'checklist_retard',
  'vendeur_sans_nouvelles',
  'export_a_faire',
  'projet_sans_activite',
  'contact_sans_action',
] as const

export type CleGroupe = (typeof ORDRE_GROUPES)[number]

/** Titre de chaque groupe. */
export const TITRES_GROUPES: Record<CleGroupe, string> = {
  retractation: 'Délais de rétractation',
  echeance_vente: 'Conditions suspensives et échéances des ventes',
  mandat_echeance: 'Mandats qui arrivent à échéance',
  checklist_retard: 'Mises en vente en retard',
  vendeur_sans_nouvelles: `Vendeurs sans nouvelles depuis ${JOURS_SANS_NOUVELLES} jours`,
  export_a_faire: 'Sauvegarde de vos données',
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
  checklist_retard: 5,
  // La fin de la rétractation du vendeur ouvre la diffusion : on s'y prépare, sans risque.
  retractation_mandat: 7,
  vendeur_sans_nouvelles: 7,
  export_a_faire: 7,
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
    if (nonLues > 0)
      groupe(genre === 'retractation_mandat' ? 'retractation' : genre).total += nonLues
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
      enRetard: lu.alertes.filter((alerte) => alerteEnRetard(alerte, aujourdhui)).length,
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

/** Le nombre d'alertes en retard, pour la pastille de l'entrée Aujourd'hui. */
export function compterAlertesEnRetard(groupes: readonly GroupeAlertes[]): number {
  return groupes.reduce((somme, groupe) => somme + groupe.enRetard, 0)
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
          groupe.enRetard - retirees.filter((alerte) => alerteEnRetard(alerte, aujourdhui)).length,
      },
    ]
  })
}

/**
 * La seconde pastille, sur l'entrée Aujourd'hui : les alertes dont l'échéance est dépassée.
 * Celle des Tâches ne compte que les tâches, pour ne pas contredire l'écran Tâches.
 */
export function pastilleAlertes(nombre: number | null): { texte: string; annonce: string } | null {
  if (nombre === null || nombre <= 0) return null
  return {
    texte: nombre > MAX_PASTILLE ? `${MAX_PASTILLE}+` : String(nombre),
    annonce: nombre === 1 ? '1 alerte en retard' : `${nombre} alertes en retard`,
  }
}
