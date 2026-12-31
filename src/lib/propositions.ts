/**
 * Les listes de propositions (étape J.4) : motif de vente, points négatifs d'une visite et
 * raison d'un refus (la même liste), changement de prix. Libellés, groupes et ordre de la
 * maquette `docs/maquettes/listes-de-propositions.html`. La base borne les mêmes valeurs
 * (migration 0063) ; la précision libre reste dans les champs texte d'avant.
 */

export type OptionProposition<V extends string> = { valeur: V; libelle: string }

/** Un groupe de choix ; sans titre pour une liste simple, ou pour « Autre » à part. */
export type GroupePropositions<V extends string> = {
  titre?: string
  options: readonly OptionProposition<V>[]
}

/** Ce qui est coché (un seul choix au plus quand la liste n'en permet qu'un) et la précision. */
export type Proposition<V extends string> = { choix: V[]; precision: string }

export type MotifVente =
  | 'mutation'
  | 'agrandissement'
  | 'achat_autre_bien'
  | 'separation'
  | 'succession'
  | 'retraite'
  | 'investissement'
  | 'logement_trop_grand'
  | 'raison_financiere'
  | 'charges_travaux'
  | 'autre'

export type PointNegatif =
  | 'prix_trop_eleve'
  | 'charges_taxe'
  | 'travaux'
  | 'trop_petit'
  | 'agencement'
  | 'manque_lumiere'
  | 'performance_energetique'
  | 'pas_exterieur'
  | 'pas_stationnement'
  | 'etage_ascenseur'
  | 'copropriete'
  | 'bruit'
  | 'vis_a_vis'
  | 'quartier'
  | 'trop_loin'
  | 'autre'

export type MotifPrix =
  | 'retours_visites'
  | 'sans_offre'
  | 'nouvelle_estimation'
  | 'demande_vendeur'
  | 'correction_erreur'
  | 'autre'

export const MOTIFS_VENTE: readonly GroupePropositions<MotifVente>[] = [
  {
    options: [
      { valeur: 'mutation', libelle: 'Mutation' },
      { valeur: 'agrandissement', libelle: 'Agrandissement' },
      { valeur: 'achat_autre_bien', libelle: 'Achat d’un autre bien' },
      { valeur: 'separation', libelle: 'Séparation' },
      { valeur: 'succession', libelle: 'Succession' },
      { valeur: 'retraite', libelle: 'Retraite' },
      { valeur: 'investissement', libelle: 'Investissement' },
      { valeur: 'logement_trop_grand', libelle: 'Logement trop grand' },
      { valeur: 'raison_financiere', libelle: 'Raison financière' },
      { valeur: 'charges_travaux', libelle: 'Charges ou travaux trop lourds' },
      { valeur: 'autre', libelle: 'Autre' },
    ],
  },
]

export const POINTS_NEGATIFS: readonly GroupePropositions<PointNegatif>[] = [
  {
    titre: 'Prix',
    options: [
      { valeur: 'prix_trop_eleve', libelle: 'Prix trop élevé' },
      { valeur: 'charges_taxe', libelle: 'Charges ou taxe foncière' },
    ],
  },
  {
    titre: 'Le bien',
    options: [
      { valeur: 'travaux', libelle: 'Travaux à prévoir' },
      { valeur: 'trop_petit', libelle: 'Trop petit' },
      { valeur: 'agencement', libelle: 'Agencement' },
      { valeur: 'manque_lumiere', libelle: 'Manque de lumière' },
      { valeur: 'performance_energetique', libelle: 'Performance énergétique' },
    ],
  },
  {
    titre: 'Extérieur et immeuble',
    options: [
      { valeur: 'pas_exterieur', libelle: 'Pas d’extérieur' },
      { valeur: 'pas_stationnement', libelle: 'Pas de stationnement' },
      { valeur: 'etage_ascenseur', libelle: 'Étage ou ascenseur' },
      { valeur: 'copropriete', libelle: 'Copropriété' },
    ],
  },
  {
    titre: 'Environnement',
    options: [
      { valeur: 'bruit', libelle: 'Bruit' },
      { valeur: 'vis_a_vis', libelle: 'Vis-à-vis' },
      { valeur: 'quartier', libelle: 'Quartier' },
      { valeur: 'trop_loin', libelle: 'Trop loin' },
    ],
  },
  { options: [{ valeur: 'autre', libelle: 'Autre' }] },
]

export const MOTIFS_PRIX: readonly GroupePropositions<MotifPrix>[] = [
  {
    options: [
      { valeur: 'retours_visites', libelle: 'Retours des visites' },
      { valeur: 'sans_offre', libelle: 'Bien sans offre depuis longtemps' },
      { valeur: 'nouvelle_estimation', libelle: 'Nouvelle estimation' },
      { valeur: 'demande_vendeur', libelle: 'Demande du vendeur' },
      { valeur: 'correction_erreur', libelle: 'Correction d’une erreur' },
      { valeur: 'autre', libelle: 'Autre' },
    ],
  },
]

export const PROPOSITION_VIDE: Proposition<never> = { choix: [], precision: '' }

/** Rien de coché et rien d'écrit. */
export function estVide(proposition: Proposition<string>): boolean {
  return proposition.choix.length === 0 && proposition.precision.trim() === ''
}

/** « Autre » est coché : la précision est demandée, sans être obligatoire. */
export const avecAutre = (proposition: Proposition<string>) => proposition.choix.includes('autre')

/** Les valeurs connues d'une liste, dans l'ordre de la maquette et sans doublon. */
function valeursConnues<V extends string>(
  groupes: readonly GroupePropositions<V>[],
  valeurs: readonly string[],
): V[] {
  return groupes
    .flatMap((groupe) => groupe.options.map((option) => option.valeur))
    .filter((valeur) => valeurs.includes(valeur))
}

/**
 * Relit ce que garde la base. Un texte sans choix (écrit par l'ancienne version du site, ou un
 * brouillon gardé sur l'appareil) se range sous « Autre » : il reste visible et modifiable.
 */
export function propositionDepuis<V extends string>(
  groupes: readonly GroupePropositions<V>[],
  choix: readonly string[] | string | null,
  precision: string,
): Proposition<V> {
  const valeurs = choix === null ? [] : typeof choix === 'string' ? [choix] : choix
  const connus = valeursConnues(groupes, valeurs)
  return {
    choix:
      connus.length > 0 || precision.trim() === '' ? connus : valeursConnues(groupes, ['autre']),
    precision,
  }
}

/** Ce qui s'enregistre : une précision sans aucun choix compte comme « Autre ». */
export function propositionAEnregistrer<V extends string>(
  groupes: readonly GroupePropositions<V>[],
  proposition: Proposition<V>,
  longueurMax: number,
): Proposition<V> {
  return propositionDepuis(
    groupes,
    proposition.choix,
    proposition.precision.trim().slice(0, longueurMax),
  )
}

/** Coche ou décoche un choix ; dans une liste à un seul choix, il remplace le précédent. */
export function basculerChoix<V extends string>(
  groupes: readonly GroupePropositions<V>[],
  choix: readonly V[],
  valeur: V,
  multiple: boolean,
): V[] {
  if (choix.includes(valeur)) return choix.filter((v) => v !== valeur)
  return multiple ? valeursConnues(groupes, [...choix, valeur]) : [valeur]
}

/**
 * Une proposition en une ligne : « Prix trop élevé, Bruit · La chambre donne sur la rue ».
 * « Autre » suivi d'une précision s'efface devant elle : un ancien texte écrit à la main se lit
 * comme avant.
 */
export function texteProposition<V extends string>(
  groupes: readonly GroupePropositions<V>[],
  choix: readonly string[] | string | null,
  precision: string,
): string {
  const lue = propositionDepuis(groupes, choix, precision.trim())
  const libelles = groupes
    .flatMap((groupe) => groupe.options)
    .filter(({ valeur }) => lue.choix.includes(valeur))
    .filter(({ valeur }) => valeur !== 'autre' || lue.precision === '')
    .map((option) => option.libelle)
    .join(', ')
  return [libelles, lue.precision].filter((morceau) => morceau !== '').join(' · ')
}

export const texteMotifVente = (projet: {
  motif_vente_choix: string | null
  motif_vente: string
}) => texteProposition(MOTIFS_VENTE, projet.motif_vente_choix, projet.motif_vente)

export const textePointsNegatifs = (visite: {
  visite_points_negatifs_choix: readonly string[]
  visite_points_negatifs: string
}) =>
  texteProposition(
    POINTS_NEGATIFS,
    visite.visite_points_negatifs_choix,
    visite.visite_points_negatifs,
  )

export const texteRaisonRefus = (propose: {
  raison_refus_choix: readonly string[]
  raison_refus: string
}) => texteProposition(POINTS_NEGATIFS, propose.raison_refus_choix, propose.raison_refus)

export const texteMotifPrix = (motif: string | null, precision: string) =>
  texteProposition(MOTIFS_PRIX, motif, precision)

/** Une correction n'est jamais comptée comme une baisse, ni comme une hausse. */
export const estCorrection = (motif: string | null) => motif === 'correction_erreur'
