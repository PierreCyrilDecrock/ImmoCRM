import { formaterDateCourte, formaterMoisAnnee } from '../../lib/dates'
import type { CritereSortie } from '../../lib/etapes'
import { formaterPrix } from '../../lib/nombres'
import type { EcheanceVente } from './echeancier'
import {
  finRetractationAcquereur,
  montantAttendu,
  type EtapeTransaction,
  type Transaction,
} from './regles-transaction'

/**
 * La fiche de la vente (étape H.13, maquette p05) : ses onglets, la liste « Pour passer à … »
 * sous la frise et le résumé des honoraires. Fonctions pures, testées. Les règles de passage
 * restent celles de `regles-transaction.ts` et de la base : les critères les disent, ils
 * n'en ajoutent pas.
 */

export type OngletVente = 'echeancier' | 'pieces' | 'parties' | 'honoraires' | 'activite'

export const ONGLETS_VENTE: readonly OngletVente[] = [
  'echeancier',
  'pieces',
  'parties',
  'honoraires',
  'activite',
]

export const LIBELLES_ONGLETS_VENTE: Record<OngletVente, string> = {
  echeancier: 'Échéancier',
  pieces: 'Pièces du dossier',
  parties: 'Parties et notaires',
  honoraires: 'Honoraires',
  activite: 'Activité',
}

type PourCriteres = Pick<
  Transaction,
  | 'offre_acceptee_le'
  | 'compromis_le'
  | 'notification_le'
  | 'sans_pret'
  | 'accord_pret_le'
  | 'acte_le'
  | 'honoraires_encaisses_le'
>

/**
 * Ce qu'il faut pour passer à l'étape `suivante`, en liste (« Pour passer à Financement : ✓
 * Compromis signé le 5 déc. ✓ Rétractation finie le 15 déc. ○ Dossier de prêt déposé »).
 * Le dépôt du dossier de prêt n'apparaît que si l'échéancier en a une échéance : il dit où en
 * est le dossier, la base ne l'exige pas. `null` (fin de la vente) : la liste des encaissements.
 */
export function criteresPassageVente(
  transaction: PourCriteres,
  suivante: EtapeTransaction | null,
  echeances: readonly Pick<EcheanceVente, 'nature' | 'faite_le' | 'archived_at'>[],
  aujourdhui: string,
): CritereSortie[] {
  const date = (texte: string, jour: string | null) =>
    jour === null ? texte : `${texte} le ${formaterDateCourte(jour, aujourdhui)}`
  const compromis: CritereSortie = {
    libelle: date('Compromis signé', transaction.compromis_le),
    acquis: transaction.compromis_le !== null,
  }
  switch (suivante) {
    case 'offre_acceptee':
      return []
    case 'compromis':
      return [
        { libelle: date('Offre acceptée', transaction.offre_acceptee_le), acquis: true },
        compromis,
      ]
    case 'financement': {
      const fin = finRetractationAcquereur(transaction)
      const purgee = fin !== null && aujourdhui > fin
      const criteres: CritereSortie[] = [
        compromis,
        {
          libelle:
            fin === null
              ? 'Rétractation finie'
              : purgee
                ? `Rétractation finie le ${formaterDateCourte(fin, aujourdhui)}`
                : `Rétractation jusqu’au ${formaterDateCourte(fin, aujourdhui)} inclus`,
          acquis: purgee,
        },
      ]
      const depot = echeances.find(
        (echeance) => echeance.archived_at === null && echeance.nature === 'depot_pret',
      )
      if (!transaction.sans_pret && depot !== undefined) {
        criteres.push({ libelle: 'Dossier de prêt déposé', acquis: depot.faite_le !== null })
      }
      return criteres
    }
    case 'acte':
      return [
        transaction.sans_pret
          ? { libelle: 'Achat sans prêt', acquis: true }
          : {
              libelle: date('Accord de prêt', transaction.accord_pret_le),
              acquis: transaction.accord_pret_le !== null,
            },
      ]
    case 'honoraires':
      return [
        { libelle: date('Acte signé', transaction.acte_le), acquis: transaction.acte_le !== null },
      ]
    case null:
      return [
        { libelle: date('Acte signé', transaction.acte_le), acquis: transaction.acte_le !== null },
        {
          libelle: date('Honoraires encaissés', transaction.honoraires_encaisses_le),
          acquis: transaction.honoraires_encaisses_le !== null,
        },
      ]
  }
}

/** Les honoraires de l'onglet et de la carte de l'échéancier, en lignes nommées. */
export type ResumeHonorairesVente = {
  /** « 10 750 € · votre part 7 525 € », « À préciser ». */
  prevus: string
  /** « mars 2027 », « Date à préciser », ou l'encaissement fait (« 7 525 € le 12 mars 2027 »). */
  encaissement: { nom: string; valeur: string }
  /** L'écart entre l'encaissé et l'attendu (« −500 € par rapport au prévu »), s'il y en a un. */
  ecart: string | null
}

export function resumeHonorairesVente(
  transaction: Pick<
    Transaction,
    | 'etat'
    | 'honoraires_prevus'
    | 'honoraires_part'
    | 'honoraires_encaisses'
    | 'honoraires_encaisses_le'
    | 'honoraires_encaissement_prevu_le'
    | 'acte_prevu_le'
    | 'acte_le'
  >,
  aujourdhui: string,
): ResumeHonorairesVente {
  const { honoraires_prevus: prevus, honoraires_part: part } = transaction
  const morceaux = [
    prevus === null ? null : formaterPrix(prevus),
    part === null ? null : `votre part ${formaterPrix(part)}`,
  ].filter((morceau) => morceau !== null)
  const texte = morceaux.length === 0 ? 'À préciser' : morceaux.join(' · ')
  const attendu = montantAttendu(transaction)
  if (transaction.honoraires_encaisses_le !== null) {
    const recu = transaction.honoraires_encaisses ?? attendu
    const ecart = recu === null || attendu === null ? 0 : recu - attendu
    return {
      prevus: texte.charAt(0).toLocaleUpperCase('fr') + texte.slice(1),
      encaissement: {
        nom: 'Encaissés',
        valeur: `${recu === null ? 'Montant non noté' : formaterPrix(recu)} le ${formaterDateCourte(transaction.honoraires_encaisses_le, aujourdhui)}`,
      },
      ecart:
        ecart === 0
          ? null
          : `${ecart > 0 ? '+' : '−'}${formaterPrix(Math.abs(ecart))} par rapport au prévu`,
    }
  }
  const prevuLe =
    transaction.honoraires_encaissement_prevu_le ?? transaction.acte_le ?? transaction.acte_prevu_le
  return {
    prevus: texte.charAt(0).toLocaleUpperCase('fr') + texte.slice(1),
    encaissement: {
      nom: 'Encaissement prévu',
      valeur:
        transaction.etat === 'annulee'
          ? 'Rien à encaisser (vente annulée)'
          : prevuLe === null
            ? 'Date à préciser'
            : formaterMoisAnnee(prevuLe),
    },
    ecart: null,
  }
}
