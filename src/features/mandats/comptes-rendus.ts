import type { SupabaseClient } from '@supabase/supabase-js'
import { frequenceCompteRendu } from '../automatisations/moteur'
import { appeler, compter, listerPage, type Ligne, type Resultat } from '../../lib/donnees'
import type { Contact } from '../contacts/contacts'
import { lireReglagesEtSauvegardes } from '../reglages/reglages'
import type { Tache } from '../taches/taches'
import { lireMandatAffiche, type MandatAffiche } from './mandats'
import type { Mandat } from './regles-mandat'
import {
  debutPeriode,
  visitesDepuis,
  type CanalCompteRendu,
  type CompteRendu,
  type VisiteFaite,
} from './suivi-vendeur'

/**
 * Comptes rendus au vendeur : lecture de ce qu'il faut pour les préparer, liste de ceux
 * envoyés, consignation de l'envoi. Les règles et le texte sont dans `suivi-vendeur.ts`.
 * La base tient la tâche de compte rendu à jour (migration 0021) ; rien ne part d'ici.
 */

/** Au plus autant de visites lues pour un compte rendu (bien au-delà de 15 jours de vente). */
const MAX_VISITES = 100

/** Les comptes rendus envoyés pour un mandat, du plus récent au plus ancien. */
export async function listerComptesRendus(
  client: SupabaseClient,
  mandatId: string,
): Promise<Resultat<CompteRendu[]>> {
  const page = await listerPage(client, 'mandats_comptes_rendus', {
    filtres: [{ colonne: 'mandat_id', genre: 'egal', valeur: mandatId }],
    tri: [{ colonne: 'envoye_le', croissant: false }, { colonne: 'id' }],
    debut: 0,
    taille: 200,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes } : page
}

/** Le nombre de visites faites sur le bien depuis le début du mandat (jusqu'à sa fin). */
export function compterVisitesDuMandat(
  client: SupabaseClient,
  mandat: Pick<Mandat, 'bien_id' | 'date_debut' | 'date_signature' | 'etat_le'>,
): Promise<Resultat<number>> {
  return compter(client, 'activites', {
    filtres: [
      { colonne: 'type', genre: 'egal', valeur: 'visite' },
      { colonne: 'bien_id', genre: 'egal', valeur: mandat.bien_id },
      {
        colonne: 'date_activite',
        genre: 'min',
        valeur: mandat.date_debut ?? mandat.date_signature,
      },
      ...(mandat.etat_le === null
        ? []
        : [{ colonne: 'date_activite' as const, genre: 'max' as const, valeur: mandat.etat_le }]),
    ],
  })
}

/** Une visite du mandat, avec le visiteur s'il est connu (onglet « Visites », étape H.11). */
export type VisiteDuMandat = Ligne<'activites'> & { visiteur: Contact | null }

/**
 * Une page des visites faites sur le bien pendant le mandat (les mêmes que
 * `compterVisitesDuMandat`), de la plus récente à la plus ancienne, avec leurs visiteurs (une
 * lecture de plus, bornée à la page).
 */
export async function listerVisitesDuMandat(
  client: SupabaseClient,
  mandat: Pick<Mandat, 'bien_id' | 'date_debut' | 'date_signature' | 'etat_le'>,
  debut: number,
  taille: number,
): Promise<Resultat<VisiteDuMandat[]>> {
  const page = await listerPage(client, 'activites', {
    filtres: [
      { colonne: 'type', genre: 'egal', valeur: 'visite' },
      { colonne: 'bien_id', genre: 'egal', valeur: mandat.bien_id },
      {
        colonne: 'date_activite',
        genre: 'min',
        valeur: mandat.date_debut ?? mandat.date_signature,
      },
      ...(mandat.etat_le === null
        ? []
        : [{ colonne: 'date_activite' as const, genre: 'max' as const, valeur: mandat.etat_le }]),
    ],
    tri: [
      { colonne: 'date_activite', croissant: false },
      { colonne: 'heure', croissant: false },
      { colonne: 'id' },
    ],
    debut,
    taille,
  })
  if (!page.ok) return page
  const lignes = page.donnees.lignes
  const ids = [
    ...new Set(lignes.map((v) => v.contact_id).filter((id): id is string => id !== null)),
  ]
  const visiteurs = new Map<string, Contact>()
  if (ids.length > 0) {
    const personnes = await listerPage(client, 'contacts', {
      archives: 'avec',
      filtres: [{ colonne: 'id', genre: 'parmi', valeur: ids }],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: ids.length,
    })
    // Sans les noms, les visites restent lisibles.
    if (personnes.ok) for (const c of personnes.donnees.lignes) visiteurs.set(c.id, c)
  }
  return {
    ok: true,
    donnees: lignes.map((visite) => ({
      ...visite,
      visiteur: visite.contact_id === null ? null : (visiteurs.get(visite.contact_id) ?? null),
    })),
  }
}

/** La tâche « Compte rendu au vendeur » à faire de ce mandat, s'il en a une. */
export async function tacheCompteRendu(
  client: SupabaseClient,
  mandatId: string,
): Promise<Resultat<Tache | null>> {
  const page = await listerPage(client, 'taches', {
    filtres: [
      { colonne: 'compte_rendu_mandat_id', genre: 'egal', valeur: mandatId },
      { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
    ],
    tri: [{ colonne: 'echeance' }, { colonne: 'id' }],
    debut: 0,
    taille: 1,
  })
  return page.ok ? { ok: true, donnees: page.donnees.lignes[0] ?? null } : page
}

/** Tout ce qu'il faut pour préparer le compte rendu d'un mandat. */
export type DonneesCompteRendu = {
  affiche: MandatAffiche
  /** Premier jour et instant de la période couverte. */
  periode: { jour: string; instant: string }
  /** Le dernier compte rendu envoyé, s'il y en a un. */
  dernier: CompteRendu | null
  visites: VisiteFaite[]
  visitesPrevues: number
  demandes: number
  /** Le nom affiché (Réglages), pour signer ; vide s'il n'est pas connu. */
  signature: string
  /** Jours entre deux comptes rendus (Réglages → Automatisations). */
  frequence: number
  tache: Tache | null
}

/**
 * Lit ce que le compte rendu reprend : les visites faites sur le bien depuis le dernier
 * compte rendu (ou le début du mandat), avec leurs retours ; les visites prévues ; les
 * demandes reçues sur ce bien pendant la période.
 */
export async function lireDonneesCompteRendu(
  client: SupabaseClient,
  mandatId: string,
  aujourdhui: string,
): Promise<Resultat<DonneesCompteRendu>> {
  const [lu, comptesRendus, tache, reglages] = await Promise.all([
    lireMandatAffiche(client, mandatId),
    listerComptesRendus(client, mandatId),
    tacheCompteRendu(client, mandatId),
    lireReglagesEtSauvegardes(client),
  ])
  if (!lu.ok) return lu
  if (!comptesRendus.ok) return comptesRendus
  if (!tache.ok) return tache
  const dernier = comptesRendus.donnees[0] ?? null
  const bilan = await lireBilanPeriode(client, lu.donnees.mandat, dernier, aujourdhui)
  if (!bilan.ok) return bilan

  return {
    ok: true,
    donnees: {
      affiche: lu.donnees,
      dernier,
      ...bilan.donnees,
      signature: reglages.ok ? reglages.donnees.reglages.nom_affiche : '',
      frequence: frequenceCompteRendu(
        reglages.ok ? reglages.donnees.reglages.automatisations : null,
      ),
      tache: tache.donnees,
    },
  }
}

/** Ce que reprendra le prochain compte rendu : la période, ses visites et ses demandes. */
export type BilanPeriode = Pick<
  DonneesCompteRendu,
  'periode' | 'visites' | 'visitesPrevues' | 'demandes'
>

/**
 * Lit le bilan de la période du prochain compte rendu : les visites faites sur le bien depuis
 * `dernier` (ou le début du mandat), avec leurs retours ; les visites prévues ; les demandes
 * reçues sur ce bien. Sert à la page du compte rendu et à la carte « Compte rendu dû » de la
 * fiche du mandat.
 */
export async function lireBilanPeriode(
  client: SupabaseClient,
  mandat: Pick<Mandat, 'bien_id' | 'date_debut' | 'date_signature'>,
  dernier: Pick<CompteRendu, 'envoye_le'> | null,
  aujourdhui: string,
): Promise<Resultat<BilanPeriode>> {
  const periode = debutPeriode(mandat, dernier)
  const [visites, prevues, demandes] = await Promise.all([
    listerPage(client, 'activites', {
      filtres: [
        { colonne: 'type', genre: 'egal', valeur: 'visite' },
        { colonne: 'bien_id', genre: 'egal', valeur: mandat.bien_id },
        { colonne: 'date_activite', genre: 'min', valeur: periode.jour },
      ],
      tri: [{ colonne: 'date_activite' }, { colonne: 'heure' }, { colonne: 'id' }],
      debut: 0,
      taille: MAX_VISITES,
    }),
    compter(client, 'taches', {
      filtres: [
        { colonne: 'categorie', genre: 'egal', valeur: 'visite' },
        { colonne: 'bien_id', genre: 'egal', valeur: mandat.bien_id },
        { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
        { colonne: 'echeance', genre: 'min', valeur: aujourdhui },
      ],
    }),
    // Les demandes portant sur ce bien, reçues (ou saisies) pendant la période.
    compter(client, 'projets_acquereurs', {
      archives: 'avec',
      filtres: [
        { colonne: 'bien_origine_id', genre: 'egal', valeur: mandat.bien_id },
        { colonne: 'created_at', genre: 'min', valeur: periode.instant },
      ],
    }),
  ])
  if (!visites.ok) return visites
  if (!prevues.ok) return prevues
  if (!demandes.ok) return demandes
  return {
    ok: true,
    donnees: {
      periode,
      visites: visitesDepuis(visites.donnees.lignes, periode.instant),
      visitesPrevues: prevues.donnees,
      demandes: demandes.donnees,
    },
  }
}

/**
 * Consigne l'envoi d'un compte rendu, fait par le mandataire depuis son application : le
 * journal, la liste des comptes rendus du mandat, la tâche faite et la suivante.
 */
export async function consignerCompteRendu(
  client: SupabaseClient,
  valeurs: {
    mandatId: string
    canal: CanalCompteRendu
    texte: string
    depuis: string
    nbVisites: number
  },
): Promise<Resultat<CompteRendu>> {
  const resultat = await appeler(client, 'envoyer_compte_rendu_vendeur', {
    p_mandat: valeurs.mandatId,
    p_canal: valeurs.canal,
    p_texte: valeurs.texte,
    p_depuis: valeurs.depuis,
    p_nb_visites: valeurs.nbVisites,
  })
  if (!resultat.ok) return resultat
  const compteRendu = resultat.donnees[0]
  return compteRendu === undefined
    ? { ok: false, erreur: { genre: 'inconnue', message: 'L’envoi n’a pas été consigné.' } }
    : { ok: true, donnees: compteRendu }
}

// ---------------------------------------------------------------------------
// Barre d'envoi au téléphone (étape G.5)
// ---------------------------------------------------------------------------

/**
 * Où en est l'envoi : `preparation` (le texte se relit), `ouvert` (Messages ou Mail ouvert, ou
 * le texte copié : l'application va passer la main), `parti` (l'application n'est plus à
 * l'écran), `question` (de retour : « Message envoyé ? »).
 */
export type EtapeEnvoi = 'preparation' | 'ouvert' | 'parti' | 'question'

export type EvenementEnvoi =
  'ouvrir' | 'copier' | 'page_cachee' | 'page_visible' | 'pas_encore' | 'canal' | 'texte'

/**
 * L'étape suivante. La question ne vient qu'au retour dans l'application après l'avoir
 * quittée (Messages, Mail, ou l'application où l'on colle le texte) ; « Pas encore », un autre
 * canal ou un texte retouché ramènent à la préparation.
 */
export function suiteEnvoi(etape: EtapeEnvoi, evenement: EvenementEnvoi): EtapeEnvoi {
  switch (evenement) {
    case 'ouvrir':
    case 'copier':
      return etape === 'question' ? etape : 'ouvert'
    case 'page_cachee':
      return etape === 'ouvert' ? 'parti' : etape
    case 'page_visible':
      return etape === 'parti' ? 'question' : etape
    case 'pas_encore':
    case 'canal':
    case 'texte':
      return 'preparation'
  }
}

/** Le bouton qui ouvre l'application d'envoi : « Ouvrir dans Messages », « Ouvrir dans Mail ». */
export function libelleOuvrir(canal: CanalCompteRendu): string | null {
  if (canal === 'sms') return 'Ouvrir dans Messages'
  if (canal === 'courriel') return 'Ouvrir dans Mail'
  return null
}

/** Ce que montre la barre du bas, au téléphone. */
export type BarreCompteRendu =
  | {
      mode: 'preparation'
      /** Le libellé du bouton d'ouverture ; `null` sans lien possible (canal Autre, numéro absent). */
      ouvrir: string | null
      /** Le seul geste en bleu (règle 2) : ouvrir quand c'est possible, sinon copier. */
      principal: 'ouvrir' | 'copier'
    }
  | { mode: 'question' }

export function barreCompteRendu(
  etape: EtapeEnvoi,
  canal: CanalCompteRendu,
  lienPossible: boolean,
): BarreCompteRendu {
  if (etape === 'question') return { mode: 'question' }
  const ouvrir = lienPossible ? libelleOuvrir(canal) : null
  return { mode: 'preparation', ouvrir, principal: ouvrir === null ? 'copier' : 'ouvrir' }
}
