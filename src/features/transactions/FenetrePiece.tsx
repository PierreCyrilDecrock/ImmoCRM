import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { ajouterPiece, modifierPiece, retirerPiece } from './dossier'
import {
  brouillonPiece,
  LONGUEURS_MAX_ECHEANCIER,
  preparerPiece,
  type BrouillonPiece,
  type ErreursPiece,
  type PieceVente,
} from './echeancier'

type Props = {
  transactionId: string
  /** La pièce à modifier ; `null` : nouvelle pièce, placée au rang `rang`. */
  piece: PieceVente | null
  rang: number
  onFermer: () => void
  onFait: () => void
}

/** Une pièce de la checklist du dossier : son nom, sa réception (avec la date), une note. */
export default function FenetrePiece({ transactionId, piece, rang, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonPiece>(() => brouillonPiece(piece, aujourdhui))
  const [erreurs, setErreurs] = useState<ErreursPiece>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const nouvelle = piece === null

  const changer = <C extends keyof BrouillonPiece>(cle: C, valeur: BrouillonPiece[C]) =>
    setSaisie((avant) => ({ ...avant, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const prepare = preparerPiece(saisie, aujourdhui)
    if (!prepare.ok) {
      setErreurs(prepare.erreurs)
      return
    }
    setErreurs({})
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat = nouvelle
      ? await ajouterPiece(client, transactionId, rang, prepare.valeurs)
      : await modifierPiece(client, piece.id, prepare.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', nouvelle ? 'Pièce ajoutée à la checklist' : 'Pièce enregistrée')
    onFait()
  }

  async function retirer() {
    if (piece === null) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await retirerPiece(exigerSupabase(), piece.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`Le retrait a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Pièce retirée de la checklist')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={nouvelle ? 'Nouvelle pièce' : 'Pièce du dossier'}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="piece" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="piece"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {piece !== null && piece.detail !== '' && (
          <p className="text-sm text-encre-douce">{piece.detail}</p>
        )}
        <ChampSaisie
          libelle="Pièce"
          value={saisie.libelle}
          maxLength={LONGUEURS_MAX_ECHEANCIER.libelle}
          onChange={(evenement) => changer('libelle', evenement.target.value)}
          erreur={erreurs.libelle}
          autoFocus={nouvelle}
        />
        <label className="flex min-h-11 items-center gap-3 text-base text-encre">
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={saisie.recue}
            onChange={(evenement) => changer('recue', evenement.target.checked)}
          />
          Reçue
        </label>
        {saisie.recue && (
          <ChampSaisie
            libelle="Reçue le"
            type="date"
            max={aujourdhui}
            value={saisie.recueLe}
            onChange={(evenement) => changer('recueLe', evenement.target.value)}
            erreur={erreurs.recueLe}
          />
        )}
        <ChampTexteLong
          libelle="Note"
          rows={2}
          value={saisie.note}
          maxLength={LONGUEURS_MAX_ECHEANCIER.notePiece}
          onChange={(evenement) => changer('note', evenement.target.value)}
          erreur={erreurs.note}
        />
        {!nouvelle && (
          <div>
            <Bouton
              variante="sobre"
              icone="supprimer"
              disabled={envoi}
              onClick={() => void retirer()}
            >
              Retirer de la checklist
            </Bouton>
          </div>
        )}
      </form>
    </FenetreModale>
  )
}
