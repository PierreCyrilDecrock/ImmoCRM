import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours } from '../../lib/dates'
import { appeler, listerPage, type Resultat } from '../../lib/donnees'
import { SOURCES, type Contact, type Source } from '../contacts/contacts'
import type { Periode } from './pilotage'

/**
 * Le volet Sources du tableau de bord (étape 3.4) : « où investir le temps de prospection ? ».
 * Contacts, mandats et ventes par origine du contact (les sept sources du cadrage), puis le
 * détail propre à trois sources : le délai de première réponse aux demandes entrantes, les
 * meilleurs prescripteurs et les remerciements à faire, la sphère personnelle sans nouvelles.
 * Les nombres viennent de la base (fonctions de la migration 0038) ; les classements et les
 * moyennes sont calculés ici, en fonctions pures testées.
 */

/** Une origine : l'une des sept sources, ou une fiche dont l'origine n'est pas notée. */
export type CleSource = Source | 'non_renseignee'

export type LigneSource = {
  source: CleSource
  libelle: string
  contacts: number
  mandats: number
  ventes: number
  /** Honoraires des ventes (part du mandataire quand elle est saisie). */
  honoraires: number
}

/** Les origines dans l'ordre du cadrage ; « non renseignée » en dernier. */
export const ORIGINES: readonly { valeur: CleSource; libelle: string }[] = [
  ...SOURCES.map(({ valeur, libelle }) => ({ valeur, libelle })),
  { valeur: 'non_renseignee', libelle: 'Origine non renseignée' },
]

/** Nombre de jours sans nouvelles au-delà duquel un proche de la sphère personnelle est signalé. */
export const JOURS_SPHERE = 90

/** Recommandations plus anciennes : un remerciement oublié n'est plus signalé. */
export const JOURS_REMERCIEMENT = 365

/** Une demande traitée dans l'heure : le repère du cadrage (« Qualifier dans l'heure »). */
export const MINUTES_REPONSE_RAPIDE = 60

/** Nombre de prescripteurs montrés. */
export const PRESCRIPTEURS_MONTRES = 5

function estOrigine(valeur: string): valeur is CleSource {
  return ORIGINES.some((origine) => origine.valeur === valeur)
}

/**
 * Range les nombres de la base dans l'ordre des origines : chacune des sept sources a sa ligne,
 * même à zéro (une source délaissée se voit) ; la ligne « non renseignée » n'apparaît que si
 * elle compte quelque chose. Une origine inconnue de l'application est comptée comme non
 * renseignée.
 */
export function rangerSources(
  lignes: readonly {
    source: string
    contacts: number
    mandats: number
    ventes: number
    honoraires: number
  }[],
): LigneSource[] {
  const parOrigine = new Map<CleSource, LigneSource>()
  for (const { valeur, libelle } of ORIGINES) {
    parOrigine.set(valeur, {
      source: valeur,
      libelle,
      contacts: 0,
      mandats: 0,
      ventes: 0,
      honoraires: 0,
    })
  }
  for (const ligne of lignes) {
    const cle: CleSource = estOrigine(ligne.source) ? ligne.source : 'non_renseignee'
    const cumul = parOrigine.get(cle)
    if (cumul === undefined) continue
    cumul.contacts += ligne.contacts
    cumul.mandats += ligne.mandats
    cumul.ventes += ligne.ventes
    cumul.honoraires += ligne.honoraires
  }
  return ORIGINES.map(({ valeur }) => parOrigine.get(valeur)).filter(
    (ligne): ligne is LigneSource =>
      ligne !== undefined &&
      (ligne.source !== 'non_renseignee' || ligne.contacts + ligne.mandats + ligne.ventes > 0),
  )
}

export type BilanSources = {
  lignes: LigneSource[]
  totaux: { contacts: number; mandats: number; ventes: number; honoraires: number }
  /**
   * La source qui rapporte le plus : le plus de ventes, puis de mandats, puis de contacts.
   * `null` si aucune source notée n'a encore rien rapporté.
   */
  meilleure: LigneSource | null
  /** Le plus grand nombre de contacts d'une ligne, pour dessiner les barres à la même échelle. */
  maxContacts: number
}

export function bilanSources(lignes: readonly LigneSource[]): BilanSources {
  const totaux = { contacts: 0, mandats: 0, ventes: 0, honoraires: 0 }
  for (const ligne of lignes) {
    totaux.contacts += ligne.contacts
    totaux.mandats += ligne.mandats
    totaux.ventes += ligne.ventes
    totaux.honoraires += ligne.honoraires
  }
  const notees = lignes.filter((l) => l.source !== 'non_renseignee' && l.mandats + l.ventes > 0)
  const meilleure =
    [...notees].sort(
      (a, b) => b.ventes - a.ventes || b.mandats - a.mandats || b.contacts - a.contacts,
    )[0] ?? null
  return {
    lignes: [...lignes],
    totaux,
    meilleure,
    maxContacts: Math.max(0, ...lignes.map((l) => l.contacts)),
  }
}

/** « 1 mandat pour 9 contacts » : le rendement d'une source, sans pourcentage trompeur. */
export function rendementSource(ligne: Pick<LigneSource, 'contacts' | 'mandats'>): string | null {
  if (ligne.contacts === 0 || ligne.mandats === 0) return null
  const pour = Math.round(ligne.contacts / ligne.mandats)
  return `1 mandat pour ${pour <= 1 ? '1 contact' : `${pour} contacts`}`
}

// ---------------------------------------------------------------------------
// Demandes entrantes
// ---------------------------------------------------------------------------

export type DemandeEntrante = {
  contactId: string
  personne: string
  projetAcquereurId: string | null
  /** Moment de réception (ISO). */
  recueLe: string
  /** Moment de la première réponse (ISO), ou `null` : pas encore de réponse. */
  reponduLe: string | null
}

export type DelaisDemandes = {
  demandes: number
  repondues: number
  /** Délai moyen de première réponse, en minutes ; `null` sans aucune réponse. */
  moyenne: number | null
  /** Demandes traitées dans l'heure. */
  dansLHeure: number
  /** Demandes encore sans réponse, la plus ancienne d'abord. */
  sansReponse: DemandeEntrante[]
}

/** Minutes entre deux moments ISO (jamais négatif). */
export function minutesEntre(debut: string, fin: string): number {
  return Math.max(0, Math.round((Date.parse(fin) - Date.parse(debut)) / 60000))
}

export function delaisDemandes(demandes: readonly DemandeEntrante[]): DelaisDemandes {
  const delais = demandes
    .filter((d) => d.reponduLe !== null)
    .map((d) => minutesEntre(d.recueLe, d.reponduLe ?? d.recueLe))
  const somme = delais.reduce((total, minutes) => total + minutes, 0)
  return {
    demandes: demandes.length,
    repondues: delais.length,
    moyenne: delais.length === 0 ? null : Math.round(somme / delais.length),
    dansLHeure: delais.filter((minutes) => minutes <= MINUTES_REPONSE_RAPIDE).length,
    sansReponse: demandes
      .filter((d) => d.reponduLe === null)
      .sort((a, b) => a.recueLe.localeCompare(b.recueLe)),
  }
}

/** « 45 min », « 3 h 20 », « 2 j 4 h » : un délai de réponse, lisible d'un coup d'œil. */
export function formaterDelaiReponse(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const heures = Math.floor(minutes / 60)
  if (heures < 24) {
    const reste = minutes % 60
    return reste === 0 ? `${heures} h` : `${heures} h ${String(reste).padStart(2, '0')}`
  }
  const jours = Math.floor(heures / 24)
  const resteHeures = heures % 24
  return resteHeures === 0 ? `${jours} j` : `${jours} j ${resteHeures} h`
}

// ---------------------------------------------------------------------------
// Recommandations
// ---------------------------------------------------------------------------

export type Recommandation = {
  prescripteurId: string
  prescripteur: string
  contactId: string
  personne: string
  /** Jour de la recommandation (création de la fiche recommandée). */
  recommandeLe: string
  mandats: number
  ventes: number
  /** Le prescripteur a été recontacté depuis : le remerciement est présumé fait. */
  remercie: boolean
}

export type Prescripteur = {
  id: string
  nom: string
  /** Recommandations sur la période. */
  recommandations: number
  /** Mandats et ventes issus de ces recommandations. */
  mandats: number
  ventes: number
}

/**
 * Les meilleurs prescripteurs de la période : ceux dont les recommandations ont rapporté le
 * plus de ventes, puis de mandats, puis le plus de recommandations ; à égalité, par nom.
 */
export function meilleursPrescripteurs(
  recommandations: readonly Recommandation[],
  periode: Pick<Periode, 'debut' | 'fin'>,
): Prescripteur[] {
  const parPrescripteur = new Map<string, Prescripteur>()
  for (const r of recommandations) {
    if (r.recommandeLe < periode.debut || r.recommandeLe > periode.fin) continue
    const cumul = parPrescripteur.get(r.prescripteurId) ?? {
      id: r.prescripteurId,
      nom: r.prescripteur,
      recommandations: 0,
      mandats: 0,
      ventes: 0,
    }
    cumul.recommandations += 1
    cumul.mandats += r.mandats
    cumul.ventes += r.ventes
    parPrescripteur.set(r.prescripteurId, cumul)
  }
  return [...parPrescripteur.values()].sort(
    (a, b) =>
      b.ventes - a.ventes ||
      b.mandats - a.mandats ||
      b.recommandations - a.recommandations ||
      a.nom.localeCompare(b.nom, 'fr'),
  )
}

export type Remerciement = {
  prescripteurId: string
  prescripteur: string
  /** Les personnes recommandées depuis le dernier échange, la plus récente d'abord. */
  recommandes: { contactId: string; personne: string; le: string }[]
}

/**
 * Les remerciements à faire : les prescripteurs qui n'ont eu aucun échange depuis une
 * recommandation de moins d'un an. Le plus ancien oubli d'abord.
 */
export function remerciementsAFaire(
  recommandations: readonly Recommandation[],
  aujourdhui: string,
): Remerciement[] {
  const depuis = ajouterJours(aujourdhui, -JOURS_REMERCIEMENT)
  const parPrescripteur = new Map<string, Remerciement>()
  for (const r of recommandations) {
    if (r.remercie || r.recommandeLe < depuis) continue
    const cumul = parPrescripteur.get(r.prescripteurId) ?? {
      prescripteurId: r.prescripteurId,
      prescripteur: r.prescripteur,
      recommandes: [],
    }
    cumul.recommandes.push({ contactId: r.contactId, personne: r.personne, le: r.recommandeLe })
    parPrescripteur.set(r.prescripteurId, cumul)
  }
  const plusAncienne = (r: Remerciement) =>
    r.recommandes.reduce((min, x) => (x.le < min ? x.le : min), r.recommandes[0]?.le ?? '')
  return [...parPrescripteur.values()]
    .map((r) => ({
      ...r,
      recommandes: [...r.recommandes].sort((a, b) => b.le.localeCompare(a.le)),
    }))
    .sort((a, b) => plusAncienne(a).localeCompare(plusAncienne(b)))
}

// ---------------------------------------------------------------------------
// Les tuiles de l'onglet Sources (étape H.15)
// ---------------------------------------------------------------------------

/**
 * Les quatre chiffres de l'onglet Sources, comptés comme leurs listes : les demandes entrantes
 * reçues sur la période, les prescripteurs qui ont recommandé quelqu'un sur la période, les
 * remerciements à faire, les proches de la sphère personnelle sans nouvelles.
 */
export function chiffresSources(
  donnees: Pick<DonneesSources, 'demandes' | 'recommandations' | 'sphere'>,
  periode: Pick<Periode, 'debut' | 'fin'>,
  aujourdhui: string,
): { demandes: number; prescripteurs: number; remerciements: number; sphere: number } {
  return {
    demandes: donnees.demandes.length,
    prescripteurs: meilleursPrescripteurs(donnees.recommandations, periode).length,
    remerciements: remerciementsAFaire(donnees.recommandations, aujourdhui).length,
    sphere: donnees.sphere.total,
  }
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export type DonneesSources = {
  lignes: LigneSource[]
  demandes: DemandeEntrante[]
  recommandations: Recommandation[]
  /** Proches de la sphère personnelle sans nouvelles, les plus anciens d'abord (10 au plus). */
  sphere: { contacts: Contact[]; total: number }
}

/** Nombre de proches montrés. */
export const SPHERE_MONTREE = 10

/** Les proches de la sphère personnelle sans échange depuis `JOURS_SPHERE` jours. */
export function lireSphereSansNouvelles(
  client: SupabaseClient,
  aujourdhui: string,
  taille: number = SPHERE_MONTREE,
) {
  return listerPage(client, 'contacts', {
    filtres: [
      { colonne: 'source', genre: 'egal', valeur: 'sphere_personnelle' },
      {
        colonne: 'dernier_contact_le',
        genre: 'max',
        valeur: ajouterJours(aujourdhui, -JOURS_SPHERE),
      },
    ],
    tri: [{ colonne: 'dernier_contact_le' }, { colonne: 'id' }],
    debut: 0,
    taille,
    compter: true,
  })
}

/** Tout le volet Sources pour une période, en quatre lectures parallèles. */
export async function lireSources(
  client: SupabaseClient,
  periode: Pick<Periode, 'debut' | 'fin'>,
  aujourdhui: string,
): Promise<Resultat<DonneesSources>> {
  const bornes = { p_debut: periode.debut, p_fin: periode.fin }
  const [sources, demandes, recommandations, sphere] = await Promise.all([
    appeler(client, 'sources_prospection', bornes),
    appeler(client, 'demandes_entrantes_delais', bornes),
    appeler(client, 'recommandations'),
    lireSphereSansNouvelles(client, aujourdhui),
  ])
  if (!sources.ok) return sources
  if (!demandes.ok) return demandes
  if (!recommandations.ok) return recommandations
  if (!sphere.ok) return sphere
  // Les types générés disent chaque colonne remplie ; la base peut en laisser vides.
  const demandesBrutes: { [C in keyof (typeof demandes.donnees)[number]]: string | null }[] =
    demandes.donnees
  const recommandationsBrutes: {
    prescripteur_id: string
    prescripteur: string | null
    contact_id: string
    personne: string | null
    recommande_le: string
    mandats: number | null
    ventes: number | null
    remercie: boolean | null
  }[] = recommandations.donnees
  return {
    ok: true,
    donnees: {
      lignes: rangerSources(sources.donnees),
      demandes: demandesBrutes.flatMap((d) =>
        d.contact_id === null || d.recue_le === null
          ? []
          : [
              {
                contactId: d.contact_id,
                personne: d.personne ?? '',
                projetAcquereurId: d.projet_acquereur_id,
                recueLe: d.recue_le,
                reponduLe: d.repondu_le,
              },
            ],
      ),
      recommandations: recommandationsBrutes.map((r) => ({
        prescripteurId: r.prescripteur_id,
        prescripteur: r.prescripteur ?? '',
        contactId: r.contact_id,
        personne: r.personne ?? '',
        recommandeLe: r.recommande_le,
        mandats: r.mandats ?? 0,
        ventes: r.ventes ?? 0,
        remercie: r.remercie === true,
      })),
      sphere: { contacts: sphere.donnees.lignes, total: sphere.donnees.total ?? 0 },
    },
  }
}
