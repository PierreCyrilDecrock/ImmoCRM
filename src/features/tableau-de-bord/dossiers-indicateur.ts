import { formaterDateCourte } from '../../lib/dates'
import { accorder, formaterPrix } from '../../lib/nombres'
import { libelleTypeMandat } from '../mandats/regles-mandat'
import type { Objectif } from '../objectifs/objectifs'
import type { CleIndicateur as CleEffort } from './effort'
import { CLES_PARCOURS, type CleListeParcours } from './listes-parcours'
import { moisDe, moisLong } from './mois'
import {
  bornesPeriode,
  lienDossier,
  montantEncaisse,
  montantVente,
  titreDossier,
  type ClePeriode,
  type Dossier,
} from './pilotage'
import { acteSigne, calculerRevenu, HORIZONS, type Encaissement, type Revenu } from './revenu'
import {
  calculerTransformation,
  chiffresTransformation,
  ETAPES,
  formaterDelai,
  type CleEtape,
  type DossierEtape,
  type Transformation,
} from './transformation'

/**
 * Chaque chiffre des volets Transformation et Revenu mène à la liste des dossiers qui le
 * composent (étape 3.3). Ici, la liste d'un indicateur, prête à afficher : un titre, une phrase
 * qui redit le chiffre, et des groupes de lignes qui ouvrent chacune sa fiche. Fonctions pures.
 */

export type CleIndicateur =
  | `etape-${CleEtape}`
  | 'motifs'
  | 'exclusifs'
  | 'visites'
  | 'delai'
  | 'attente-acte'
  | 'a-encaisser'
  | 'encaisse'
  | 'encaisse-mois'
  | 'portefeuille'
  | `projection-${(typeof HORIZONS)[number]}`
  | CleListeParcours
  | CleListeEffort
  | CleListeSources

/** Les listes de l'onglet Effort (étape H.15) : une par tuile. */
export type CleListeEffort = `effort-${CleEffort}`

/** Les listes de l'onglet Sources (étape H.15) : une par tuile. */
export type CleListeSources =
  'sources-demandes' | 'sources-prescripteurs' | 'sources-remerciements' | 'sources-sphere'

export const CLES_SOURCES: readonly CleListeSources[] = [
  'sources-demandes',
  'sources-prescripteurs',
  'sources-remerciements',
  'sources-sphere',
]

/** L'onglet du tableau de bord d'où vient une liste, pour le fil d'Ariane et le retour. */
export type OngletTableau = 'effort' | 'transformation' | 'revenu' | 'sources' | 'hygiene'

export function ongletDeLIndicateur(cle: CleIndicateur): OngletTableau {
  if (cle.startsWith('effort-')) return 'effort'
  if (cle.startsWith('sources-')) return 'sources'
  if (
    cle === 'attente-acte' ||
    cle === 'a-encaisser' ||
    cle === 'encaisse' ||
    cle === 'encaisse-mois' ||
    cle === 'portefeuille' ||
    cle.startsWith('projection-')
  )
    return 'revenu'
  return 'transformation'
}

export type LigneIndicateur = {
  cle: string
  titre: string
  detail: string
  /** Montant ou durée, à droite de la ligne. */
  fin: string | null
  vers: string | null
  /** La personne du dossier, pour ses initiales ; `null` si elle n'est pas connue. */
  personne?: string | null
}

export type GroupeIndicateur = { titre: string; lignes: LigneIndicateur[] }

export type ListeIndicateur = {
  titre: string
  /** Le chiffre de la tuile, redit en tête de la liste (« 3 », « 5 sur 11 », « 42 000 € »). */
  nombre: string | number
  /** Le chiffre redit en une phrase. */
  resume: string
  /** Ce que comprend l'indicateur. */
  explication: string
  /** Vrai si la liste dépend de la période choisie (le choix est alors montré). */
  selonPeriode: boolean
  groupes: GroupeIndicateur[]
}

const CLES_FIXES: readonly CleIndicateur[] = [
  'motifs',
  'exclusifs',
  'visites',
  'delai',
  'attente-acte',
  'a-encaisser',
  'encaisse',
  'encaisse-mois',
  'portefeuille',
  ...HORIZONS.map((mois): CleIndicateur => `projection-${mois}`),
  ...ETAPES.map(({ cle }): CleIndicateur => `etape-${cle}`),
  ...(['appels', 'portes', 'contacts', 'estimations'] as const).map(
    (cle): CleIndicateur => `effort-${cle}`,
  ),
  ...CLES_SOURCES,
  ...CLES_PARCOURS,
]

/** Lit la clé d'un indicateur écrite dans l'adresse ; `null` si elle est inconnue. */
export function lireCleIndicateur(texte: string | undefined): CleIndicateur | null {
  return CLES_FIXES.find((cle) => cle === texte) ?? null
}

/** L'adresse de la liste d'un indicateur, avec la période si elle compte. */
export function lienIndicateur(cle: CleIndicateur, periode: ClePeriode): string {
  return `/tableau-de-bord/${cle}?periode=${periode}`
}

/** Une ligne de liste pour un dossier. */
function ligne(
  dossier: Dossier,
  detail: string,
  fin: string | null,
  suffixe = '',
): LigneIndicateur {
  return {
    cle: `${dossier.genre}-${dossier.id ?? dossier.bienId ?? ''}-${dossier.le}${suffixe}`,
    titre: titreDossier(dossier),
    detail,
    fin,
    vers: lienDossier(dossier),
    personne: dossier.personne,
  }
}

/** « Camille Fictif · » devant un détail, si la personne est connue. */
function avecPersonne(dossier: Dossier, texte: string): string {
  return dossier.personne === null ? texte : `${dossier.personne} · ${texte}`
}

function montant(valeur: number | null): string | null {
  return valeur === null ? 'à préciser' : formaterPrix(valeur)
}

function detailEtape(cle: CleEtape, { dossier, issue, motif }: DossierEtape, aujourdhui: string) {
  const jour = (date: string | null) => (date === null ? '' : formaterDateCourte(date, aujourdhui))
  const entree =
    cle === 'projets_estimations'
      ? `ouvert le ${jour(dossier.le)}`
      : cle === 'estimations_mandats'
        ? `estimé le ${jour(dossier.estimeLe)}`
        : cle === 'mandats_ventes'
          ? `${(libelleTypeMandat(dossier.type) ?? 'mandat').toLocaleLowerCase('fr')}, signé le ${jour(dossier.le)}`
          : `offre acceptée le ${jour(dossier.le)}`
  const suite = issue === 'perdu' ? (motif ?? 'perdu') : null
  return avecPersonne(dossier, suite === null ? entree : `${entree} · ${suite}`)
}

function listeEtape(
  cle: CleEtape,
  transformation: Transformation,
  aujourdhui: string,
): ListeIndicateur {
  const etape = transformation.etapes.find((e) => e.cle === cle)
  if (etape === undefined)
    return { titre: '', nombre: 0, resume: '', explication: '', selonPeriode: true, groupes: [] }
  const groupe = (titre: string, issue: DossierEtape['issue']) => ({
    titre,
    lignes: etape.dossiers
      .filter((d) => d.issue === issue)
      .map((d) => ligne(d.dossier, detailEtape(cle, d, aujourdhui), null)),
  })
  return {
    titre: etape.libelle,
    nombre: etape.dossiers.length,
    resume: `${etape.entree.charAt(0).toLocaleUpperCase('fr')}${etape.entree.slice(1)} sur la période : ${etape.dossiers.length}. Gagnés : ${etape.gagnes} (${etape.sortie}) · perdus : ${etape.perdus} · en cours : ${etape.enCours}.`,
    explication:
      'Le taux se calcule sur les dossiers tranchés (gagnés ou perdus) ; ceux qui sont encore en cours ne comptent pas encore.',
    selonPeriode: true,
    groupes: [groupe('Perdus', 'perdu'), groupe('En cours', 'en_cours'), groupe('Gagnés', 'gagne')],
  }
}

function listeEncaissements(encaissements: Encaissement[], aujourdhui: string): GroupeIndicateur[] {
  const lignes = (certitude: Encaissement['certitude']) =>
    encaissements
      .filter((e) => e.certitude === certitude)
      .map((e) =>
        ligne(
          e.dossier,
          avecPersonne(
            e.dossier,
            `${e.dateEstimee ? 'vers le' : 'le'} ${formaterDateCourte(e.le, aujourdhui)}${
              e.le === aujourdhui && acteSigne(e.dossier) ? ' (acte signé, à encaisser)' : ''
            }`,
          ),
          formaterPrix(e.montant),
        ),
      )
  return [
    { titre: 'Signé : ventes en cours et actes à encaisser', lignes: lignes('signe') },
    { titre: 'Potentiel : mandats, pondérés', lignes: lignes('potentiel') },
  ]
}

/** La liste des dossiers qui composent un indicateur. */
export function listeIndicateur(
  cle: CleIndicateur,
  dossiers: readonly Dossier[],
  clePeriode: ClePeriode,
  aujourdhui: string,
  objectif: Objectif | null,
  /** `AAAA-MM`, pour les encaissements d'un mois. */
  mois: string | null = null,
): ListeIndicateur {
  const periode = bornesPeriode(clePeriode, aujourdhui)
  const transformation = calculerTransformation(dossiers, periode)
  const revenu: Revenu = calculerRevenu(dossiers, aujourdhui, objectif)
  const jour = (date: string) => formaterDateCourte(date, aujourdhui)
  const chiffres = chiffresTransformation(transformation)

  if (cle.startsWith('etape-')) {
    const etape = ETAPES.find((e) => `etape-${e.cle}` === cle)
    if (etape !== undefined) return listeEtape(etape.cle, transformation, aujourdhui)
  }

  switch (cle) {
    case 'motifs': {
      const perdus = transformation.etapes.flatMap((e) =>
        e.dossiers.filter((d) => d.issue === 'perdu').map((d) => ({ etape: e, d })),
      )
      return {
        titre: 'Dossiers perdus',
        nombre: chiffres.perdus,
        resume: `${accorder(perdus.length, 'dossier perdu', 'dossiers perdus')} sur ${periode.libelle}.`,
        explication: 'Les dossiers perdus à chaque étape, rangés par motif.',
        selonPeriode: true,
        groupes: transformation.motifs.map(({ motif }) => ({
          titre: motif,
          lignes: perdus
            .filter(({ d }) => d.motif === motif)
            .map(({ etape, d }) =>
              ligne(d.dossier, avecPersonne(d.dossier, etape.libelle), null, etape.cle),
            ),
        })),
      }
    }
    case 'exclusifs': {
      const { mandats, exclusifs, semiExclusifs, simples } = transformation.exclusifs
      const groupe = (titre: string, filtre: (m: Dossier) => boolean) => ({
        titre,
        lignes: mandats
          .filter(filtre)
          .map((m) => ligne(m, avecPersonne(m, `signé le ${jour(m.le)}`), null)),
      })
      return {
        titre: 'Mandats exclusifs',
        nombre: chiffres.exclusifs,
        resume: `${exclusifs} exclusifs sur ${accorder(mandats.length, 'mandat signé', 'mandats signés')}${
          semiExclusifs > 0 ? `, ${semiExclusifs} semi-exclusifs` : ''
        }, ${simples} simples.`,
        explication: 'Les mandats signés sur la période, par type.',
        selonPeriode: true,
        groupes: [
          groupe('Exclusifs', (m) => m.type === 'exclusif'),
          groupe('Semi-exclusifs', (m) => m.type === 'semi_exclusif'),
          groupe('Simples', (m) => m.type !== 'exclusif' && m.type !== 'semi_exclusif'),
        ],
      }
    }
    case 'visites': {
      const { visites, offres, biens } = transformation.visites
      return {
        titre: 'Visites par offre',
        nombre: chiffres.visites,
        resume: `${accorder(visites, 'visite')} et ${accorder(offres, 'offre')} sur ${periode.libelle}.`,
        explication:
          'Les visites viennent du journal (activités « Visite » liées à un bien) ; les offres, des offres enregistrées sur les biens.',
        selonPeriode: true,
        groupes: [
          {
            titre: 'Biens',
            lignes: biens.map((bien) => ({
              cle: bien.bienId,
              titre: titreDossier(bien),
              detail: `${accorder(bien.visites, 'visite')} · ${accorder(bien.offres, 'offre')}`,
              fin: null,
              vers: `/biens/${bien.bienId}`,
            })),
          },
        ],
      }
    }
    case 'delai': {
      const { ventes, moyenne } = transformation.delai
      return {
        titre: 'Délai moyen de vente',
        nombre: chiffres.delai,
        resume:
          moyenne === null
            ? `${accorder(ventes.length, 'vente')} sur ${periode.libelle} : trop peu pour une moyenne.`
            : `${formaterDelai(moyenne)} en moyenne, sur ${accorder(ventes.length, 'vente')}.`,
        explication: 'De la signature du mandat à l’offre acceptée, pour les ventes non annulées.',
        selonPeriode: true,
        groupes: [
          {
            titre: 'Ventes, de la plus rapide à la plus lente',
            lignes: ventes.map(({ vente, jours }) =>
              ligne(
                vente,
                avecPersonne(vente, `offre acceptée le ${jour(vente.le)}`),
                formaterDelai(jours),
              ),
            ),
          },
        ],
      }
    }
    case 'attente-acte': {
      const { dossiers: ventes, total, sansMontant } = revenu.enAttente
      return {
        titre: 'Honoraires en attente d’acte',
        nombre: formaterPrix(total),
        resume: `${formaterPrix(total)} sur ${accorder(ventes.length, 'vente en cours', 'ventes en cours')}${
          sansMontant > 0 ? `, dont ${sansMontant} sans montant` : ''
        }.`,
        explication:
          'Les ventes dont l’offre est acceptée, ni signées chez le notaire ni annulées, par date d’acte prévue. Le montant est votre part quand elle est saisie, sinon les honoraires de la vente.',
        selonPeriode: false,
        groupes: [
          {
            titre: 'Ventes en cours',
            lignes: ventes.map((v) =>
              ligne(
                v,
                avecPersonne(
                  v,
                  `${v.prevuLe === null ? 'date d’acte à fixer' : `acte prévu le ${jour(v.prevuLe)}`}${
                    v.compromisLe === null ? ' · compromis à signer' : ''
                  }`,
                ),
                montant(montantVente(v)),
              ),
            ),
          },
        ],
      }
    }
    case 'a-encaisser': {
      const { dossiers: ventes, total } = revenu.aEncaisser
      return {
        titre: 'Actes signés, honoraires à encaisser',
        nombre: formaterPrix(total),
        resume: `${formaterPrix(total)} sur ${accorder(ventes.length, 'vente')}.`,
        explication:
          'Les ventes signées chez le notaire dont l’encaissement n’est pas encore noté.',
        selonPeriode: false,
        groupes: [
          {
            titre: 'Ventes signées',
            lignes: ventes.map((v) =>
              ligne(
                v,
                avecPersonne(v, v.finLe === null ? 'acte signé' : `acte signé le ${jour(v.finLe)}`),
                montant(montantVente(v)),
              ),
            ),
          },
        ],
      }
    }
    case 'encaisse': {
      const { dossiers: ventes, total, annee } = revenu.encaisse
      return {
        titre: `Encaissé en ${annee}`,
        nombre: formaterPrix(total),
        resume: `${formaterPrix(total)} encaissés en ${annee}, sur ${accorder(ventes.length, 'vente')}.`,
        explication: 'Les honoraires dont l’encaissement est noté cette année.',
        selonPeriode: false,
        groupes: [
          {
            titre: 'Encaissements',
            lignes: ventes.map((v) =>
              ligne(
                v,
                avecPersonne(v, `encaissé le ${jour(v.encaisseLe ?? v.le)}`),
                montant(montantEncaisse(v)),
              ),
            ),
          },
        ],
      }
    }
    case 'encaisse-mois': {
      const ventes =
        mois === null
          ? []
          : dossiers.filter(
              (d) =>
                d.genre === 'vente' &&
                d.etat !== 'annulee' &&
                d.encaisseLe !== null &&
                moisDe(d.encaisseLe) === mois,
            )
      const total = ventes.reduce((somme, v) => somme + (montantEncaisse(v) ?? 0), 0)
      const nomMois = mois === null ? 'un mois' : moisLong(mois)
      return {
        titre: `Encaissé en ${nomMois}`,
        nombre: formaterPrix(total),
        resume: `${formaterPrix(total)} encaissés en ${nomMois}, sur ${accorder(ventes.length, 'vente')}.`,
        explication: 'Les honoraires dont l’encaissement est noté ce mois-là.',
        selonPeriode: false,
        groupes: [
          {
            titre: 'Encaissements',
            lignes: ventes.map((v) =>
              ligne(
                v,
                avecPersonne(v, `encaissé le ${jour(v.encaisseLe ?? v.le)}`),
                montant(montantEncaisse(v)),
              ),
            ),
          },
        ],
      }
    }
    case 'portefeuille': {
      const pf = revenu.portefeuille
      return {
        titre: 'Portefeuille de mandats',
        nombre: formaterPrix(pf.pondere ?? pf.brut),
        resume: `${accorder(pf.dossiers.length, 'mandat actif', 'mandats actifs')} sans vente : ${formaterPrix(pf.brut)}${
          pf.pondere === null ? '' : `, soit ${formaterPrix(pf.pondere)} une fois pondérés`
        }.`,
        explication: `Les mandats en cours qui n’ont pas encore d’offre acceptée, avec les honoraires prévus au mandat.${
          pf.partMoyenne === null || pf.partMoyenne >= 1
            ? ''
            : ` Chaque ligne montre les honoraires entiers ; le total « sans vente » n’en compte que votre part moyenne, ${Math.round(pf.partMoyenne * 100)} %, mesurée sur vos ventes.`
        }`,
        selonPeriode: false,
        groupes: [
          {
            titre: 'Mandats actifs',
            lignes: pf.dossiers.map((m) =>
              ligne(
                m,
                avecPersonne(
                  m,
                  `${(libelleTypeMandat(m.type) ?? 'mandat').toLocaleLowerCase('fr')}, signé le ${jour(m.le)}`,
                ),
                montant(m.honoraires),
              ),
            ),
          },
        ],
      }
    }
  }

  // Projections à 3 et 6 mois.
  const horizon = revenu.projection.horizons.find((h) => `projection-${h.mois}` === cle)
  if (horizon === undefined) {
    return { titre: '', nombre: 0, resume: '', explication: '', selonPeriode: false, groupes: [] }
  }
  return {
    titre: `Trésorerie à ${horizon.mois} mois`,
    nombre: formaterPrix(horizon.signe + horizon.potentiel),
    resume: `D’ici le ${jour(horizon.jusquAu)} : ${formaterPrix(horizon.signe)} signés${
      horizon.potentiel > 0 ? ` et ${formaterPrix(horizon.potentiel)} potentiels` : ''
    }.`,
    explication:
      'Les ventes en cours à la date d’acte prévue (ou estimée), les actes à encaisser, et les mandats du portefeuille pondérés par le taux mandats → ventes, à la date estimée de leur acte.',
    selonPeriode: false,
    groupes: listeEncaissements(horizon.encaissements, aujourdhui),
  }
}

/** Les onglets du tableau de bord, dans l'ordre de la maquette t01. */
export const ONGLETS_TABLEAU: readonly { valeur: OngletTableau; libelle: string }[] = [
  { valeur: 'effort', libelle: 'Effort' },
  { valeur: 'transformation', libelle: 'Transformation' },
  { valeur: 'revenu', libelle: 'Revenu' },
  { valeur: 'sources', libelle: 'Sources' },
  { valeur: 'hygiene', libelle: 'Hygiène' },
]

/** Le nom d'un onglet (« Hygiène »), pour le fil d'Ariane d'une liste. */
export function libelleOnglet(onglet: OngletTableau): string {
  return ONGLETS_TABLEAU.find((o) => o.valeur === onglet)?.libelle ?? ''
}

/**
 * L'adresse du tableau de bord ouvert sur un onglet et une période : le retour d'une liste.
 * L'onglet Effort, par défaut, n'est pas écrit.
 */
export function lienOnglet(onglet: OngletTableau, periode: ClePeriode): string {
  return onglet === 'effort'
    ? `/tableau-de-bord?periode=${periode}`
    : `/tableau-de-bord?onglet=${onglet}&periode=${periode}`
}
