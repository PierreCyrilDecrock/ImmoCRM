import type { SupabaseClient } from '@supabase/supabase-js'
import { appeler, enregistrerUnique, lister, type Ligne, type Resultat } from '../../lib/donnees'
import { formaterDecimal, lireNombre } from '../../lib/nombres'
import { TAUX, type DonneesReelles, type Parametres } from './calcul'

/**
 * Les objectifs d'une année (table `objectifs`, étape 3.1) : la saisie de l'écran, sa
 * vérification et son enregistrement. Le calcul est dans `calcul.ts`.
 */

export type Objectif = Ligne<'objectifs'>

/** Les champs de l'écran, tels que tapés (texte), avant vérification. */
export type Brouillon = {
  honorairesVises: string
  honoraireMoyen: string
  contactsEstimations: string
  estimationsMandats: string
  mandatsVentes: string
  effortAppels: string
  effortPortes: string
  effortContacts: string
  effortEstimations: string
}

export type ChampBrouillon = keyof Brouillon

export type ErreursObjectif = Partial<Record<ChampBrouillon, string>>

/**
 * Taux de départ proposés tant que rien n'est enregistré : des repères courants, à
 * remplacer par les vôtres. Les montants, eux, restent vides : ils vous appartiennent.
 */
export const TAUX_DE_DEPART = {
  contactsEstimations: 10,
  estimationsMandats: 40,
  mandatsVentes: 50,
} as const

/** Bornes de la base (migration 0035). */
const HONORAIRES_MAX = 100_000_000
const HONORAIRE_MOYEN_MAX = 10_000_000
const EFFORT_MAX = 1000

const ecrire = (valeur: number | null) => (valeur === null ? '' : formaterDecimal(valeur))

/**
 * Le brouillon d'une année : l'objectif enregistré s'il existe ; sinon les taux et l'effort
 * de l'objectif précédent (l'année d'avant la plus proche), montants vides ; à défaut, les
 * taux de départ.
 */
export function brouillonObjectif(
  objectif: Objectif | null,
  precedent: Objectif | null,
): Brouillon {
  if (objectif !== null) {
    return {
      honorairesVises: ecrire(objectif.honoraires_vises),
      honoraireMoyen: ecrire(objectif.honoraire_moyen),
      contactsEstimations: ecrire(objectif.taux_contacts_estimations),
      estimationsMandats: ecrire(objectif.taux_estimations_mandats),
      mandatsVentes: ecrire(objectif.taux_mandats_ventes),
      effortAppels: ecrire(objectif.effort_appels),
      effortPortes: ecrire(objectif.effort_portes),
      effortContacts: ecrire(objectif.effort_contacts),
      effortEstimations: ecrire(objectif.effort_estimations),
    }
  }
  const base = precedent === null ? null : brouillonObjectif(precedent, null)
  return {
    honorairesVises: '',
    honoraireMoyen: base?.honoraireMoyen ?? '',
    contactsEstimations: base?.contactsEstimations ?? ecrire(TAUX_DE_DEPART.contactsEstimations),
    estimationsMandats: base?.estimationsMandats ?? ecrire(TAUX_DE_DEPART.estimationsMandats),
    mandatsVentes: base?.mandatsVentes ?? ecrire(TAUX_DE_DEPART.mandatsVentes),
    effortAppels: base?.effortAppels ?? '',
    effortPortes: base?.effortPortes ?? '',
    effortContacts: base?.effortContacts ?? '',
    effortEstimations: base?.effortEstimations ?? '',
  }
}

/** Écrit un taux réel dans le champ : « 12,5 ». */
export function ecrireTaux(taux: number): string {
  return ecrire(taux)
}

/** Nombre de champs qui diffèrent de ce qui est enregistré (espaces ignorés). */
export function nombreChampsModifies(courant: Brouillon, enregistre: Brouillon): number {
  const net = (texte: string) => texte.replace(/\s/g, '').replace('.', ',')
  return (Object.keys(courant) as ChampBrouillon[]).filter(
    (champ) => net(courant[champ]) !== net(enregistre[champ]),
  ).length
}

/** « 1 champ modifié », « 3 champs modifiés » ; `null` si rien n'a changé. */
export function phraseModifications(nombre: number): string | null {
  if (nombre === 0) return null
  return nombre === 1 ? '1 champ modifié' : `${nombre} champs modifiés`
}

function lireMontantObjectif(saisie: string, max: number): number | null | 'invalide' {
  const valeur = lireNombre(saisie)
  if (valeur === null || valeur === 'invalide') return valeur
  return valeur < 1 || valeur > max ? 'invalide' : valeur
}

function lireTaux(saisie: string): number | null | 'invalide' {
  const valeur = lireNombre(saisie, 1)
  if (valeur === null || valeur === 'invalide') return valeur
  return valeur <= 0 || valeur > 100 ? 'invalide' : valeur
}

function lireEffort(saisie: string): number | null | 'invalide' {
  const valeur = lireNombre(saisie)
  if (valeur === null || valeur === 'invalide') return valeur
  return valeur > EFFORT_MAX ? 'invalide' : valeur
}

/**
 * Les paramètres du calcul lus dans le brouillon, sans message : `null` tant qu'un champ
 * manque ou ne se lit pas. Sert à recalculer la chaîne à chaque frappe.
 */
export function parametresDuBrouillon(brouillon: Brouillon): Parametres | null {
  const honorairesVises = lireMontantObjectif(brouillon.honorairesVises, HONORAIRES_MAX)
  const honoraireMoyen = lireMontantObjectif(brouillon.honoraireMoyen, HONORAIRE_MOYEN_MAX)
  const taux = TAUX.map(({ cle }) => lireTaux(brouillon[cle]))
  const [contactsEstimations, estimationsMandats, mandatsVentes] = taux
  if (
    typeof honorairesVises !== 'number' ||
    typeof honoraireMoyen !== 'number' ||
    typeof contactsEstimations !== 'number' ||
    typeof estimationsMandats !== 'number' ||
    typeof mandatsVentes !== 'number'
  ) {
    return null
  }
  return {
    honorairesVises,
    honoraireMoyen,
    taux: { contactsEstimations, estimationsMandats, mandatsVentes },
  }
}

/** Les valeurs à enregistrer pour une année, ou les erreurs à montrer sous les champs. */
export type Verification =
  | { ok: true; valeurs: Omit<Objectif, 'id' | 'user_id' | 'created_at' | 'updated_at'> }
  | { ok: false; erreurs: ErreursObjectif }

/** Vérifie le brouillon champ par champ. */
export function verifierObjectif(annee: number, brouillon: Brouillon): Verification {
  const erreurs: ErreursObjectif = {}

  const honoraires = lireMontantObjectif(brouillon.honorairesVises, HONORAIRES_MAX)
  if (honoraires === null) erreurs.honorairesVises = 'Indiquez vos honoraires visés sur l’année.'
  else if (honoraires === 'invalide')
    erreurs.honorairesVises = 'Indiquez un montant en euros, sans centimes (60 000, par exemple).'

  const moyen = lireMontantObjectif(brouillon.honoraireMoyen, HONORAIRE_MOYEN_MAX)
  if (moyen === null) erreurs.honoraireMoyen = 'Indiquez ce que vous rapporte une vente en moyenne.'
  else if (moyen === 'invalide')
    erreurs.honoraireMoyen = 'Indiquez un montant en euros, sans centimes (6 000, par exemple).'

  const taux = { contactsEstimations: 0, estimationsMandats: 0, mandatsVentes: 0 }
  for (const { cle } of TAUX) {
    const valeur = lireTaux(brouillon[cle])
    if (valeur === null) erreurs[cle] = 'Indiquez un taux.'
    else if (valeur === 'invalide')
      erreurs[cle] = 'Indiquez un pourcentage entre 0,1 et 100, une décimale au plus.'
    else taux[cle] = valeur
  }

  const effort = {
    effortAppels: null as number | null,
    effortPortes: null as number | null,
    effortContacts: null as number | null,
    effortEstimations: null as number | null,
  }
  for (const champ of Object.keys(effort) as (keyof typeof effort)[]) {
    const valeur = lireEffort(brouillon[champ])
    if (valeur === 'invalide')
      erreurs[champ] = `Indiquez un nombre entier, de 0 à ${formaterDecimal(EFFORT_MAX)}.`
    else effort[champ] = valeur
  }

  if (
    Object.keys(erreurs).length > 0 ||
    typeof honoraires !== 'number' ||
    typeof moyen !== 'number'
  )
    return { ok: false, erreurs }
  return {
    ok: true,
    valeurs: {
      annee,
      honoraires_vises: honoraires,
      honoraire_moyen: moyen,
      taux_contacts_estimations: taux.contactsEstimations,
      taux_estimations_mandats: taux.estimationsMandats,
      taux_mandats_ventes: taux.mandatsVentes,
      effort_appels: effort.effortAppels,
      effort_portes: effort.effortPortes,
      effort_contacts: effort.effortContacts,
      effort_estimations: effort.effortEstimations,
    },
  }
}

/**
 * Les années proposées à l'écran : l'année en cours, la suivante (pour préparer l'année
 * qui vient), et celles déjà enregistrées. De la plus ancienne à la plus récente.
 */
export function anneesProposees(anneeCourante: number, objectifs: readonly Objectif[]): number[] {
  const annees = new Set([anneeCourante, anneeCourante + 1, ...objectifs.map((o) => o.annee)])
  return [...annees].sort((a, b) => a - b)
}

/** L'objectif enregistré le plus proche avant cette année, pour préremplir une année neuve. */
export function objectifPrecedent(annee: number, objectifs: readonly Objectif[]): Objectif | null {
  return objectifs
    .filter((o) => o.annee < annee)
    .reduce<Objectif | null>(
      (meilleur, o) => (meilleur === null || o.annee > meilleur.annee ? o : meilleur),
      null,
    )
}

// ---------------------------------------------------------------------------
// Accès aux données
// ---------------------------------------------------------------------------

/** Tous les objectifs du compte (une ligne par année : quelques lignes au plus). */
export function lireObjectifs(client: SupabaseClient): Promise<Resultat<Objectif[]>> {
  return lister(client, 'objectifs', { tri: { colonne: 'annee', croissant: true } })
}

/** Crée ou met à jour l'objectif de l'année. */
export function enregistrerObjectif(
  client: SupabaseClient,
  valeurs: Extract<Verification, { ok: true }>['valeurs'],
): Promise<Resultat<Objectif>> {
  return enregistrerUnique(client, 'objectifs', valeurs, ['user_id', 'annee'])
}

/** Ce que le CRM a vu passer sur les douze derniers mois, pour les taux réels. */
export async function lireDonneesReelles(
  client: SupabaseClient,
): Promise<Resultat<DonneesReelles>> {
  const resultat = await appeler(client, 'objectifs_donnees_reelles')
  if (!resultat.ok) return resultat
  // Sans aucune fiche contact, la base renvoie des dates vides (les types ne le disent pas).
  type LigneBase = (typeof resultat.donnees)[number]
  const ligne: { [C in keyof LigneBase]: LigneBase[C] | null } | undefined = resultat.donnees[0]
  if (ligne === undefined) {
    return {
      ok: true,
      donnees: {
        premiereDonnee: null,
        debut: '',
        fin: '',
        contacts: 0,
        estimations: 0,
        mandats: 0,
        ventes: 0,
      },
    }
  }
  return {
    ok: true,
    donnees: {
      premiereDonnee: ligne.premiere_donnee,
      debut: ligne.debut ?? '',
      fin: ligne.fin ?? '',
      contacts: ligne.contacts ?? 0,
      estimations: ligne.estimations ?? 0,
      mandats: ligne.mandats ?? 0,
      ventes: ligne.ventes ?? 0,
    },
  }
}
