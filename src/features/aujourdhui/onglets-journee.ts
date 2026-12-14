import type { CleGroupe, NiveauAlerte, NiveauxAlertes } from './alertes'
import type { GroupeAlertes } from './lecture-journee'

/**
 * Les onglets de l'écran Aujourd'hui (étape H.5, maquettes q01 et q02) : le tout de suite en
 * haut (carte « Maintenant », trois actions, agenda), les cinq listes en onglets. Fonctions
 * pures, sans accès à la base : tout se calcule sur la journée déjà lue.
 */

/** Les cinq onglets, dans l'ordre de la maquette. */
export type OngletJournee = 'a_rappeler' | 'demandes' | 'taches' | 'alertes' | 'a_proposer'

/** L'onglet ouvert quand l'adresse n'en dit rien. */
export const ONGLET_PAR_DEFAUT: OngletJournee = 'a_rappeler'

/** Où mène la pastille rouge de l'entrée Aujourd'hui : l'onglet Alertes. */
export const ADRESSE_ALERTES = '/?onglet=alertes'

/** Une option de la rangée d'onglets (forme attendue par `Onglets`). */
export type OptionOngletJournee = {
  valeur: OngletJournee
  libelle: string
  compteur: number | null
  retard: boolean
  /** Second nombre, gris (les alertes à surveiller). */
  compteurSecond?: number | null
  /** Ce qu'entendent les lecteurs d'écran à la place des nombres (« 2 urgentes, 7 à surveiller »). */
  annonce?: string
}

/** Les nombres de la journée ; `null` : pas encore lu, ou lecture en erreur. */
export type ComptesJournee = {
  rappels: number | null
  /** Une relance montrée est en retard : le nombre en rouge. */
  rappelsEnRetard: boolean
  demandes: number | null
  /** Une demande attend depuis plus d'une heure. */
  demandesEnRetard: boolean
  taches: number | null
  tachesEnRetard: boolean
  urgentes: number | null
  aSurveiller: number | null
  aProposer: number | null
}

/** « 2 urgentes, 7 à surveiller » ; « aucune alerte ». */
export function annonceAlertes(urgentes: number, aSurveiller: number): string {
  if (urgentes === 0 && aSurveiller === 0) return 'aucune alerte'
  const morceaux: string[] = []
  if (urgentes > 0) morceaux.push(`${urgentes} ${urgentes > 1 ? 'urgentes' : 'urgente'}`)
  if (aSurveiller > 0) morceaux.push(`${aSurveiller} à surveiller`)
  return morceaux.join(', ')
}

/**
 * Les cinq onglets et leur chiffre (il remplace les compteurs de l'en-tête). Un onglet vide
 * reste visible, avec 0. Alertes porte deux chiffres : les urgentes en rouge (seulement s'il
 * y en a), puis celles à surveiller en gris.
 */
export function optionsOnglets(comptes: ComptesJournee): OptionOngletJournee[] {
  const { urgentes, aSurveiller } = comptes
  const alertesConnues = urgentes !== null && aSurveiller !== null
  const alertes: OptionOngletJournee = !alertesConnues
    ? { valeur: 'alertes', libelle: 'Alertes', compteur: null, retard: false }
    : urgentes > 0
      ? {
          valeur: 'alertes',
          libelle: 'Alertes',
          compteur: urgentes,
          retard: true,
          compteurSecond: aSurveiller > 0 ? aSurveiller : null,
          annonce: annonceAlertes(urgentes, aSurveiller),
        }
      : {
          valeur: 'alertes',
          libelle: 'Alertes',
          compteur: aSurveiller,
          retard: false,
          annonce: annonceAlertes(0, aSurveiller),
        }
  return [
    {
      valeur: 'a_rappeler',
      libelle: 'À rappeler',
      compteur: comptes.rappels,
      retard: comptes.rappelsEnRetard,
    },
    {
      valeur: 'demandes',
      libelle: 'Nouvelles demandes',
      compteur: comptes.demandes,
      retard: comptes.demandesEnRetard,
    },
    {
      valeur: 'taches',
      libelle: 'Tâches',
      compteur: comptes.taches,
      retard: comptes.tachesEnRetard,
    },
    alertes,
    {
      valeur: 'a_proposer',
      libelle: 'Biens à proposer',
      compteur: comptes.aProposer,
      retard: false,
    },
  ]
}

// ---------------------------------------------------------------------------
// Onglet Alertes : les groupes à gauche (q02)
// ---------------------------------------------------------------------------

/** Les familles de la colonne de gauche de l'onglet Alertes. */
export type CleFamille =
  | 'ventes'
  | 'retractations'
  | 'mandats'
  | 'mises_en_vente'
  | 'vendeurs'
  | 'projets'
  | 'sans_action'
  | 'mon_activite'

/** La famille de chaque groupe d'alertes : les obligations personnelles se rangent ensemble. */
export const FAMILLE_DU_GROUPE: Record<CleGroupe, CleFamille> = {
  retractation: 'retractations',
  echeance_vente: 'ventes',
  mandat_echeance: 'mandats',
  checklist_retard: 'mises_en_vente',
  vendeur_sans_nouvelles: 'vendeurs',
  projet_sans_activite: 'projets',
  contact_sans_action: 'sans_action',
  echeance_pro: 'mon_activite',
  export_a_faire: 'mon_activite',
  tri_inactives: 'mon_activite',
  formation_retard: 'mon_activite',
}

/** Le nom court d'une famille, dans la colonne de gauche ; il dépend du niveau pour les mandats. */
export function titreFamille(cle: CleFamille, niveau: NiveauAlerte): string {
  switch (cle) {
    case 'ventes':
      return 'Ventes et conditions'
    case 'retractations':
      return 'Rétractations'
    case 'mandats':
      return niveau === 'urgente' ? 'Mandats échus' : 'Mandats à échéance'
    case 'mises_en_vente':
      return 'Mises en vente en retard'
    case 'vendeurs':
      return 'Vendeurs sans nouvelles'
    case 'projets':
      return 'Projets sans activité'
    case 'sans_action':
      return 'Sans prochaine action'
    case 'mon_activite':
      return 'Mon activité'
  }
}

/** Une famille d'un niveau : son nom court, son nombre et ses groupes (dans leur ordre). */
export type FamilleAlertes = {
  cle: CleFamille
  titre: string
  total: number
  groupes: GroupeAlertes[]
}

/** L'identifiant de la section d'une famille, où mène sa ligne dans la colonne de gauche. */
export function idFamille(niveau: NiveauAlerte, cle: CleFamille): string {
  return `alertes-${niveau}-${cle}`
}

function familles(groupes: readonly GroupeAlertes[], niveau: NiveauAlerte): FamilleAlertes[] {
  const resultat: FamilleAlertes[] = []
  for (const groupe of groupes) {
    const cle = FAMILLE_DU_GROUPE[groupe.cle]
    const existante = resultat.find((famille) => famille.cle === cle)
    if (existante !== undefined) {
      existante.groupes.push(groupe)
      existante.total += groupe.total
    } else {
      resultat.push({
        cle,
        titre: titreFamille(cle, niveau),
        total: groupe.total,
        groupes: [groupe],
      })
    }
  }
  return resultat
}

/**
 * Les deux niveaux d'alertes rangés en familles (maquette q02) : les groupes gardent l'ordre
 * de `hierarchiser` (le plus pressant en tête) ; une famille prend la place de son premier
 * groupe. Les nombres sont ceux des niveaux : la somme des urgentes reste celle de la pastille.
 */
export function famillesAlertes(niveaux: Pick<NiveauxAlertes, 'urgentes' | 'aSurveiller'>): {
  urgentes: FamilleAlertes[]
  aSurveiller: FamilleAlertes[]
} {
  return {
    urgentes: familles(niveaux.urgentes, 'urgente'),
    aSurveiller: familles(niveaux.aSurveiller, 'a_surveiller'),
  }
}
