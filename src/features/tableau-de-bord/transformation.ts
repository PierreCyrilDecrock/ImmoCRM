import { ecartJours } from '../../lib/dates'
import { formaterDecimal } from '../../lib/nombres'
import { libelleMotifPerte } from '../projets/pipeline-vendeur'
import { libelleMotifAnnulation } from '../transactions/regles-transaction'
import { calculerTaux, dansPeriode, type Dossier, type Periode, type Taux } from './pilotage'

/**
 * Le volet Transformation du tableau de bord (étape 3.3) : « est-ce que je transforme bien ? ».
 * Chaque étape du parcours d'un dossier suit une cohorte : les dossiers entrés dans l'étape
 * pendant la période (estimés, mandats signés, offres acceptées…), puis ce qu'ils sont
 * devenus. Le taux se calcule sur les dossiers tranchés (gagnés ou perdus) : ceux qui sont
 * encore en cours n'ont pas encore dit leur dernier mot. Fonctions pures.
 */

export type Issue = 'gagne' | 'perdu' | 'en_cours'

export type CleEtape =
  'projets_estimations' | 'estimations_mandats' | 'mandats_ventes' | 'ventes_actes'

/** Un dossier d'une étape, avec ce qu'il est devenu. */
export type DossierEtape = { dossier: Dossier; issue: Issue; motif: string | null }

export type Etape = {
  cle: CleEtape
  libelle: string
  /** Ce qui entre dans l'étape, au pluriel : « estimations réalisées ». */
  entree: string
  /** Ce que devient un dossier gagné : « mandat signé ». */
  sortie: string
  dossiers: DossierEtape[]
  gagnes: number
  perdus: number
  enCours: number
  taux: Taux
  /** Les motifs de perte, du plus fréquent au moins fréquent. */
  motifs: MotifCompte[]
}

export type MotifCompte = { motif: string; nombre: number }

/** Les étapes du parcours, dans l'ordre. */
export const ETAPES: readonly { cle: CleEtape; libelle: string; entree: string; sortie: string }[] =
  [
    {
      cle: 'projets_estimations',
      libelle: 'Projets de vente → estimations',
      entree: 'projets de vente ouverts',
      sortie: 'estimé',
    },
    {
      cle: 'estimations_mandats',
      libelle: 'Estimations → mandats',
      entree: 'estimations réalisées',
      sortie: 'mandat signé',
    },
    {
      cle: 'mandats_ventes',
      libelle: 'Mandats → ventes',
      entree: 'mandats signés',
      sortie: 'offre acceptée',
    },
    {
      cle: 'ventes_actes',
      libelle: 'Ventes → actes',
      entree: 'offres acceptées',
      sortie: 'acte signé',
    },
  ]

/** Le motif écrit en clair d'un dossier perdu. */
function motifEnClair(dossier: Dossier): string {
  if (dossier.genre === 'projet_vendeur') return libelleMotifPerte(dossier.motif) ?? 'Sans motif'
  if (dossier.genre === 'mandat') {
    return dossier.etat === 'resilie' ? 'Mandat résilié' : 'Mandat expiré sans vente'
  }
  return libelleMotifAnnulation(dossier.motif) ?? 'Sans motif'
}

/** Ce que devient un dossier dans une étape donnée ; `null` s'il n'y entre pas. */
export function issueDansEtape(cle: CleEtape, dossier: Dossier): Issue | null {
  switch (cle) {
    case 'projets_estimations':
      if (dossier.genre !== 'projet_vendeur') return null
      if (dossier.estimeLe !== null || dossier.etat === 'gagne') return 'gagne'
      return dossier.etat === 'perdu' ? 'perdu' : 'en_cours'
    case 'estimations_mandats':
      if (dossier.genre !== 'projet_vendeur' || dossier.estimeLe === null) return null
      if (dossier.etat === 'gagne') return 'gagne'
      return dossier.etat === 'perdu' ? 'perdu' : 'en_cours'
    case 'mandats_ventes':
      if (dossier.genre !== 'mandat') return null
      if (dossier.vendu || dossier.etat === 'vendu') return 'gagne'
      return dossier.etat === 'expire' || dossier.etat === 'resilie' ? 'perdu' : 'en_cours'
    case 'ventes_actes':
      if (dossier.genre !== 'vente') return null
      if (dossier.etat === 'annulee') return 'perdu'
      // Acte daté : la vente est signée, même si les honoraires ne sont pas encore encaissés.
      return dossier.finLe !== null || dossier.etat === 'vendue' ? 'gagne' : 'en_cours'
  }
}

/** Le jour où un dossier entre dans l'étape (la date qui le range dans une période). */
export function entreeDansEtape(cle: CleEtape, dossier: Dossier): string | null {
  return cle === 'estimations_mandats' ? dossier.estimeLe : dossier.le
}

/** Compte les motifs, du plus fréquent au moins fréquent (à égalité, par ordre alphabétique). */
export function compterMotifs(motifs: readonly string[]): MotifCompte[] {
  const comptes = new Map<string, number>()
  for (const motif of motifs) comptes.set(motif, (comptes.get(motif) ?? 0) + 1)
  return [...comptes.entries()]
    .map(([motif, nombre]) => ({ motif, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.motif.localeCompare(b.motif, 'fr'))
}

/** Une étape du parcours sur la période. */
export function calculerEtape(
  cle: CleEtape,
  dossiers: readonly Dossier[],
  periode: Pick<Periode, 'debut' | 'fin'>,
): Etape {
  const definition = ETAPES.find((etape) => etape.cle === cle) ?? ETAPES[0]
  const lignes: DossierEtape[] = []
  for (const dossier of dossiers) {
    const issue = issueDansEtape(cle, dossier)
    if (issue === null || !dansPeriode(entreeDansEtape(cle, dossier), periode)) continue
    lignes.push({ dossier, issue, motif: issue === 'perdu' ? motifEnClair(dossier) : null })
  }
  const gagnes = lignes.filter((ligne) => ligne.issue === 'gagne').length
  const perdus = lignes.filter((ligne) => ligne.issue === 'perdu').length
  return {
    cle,
    libelle: definition?.libelle ?? '',
    entree: definition?.entree ?? '',
    sortie: definition?.sortie ?? '',
    dossiers: lignes,
    gagnes,
    perdus,
    enCours: lignes.length - gagnes - perdus,
    taux: calculerTaux(gagnes, gagnes + perdus),
    motifs: compterMotifs(lignes.flatMap((ligne) => (ligne.motif === null ? [] : [ligne.motif]))),
  }
}

/**
 * L'étape où les dossiers se perdent : celle dont le taux est le plus bas, parmi celles qui ont
 * assez de dossiers tranchés (à égalité, la plus en amont). `null` si aucune n'en a assez, ou
 * si aucune ne perd de dossier.
 */
export function etapeFaible(etapes: readonly Etape[]): Etape | null {
  let faible: Etape | null = null
  for (const etape of etapes) {
    if (etape.taux.genre !== 'taux' || etape.perdus === 0) continue
    if (
      faible === null ||
      (faible.taux.genre === 'taux' && etape.taux.valeur < faible.taux.valeur)
    ) {
      faible = etape
    }
  }
  return faible
}

// ---------------------------------------------------------------------------
// Les autres indicateurs
// ---------------------------------------------------------------------------

/** La part de mandats exclusifs parmi les mandats signés sur la période. */
export type PartExclusifs = {
  mandats: Dossier[]
  exclusifs: number
  semiExclusifs: number
  simples: number
  taux: Taux
}

export function partExclusifs(
  dossiers: readonly Dossier[],
  periode: Pick<Periode, 'debut' | 'fin'>,
): PartExclusifs {
  const mandats = dossiers.filter((d) => d.genre === 'mandat' && dansPeriode(d.le, periode))
  const exclusifs = mandats.filter((m) => m.type === 'exclusif').length
  const semiExclusifs = mandats.filter((m) => m.type === 'semi_exclusif').length
  return {
    mandats,
    exclusifs,
    semiExclusifs,
    simples: mandats.length - exclusifs - semiExclusifs,
    taux: calculerTaux(exclusifs, mandats.length),
  }
}

/** En dessous de ce nombre d'offres, le nombre de visites par offre ne dit rien. */
export const OFFRES_MINIMUM = 3

/** Les visites et les offres d'un bien sur la période. */
export type VisitesBien = {
  bienId: string
  titre: string | null
  visites: number
  offres: number
}

export type VisitesParOffre = {
  visites: number
  offres: number
  /** Visites par offre, à une décimale ; `null` s'il y a trop peu d'offres. */
  ratio: number | null
  /** Les biens visités ou ayant reçu une offre, du plus visité au moins visité. */
  biens: VisitesBien[]
}

export function visitesParOffre(
  dossiers: readonly Dossier[],
  periode: Pick<Periode, 'debut' | 'fin'>,
): VisitesParOffre {
  const biens = new Map<string, VisitesBien>()
  let visites = 0
  let offres = 0
  for (const dossier of dossiers) {
    if (dossier.genre !== 'visites' && dossier.genre !== 'offre') continue
    if (!dansPeriode(dossier.le, periode) || dossier.bienId === null) continue
    const bien = biens.get(dossier.bienId) ?? {
      bienId: dossier.bienId,
      titre: dossier.titre,
      visites: 0,
      offres: 0,
    }
    if (dossier.genre === 'visites') {
      bien.visites += dossier.nombre
      visites += dossier.nombre
    } else {
      bien.offres += 1
      offres += 1
    }
    biens.set(dossier.bienId, bien)
  }
  return {
    visites,
    offres,
    ratio: offres < OFFRES_MINIMUM ? null : Math.round((visites / offres) * 10) / 10,
    biens: [...biens.values()].sort(
      (a, b) =>
        b.visites - a.visites ||
        b.offres - a.offres ||
        (a.titre ?? '').localeCompare(b.titre ?? '', 'fr'),
    ),
  }
}

/** En dessous de ce nombre de ventes, un délai moyen ne dit rien. */
export const VENTES_MINIMUM = 3

/** Une vente et son délai : de la signature du mandat à l'offre acceptée. */
export type VenteDelai = { vente: Dossier; jours: number }

export type DelaiVente = {
  ventes: VenteDelai[]
  /** Délai moyen en jours, arrondi ; `null` s'il y a trop peu de ventes. */
  moyenne: number | null
}

/** Les ventes (non annulées) dont le mandat et l'offre acceptée sont datés, avec leur délai. */
export function ventesAvecDelai(dossiers: readonly Dossier[]): VenteDelai[] {
  const ventes: VenteDelai[] = []
  for (const dossier of dossiers) {
    if (dossier.genre !== 'vente' || dossier.etat === 'annulee' || dossier.mandatLe === null) {
      continue
    }
    ventes.push({ vente: dossier, jours: Math.max(0, ecartJours(dossier.mandatLe, dossier.le)) })
  }
  return ventes
}

export function moyenneJours(jours: readonly number[], minimum: number): number | null {
  if (jours.length < minimum || jours.length === 0) return null
  return Math.round(jours.reduce((somme, n) => somme + n, 0) / jours.length)
}

/** Le délai moyen de vente : de la signature du mandat à l'offre acceptée, sur la période. */
export function delaiVente(
  dossiers: readonly Dossier[],
  periode: Pick<Periode, 'debut' | 'fin'>,
): DelaiVente {
  const ventes = ventesAvecDelai(dossiers)
    .filter(({ vente }) => dansPeriode(vente.le, periode))
    .sort((a, b) => a.jours - b.jours)
  return {
    ventes,
    moyenne: moyenneJours(
      ventes.map((v) => v.jours),
      VENTES_MINIMUM,
    ),
  }
}

/** Un délai en mots : « 45 jours », « 3 mois et demi » au-delà de deux mois. */
export function formaterDelai(jours: number): string {
  if (jours < 60) return `${jours} ${jours > 1 ? 'jours' : 'jour'}`
  const demiMois = Math.round(jours / 15.2)
  const mois = Math.floor(demiMois / 2)
  return demiMois % 2 === 0 ? `${mois} mois` : `${mois} mois et demi`
}

// ---------------------------------------------------------------------------
// Le volet entier
// ---------------------------------------------------------------------------

export type Transformation = {
  etapes: Etape[]
  faible: Etape | null
  /** Les motifs de perte de toutes les étapes, du plus fréquent au moins fréquent. */
  motifs: MotifCompte[]
  exclusifs: PartExclusifs
  visites: VisitesParOffre
  delai: DelaiVente
}

export function calculerTransformation(
  dossiers: readonly Dossier[],
  periode: Pick<Periode, 'debut' | 'fin'>,
): Transformation {
  const etapes = ETAPES.map(({ cle }) => calculerEtape(cle, dossiers, periode))
  return {
    etapes,
    faible: etapeFaible(etapes),
    motifs: compterMotifs(
      etapes.flatMap((etape) =>
        etape.dossiers.flatMap((ligne) => (ligne.motif === null ? [] : [ligne.motif])),
      ),
    ),
    exclusifs: partExclusifs(dossiers, periode),
    visites: visitesParOffre(dossiers, periode),
    delai: delaiVente(dossiers, periode),
  }
}

/** Un taux en mots pour une tuile : « 42,9 % », ou les nombres bruts s'il y a trop peu. */
export function texteTaux(taux: Taux): string {
  if (taux.genre === 'taux') {
    return `${String(Math.round(taux.valeur * 10) / 10).replace('.', ',')} %`
  }
  return taux.decides === 0 ? '—' : `${taux.gagnes} sur ${taux.decides}`
}

/**
 * Les quatre chiffres des tuiles de l'onglet Transformation (étape H.15), écrits comme sur la
 * tuile et en tête de leur liste : « 5 sur 11 » mandats exclusifs, « 6,5 » visites par offre,
 * « 2 mois et demi » de délai moyen, et le nombre de dossiers perdus sur la période.
 */
export function chiffresTransformation(t: Transformation): {
  exclusifs: string
  visites: string
  delai: string
  perdus: number
} {
  const { exclusifs, visites, delai, etapes } = t
  return {
    exclusifs:
      exclusifs.mandats.length === 0
        ? '0'
        : `${exclusifs.exclusifs} sur ${exclusifs.mandats.length}`,
    visites:
      visites.ratio === null
        ? visites.offres === 0
          ? '—'
          : `${visites.visites} pour ${visites.offres}`
        : formaterDecimal(visites.ratio),
    delai: delai.moyenne === null ? '—' : formaterDelai(delai.moyenne),
    perdus: etapes.reduce((total, etape) => total + etape.perdus, 0),
  }
}
