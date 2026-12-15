import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Icone from '../../components/Icone'
import { formaterDate } from '../../lib/dates'
import { identitesManquantes, type PieceVente } from './echeancier'
import type { Transaction } from './regles-transaction'

type Props = {
  transaction: Pick<Transaction, 'vigilance_fonds_le' | 'vigilance_fonds_note' | 'sans_pret'>
  pieces: readonly PieceVente[]
  modifiable: boolean
  onNoter: () => void
}

/**
 * La vigilance sur l'origine des fonds (lutte contre le blanchiment, étape 2.4), en carte à
 * côté de l'échéancier (étape H.13, maquette p05) : faite ou à faire, sa note, les pièces
 * d'identité qui manquent, et « Noter la vérification ». À vérifier avant l'acte.
 */
export default function CarteVigilance({ transaction, pieces, modifiable, onNoter }: Props) {
  const vigilance = transaction.vigilance_fonds_le
  const identites = identitesManquantes(pieces)
  return (
    <Carte titre="Vigilance sur l’origine des fonds">
      <div className="flex items-start gap-3">
        <Icone
          nom={vigilance === null ? 'alerte' : 'succes'}
          className={`mt-0.5 size-5 shrink-0 ${vigilance === null ? 'text-alerte' : 'text-succes'}`}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-base font-semibold text-encre">
            {vigilance === null
              ? 'À vérifier avant l’acte'
              : `Effectuée le ${formaterDate(vigilance)}`}
          </p>
          <p className="text-sm text-encre-douce">
            Apport personnel justifié{transaction.sans_pret ? '' : ', prêt bancaire'}, donation ou
            vente d’un autre bien : d’où vient l’argent de l’acquéreur&nbsp;?
          </p>
          {transaction.vigilance_fonds_note !== '' && (
            <p className="text-sm break-words whitespace-pre-wrap text-encre">
              {transaction.vigilance_fonds_note}
            </p>
          )}
          {identites.length > 0 && (
            <p className="text-sm text-alerte">À recevoir : {identites.join(', ')}.</p>
          )}
          {modifiable && (
            <div className="mt-1">
              <Bouton variante="secondaire" onClick={onNoter}>
                {vigilance === null ? 'Noter la vérification' : 'Modifier'}
              </Bouton>
            </div>
          )}
        </div>
      </div>
    </Carte>
  )
}
