import { useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Icone from '../../components/Icone'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterDate } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { modifierPiece } from './dossier'
import { avancementPieces, identitesManquantes, type PieceVente } from './echeancier'
import type { Transaction } from './regles-transaction'

type Props = {
  transaction: Transaction
  pieces: readonly PieceVente[]
  aujourdhui: string
  modifiable: boolean
  onOuvrir: (piece: PieceVente) => void
  onAjouter: () => void
  onVigilance: () => void
  /** Une pièce a été cochée ou décochée : relire le dossier. */
  onChange: () => void
}

/**
 * Checklist des pièces du dossier (étape 2.4), proposée par la base selon le type de bien
 * (ancien, neuf, viager, commerce, terrain, copropriété) et modifiable : cocher une pièce la
 * note reçue aujourd'hui ; toucher son nom ouvre la pièce (date de réception, note, retrait).
 * En tête, la case « vigilance sur l'origine des fonds effectuée » (lutte contre le
 * blanchiment), avec sa date et sa note.
 */
export default function PiecesVente({
  transaction,
  pieces,
  aujourdhui,
  modifiable,
  onOuvrir,
  onAjouter,
  onVigilance,
  onChange,
}: Props) {
  const { notifier } = useNotifications()
  const [enCours, setEnCours] = useState<string | null>(null)
  const { recues, total } = avancementPieces(pieces)
  const identites = identitesManquantes(pieces)
  const vigilance = transaction.vigilance_fonds_le

  async function basculer(piece: PieceVente, recue: boolean) {
    setEnCours(piece.id)
    const resultat = await modifierPiece(exigerSupabase(), piece.id, {
      recue_le: recue ? aujourdhui : null,
    })
    setEnCours(null)
    if (!resultat.ok) {
      notifier('erreur', `La pièce n’a pas été enregistrée. ${resultat.erreur.message}`)
      return
    }
    onChange()
  }

  return (
    <Carte titre={`Pièces du dossier (${recues}/${total})`}>
      <div className="mb-3 flex items-start gap-3 rounded-lg bg-creux p-3">
        <Icone
          nom={vigilance === null ? 'alerte' : 'succes'}
          className={`mt-0.5 size-5 shrink-0 ${vigilance === null ? 'text-alerte' : 'text-succes'}`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-encre">
            {vigilance === null
              ? 'Vigilance sur l’origine des fonds à faire'
              : `Vigilance sur l’origine des fonds effectuée le ${formaterDate(vigilance)}`}
          </p>
          {transaction.vigilance_fonds_note !== '' && (
            <p className="text-sm break-words whitespace-pre-wrap text-encre-douce">
              {transaction.vigilance_fonds_note}
            </p>
          )}
          {identites.length > 0 && (
            <p className="text-sm text-alerte">À recevoir : {identites.join(', ')}.</p>
          )}
          {modifiable && (
            <div className="mt-1">
              <Bouton variante="discret" onClick={onVigilance}>
                {vigilance === null ? 'Noter la vérification' : 'Modifier'}
              </Bouton>
            </div>
          )}
        </div>
      </div>

      {pieces.length === 0 ? (
        <p className="text-sm text-encre-douce">Aucune pièce dans la checklist.</p>
      ) : (
        <ul className="-mx-2 divide-y divide-bord">
          {pieces.map((piece) => (
            <li key={piece.id} className="flex items-start gap-1 px-2">
              <label className="flex size-11 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  className="size-5 accent-accent"
                  checked={piece.recue_le !== null}
                  disabled={!modifiable || enCours === piece.id}
                  onChange={(evenement) => void basculer(piece, evenement.target.checked)}
                />
                <span className="sr-only">Pièce reçue : {piece.libelle}</span>
              </label>
              <button
                type="button"
                disabled={!modifiable}
                onClick={() => onOuvrir(piece)}
                className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-1 py-1.5 text-left enabled:hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span
                  className={`block text-base break-words ${piece.recue_le === null ? 'text-encre' : 'text-encre-douce'}`}
                >
                  {piece.libelle}
                </span>
                {(piece.detail !== '' || piece.recue_le !== null) && (
                  <span className="block text-sm text-encre-douce">
                    {[
                      piece.recue_le === null ? null : `Reçue le ${formaterDate(piece.recue_le)}`,
                      piece.detail === '' ? null : piece.detail,
                    ]
                      .filter((morceau) => morceau !== null)
                      .join(' · ')}
                  </span>
                )}
                {piece.note !== '' && (
                  <span className="block text-sm break-words text-encre-douce">{piece.note}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {modifiable && (
        <div className="mt-3">
          <Bouton variante="secondaire" icone="ajouter" onClick={onAjouter}>
            Ajouter une pièce
          </Bouton>
        </div>
      )}
    </Carte>
  )
}
