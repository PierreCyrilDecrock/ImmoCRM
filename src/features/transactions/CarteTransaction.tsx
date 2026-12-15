import type { PointerEvent } from 'react'
import CartePipeline from '../../components/CartePipeline'
import { jourEnMots } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { nomComplet } from '../contacts/contacts'
import { adresseCourte } from '../projets/carte-pipeline'
import { ancienneteEtape } from '../projets/pipeline-vendeur'
import {
  ligneEcheance,
  prochaineEcheance,
  resumeHonorairesTransaction,
  resumeParties,
} from './regles-transaction'
import type { CelluleEcheance } from './liste-ventes'
import type { TransactionAffichee } from './transactions'

type Props = {
  affichee: TransactionAffichee
  aujourdhui: string
  /**
   * La prochaine échéance d'après l'échéancier (page Ventes, étape H.13) ; absente, celle
   * que disent les dates de la vente.
   */
  echeance?: CelluleEcheance | null
  /** Fourni sur tablette et ordinateur : la poignée permet de glisser la carte. */
  onSaisir?: (evenement: PointerEvent<HTMLButtonElement>) => void
  estompee?: boolean
}

/**
 * Carte d'une transaction : le bien en titre, les parties dessous (« Vendeur → Acquéreur »),
 * le prix de vente, les honoraires (et la part qui revient au mandataire), l'ancienneté dans
 * l'étape et la prochaine échéance, en rouge une fois dépassée.
 */
export default function CarteTransaction({
  affichee,
  aujourdhui,
  echeance,
  onSaisir,
  estompee = false,
}: Props) {
  const { transaction, bien, vendeur, acquereur, coAcquereur } = affichee
  const nom = (contact: Parameters<typeof nomComplet>[0] | null) =>
    contact === null ? null : nomComplet(contact)
  return (
    <CartePipeline
      vers={`/ventes/${transaction.id}`}
      titre={bien === null ? 'Bien introuvable' : adresseCourte(bien)}
      sousTitre={resumeParties(nom(vendeur), nom(acquereur), nom(coAcquereur))}
      valeur={{ texte: formaterPrix(transaction.prix_vente), connue: true }}
      details={[resumeHonorairesTransaction(transaction)]}
      // Un dossier reste souvent plus d'un mois au financement : l'ancienneté ne s'allume pas ;
      // c'est l'échéance dépassée qui alerte.
      etape={{ texte: ancienneteEtape(transaction.etape_le, aujourdhui), alerte: false }}
      action={
        echeance === undefined
          ? ligneEcheance(prochaineEcheance(transaction, aujourdhui), aujourdhui, jourEnMots)
          : { texte: echeance?.texte ?? '', alerte: echeance?.depassee ?? false }
      }
      onSaisir={onSaisir}
      estompee={estompee}
      etat={{ parcours: transaction.etape }}
      titreFiche={bien?.adresse}
    />
  )
}
