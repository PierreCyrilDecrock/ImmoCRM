import { formaterDateCourte, formaterJourMois } from '../../lib/dates'
import { diffusionBloquee, JOURS_FIN_PROCHE, joursRestants, type Mandat } from './regles-mandat'
import { gesteCompteRendu, type EtatCompteRendu } from './suivi-vendeur'

/**
 * La vue Mandats sur tablette et ordinateur (étape H.9, maquette b02) : quatre tuiles qui
 * filtrent le tableau, puis une ligne par mandat en cours. Fonctions pures.
 */

/** Les tuiles de la vue Mandats ; `tous` : aucune tuile choisie (les mandats actifs). */
export type TuileMandats = 'tous' | 'exclusifs' | 'echus' | 'fin_du_mois'

export const TUILES_MANDATS: readonly TuileMandats[] = ['tous', 'exclusifs', 'echus', 'fin_du_mois']

/** La tuile que dit l'adresse (`&tuile=echus`) ; aucune pour une valeur inconnue. */
export function tuileMandatsLue(valeur: string | null): TuileMandats {
  return TUILES_MANDATS.find((tuile) => tuile === valeur) ?? 'tous'
}

type PourTuile = Pick<Mandat, 'type' | 'date_fin'>

/**
 * Un mandat entre-t-il dans la tuile ? « Exclusifs » : les mandats exclusifs (pas les
 * semi-exclusifs) ; « Échu à traiter » : la date de fin est passée ; « Finissent dans le
 * mois » : il reste de 0 à 30 jours (le seuil de l'ambre).
 */
export function mandatDansTuile(mandat: PourTuile, tuile: TuileMandats, aujourdhui: string) {
  const jours = joursRestants(mandat.date_fin, aujourdhui)
  switch (tuile) {
    case 'exclusifs':
      return mandat.type === 'exclusif'
    case 'echus':
      return jours !== null && jours < 0
    case 'fin_du_mois':
      return jours !== null && jours >= 0 && jours <= JOURS_FIN_PROCHE
    default:
      return true
  }
}

/** Le chiffre de chaque tuile. */
export function compterTuiles(
  mandats: readonly PourTuile[],
  aujourdhui: string,
): Record<TuileMandats, number> {
  const compte = (tuile: TuileMandats) =>
    mandats.filter((mandat) => mandatDansTuile(mandat, tuile, aujourdhui)).length
  return {
    tous: mandats.length,
    exclusifs: compte('exclusifs'),
    echus: compte('echus'),
    fin_du_mois: compte('fin_du_mois'),
  }
}

/** Une cellule courte du tableau : ce qui s'affiche, ce qui est lu, et sa couleur. */
export type CelluleMandat = { texte: string; annonce: string; ton: 'neutre' | 'alerte' | 'danger' }

/** Les étapes d'une vente où le bien est sous compromis (signé, acte pas encore passé). */
const ETAPES_SOUS_COMPROMIS = ['compromis', 'financement', 'acte']

/**
 * La colonne « Fin du mandat » : une vente en cours prend la place de la date (« Sous
 * compromis », « Offre acceptée », « Sous offre » d'après le statut du bien) ; sinon « Échu
 * le 12 déc. » en rouge, « Dans 18 j » en ambre (30 jours ou moins), « Aujourd'hui »,
 * « Demain », ou la date de fin (« 14 mars 2027 ») ; « À noter » sans date.
 */
export function celluleFinMandat(
  mandat: Pick<Mandat, 'date_fin'>,
  contexte: { etapeVente: string | null; statutBien: string | null },
  aujourdhui: string,
): CelluleMandat {
  if (contexte.etapeVente !== null && ETAPES_SOUS_COMPROMIS.includes(contexte.etapeVente)) {
    return { texte: 'Sous compromis', annonce: 'Sous compromis', ton: 'neutre' }
  }
  if (contexte.etapeVente === 'offre_acceptee') {
    return { texte: 'Offre acceptée', annonce: 'Offre acceptée', ton: 'neutre' }
  }
  if (contexte.statutBien === 'sous_offre') {
    return { texte: 'Sous offre', annonce: 'Bien sous offre', ton: 'neutre' }
  }
  const jours = joursRestants(mandat.date_fin, aujourdhui)
  if (mandat.date_fin === null || jours === null) {
    return { texte: 'À noter', annonce: 'Date de fin non renseignée', ton: 'neutre' }
  }
  const date = formaterDateCourte(mandat.date_fin, aujourdhui)
  if (jours < 0) {
    return {
      texte: `Échu le ${date}`,
      annonce: `Échu le ${date}, depuis ${-jours} jour${-jours > 1 ? 's' : ''}`,
      ton: 'danger',
    }
  }
  if (jours === 0) return { texte: 'Aujourd’hui', annonce: 'Finit aujourd’hui', ton: 'alerte' }
  if (jours === 1) return { texte: 'Demain', annonce: 'Finit demain', ton: 'alerte' }
  if (jours <= JOURS_FIN_PROCHE) {
    return { texte: `Dans ${jours} j`, annonce: `Finit dans ${jours} jours`, ton: 'alerte' }
  }
  const longue = formaterJourMois(mandat.date_fin, aujourdhui)
  return { texte: longue, annonce: `Finit le ${longue}`, ton: 'neutre' }
}

/** Ce qu'il faut savoir pour dire où en est la mise en vente. */
export type PourMiseEnVente = {
  mandat: Pick<
    Mandat,
    'hors_etablissement' | 'demande_expresse' | 'date_signature' | 'etat' | 'archived_at'
  >
  /** Le bien, s'il est lu : un terrain n'a pas de DPE. */
  bien: { type: string; dpe_classe: string | null } | null
  /** Le bien a-t-il une photo ? `null` tant que ce n'est pas lu. */
  aPhoto: boolean | null
  /** L'avancement de la checklist de mise en vente ; `null` s'il n'est pas lu. */
  checklist: { faites: number; total: number } | null
}

/**
 * La colonne « Mise en vente » : ce qui manque d'abord, le plus bloquant en premier.
 * « Diffusion bloquée » (rétractation, ambre), « DPE manquant » (ambre ; pas pour un
 * terrain), « Photos à faire » (ambre), « 3 sur 6 » tant que la checklist n'est pas finie,
 * sinon « Complète ». `null` tant que rien n'est lu.
 */
export function celluleMiseEnVente(
  suivi: PourMiseEnVente,
  aujourdhui: string,
): CelluleMandat | null {
  if (diffusionBloquee(suivi.mandat, aujourdhui)) {
    return {
      texte: 'Diffusion bloquée',
      annonce: 'Diffusion bloquée pendant la rétractation du vendeur',
      ton: 'alerte',
    }
  }
  if (suivi.bien !== null && suivi.bien.type !== 'terrain' && suivi.bien.dpe_classe === null) {
    return { texte: 'DPE manquant', annonce: 'DPE manquant', ton: 'alerte' }
  }
  if (suivi.aPhoto === false) {
    return { texte: 'Photos à faire', annonce: 'Photos à faire', ton: 'alerte' }
  }
  if (suivi.checklist === null || suivi.aPhoto === null) return null
  const { faites, total } = suivi.checklist
  if (total > 0 && faites < total) {
    return {
      texte: `${faites} sur ${total}`,
      annonce: `Mise en vente : ${faites} sur ${total}`,
      ton: 'neutre',
    }
  }
  return { texte: 'Complète', annonce: 'Mise en vente complète', ton: 'neutre' }
}

/**
 * La colonne « Compte rendu » : « Dû aujourd’hui » en ambre, « 3 j de retard » en rouge ;
 * `null` quand rien n'est à faire (la cellule reste vide).
 */
export function celluleCompteRendu(etat: EtatCompteRendu): CelluleMandat | null {
  const geste = gesteCompteRendu(etat)
  if (geste === null) return null
  const texte = etat.genre === 'en_retard' ? `${etat.jours} j de retard` : 'Dû aujourd’hui'
  return { texte, annonce: geste.annonce, ton: geste.ton }
}
