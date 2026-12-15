import TableauPipeline from '../../components/TableauPipeline'
import { totalColonne } from '../projets/carte-pipeline'
import CarteTransaction from './CarteTransaction'
import {
  estEtapeTransaction,
  ETAPES_TRANSACTION,
  grouperParEtapeTransaction,
  type EtapeTransaction,
} from './regles-transaction'
import type { CelluleEcheance } from './liste-ventes'
import type { TransactionAffichee } from './transactions'

type Props = {
  transactions: readonly TransactionAffichee[]
  aujourdhui: string
  /** La prochaine échéance de chaque vente, d'après son échéancier (page Ventes). */
  echeanceDe?: (affichee: TransactionAffichee) => CelluleEcheance | null
  onDeposer: (affichee: TransactionAffichee, cible: EtapeTransaction) => void
  enCours: string | null
}

/** Le pipeline transaction : une colonne par étape (liste groupée sur téléphone). */
export default function TableauPipelineTransaction({
  transactions,
  aujourdhui,
  echeanceDe,
  onDeposer,
  enCours,
}: Props) {
  const colonnes = grouperParEtapeTransaction(transactions).map(
    ({ etape, transactions: dansEtape }) => {
      const { libelle, critere } = ETAPES_TRANSACTION.find((e) => e.valeur === etape) ?? {
        libelle: etape,
        critere: '',
      }
      // Sur ordinateur, sous le titre : « 2 · 18 k€ », la somme des honoraires prévus.
      const total = totalColonne(
        dansEtape.map((affichee) => affichee.transaction.honoraires_prevus),
      )
      return { etape, libelle, critere, total, projets: dansEtape }
    },
  )
  return (
    <TableauPipeline
      colonnes={colonnes}
      cle={(affichee) => affichee.id}
      etapeDe={(affichee) => affichee.transaction.etape as EtapeTransaction}
      estEtape={estEtapeTransaction}
      nomGlisse={(affichee) => affichee.bien?.adresse ?? 'Transaction'}
      carte={(affichee, options) => (
        <CarteTransaction
          affichee={affichee}
          aujourdhui={aujourdhui}
          {...(echeanceDe === undefined ? {} : { echeance: echeanceDe(affichee) })}
          {...options}
        />
      )}
      onDeposer={onDeposer}
      enCours={enCours}
    />
  )
}
