import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { enregistrerVigilance } from './dossier'
import {
  LONGUEURS_MAX_ECHEANCIER,
  preparerVigilance,
  type BrouillonVigilance,
  type ErreursVigilance,
} from './echeancier'
import type { Transaction } from './regles-transaction'

type Props = { transaction: Transaction; onFermer: () => void; onFait: () => void }

/**
 * La case « vigilance sur l'origine des fonds effectuée » (lutte contre le blanchiment), avec
 * sa date et une note : ce qui a été vérifié. Le CRM n'en juge pas : il garde la trace.
 */
export default function FenetreVigilance({ transaction, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonVigilance>({
    faite: true,
    le: transaction.vigilance_fonds_le ?? aujourdhui,
    note: transaction.vigilance_fonds_note,
  })
  const [erreurs, setErreurs] = useState<ErreursVigilance>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  const changer = <C extends keyof BrouillonVigilance>(cle: C, valeur: BrouillonVigilance[C]) =>
    setSaisie((avant) => ({ ...avant, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const prepare = preparerVigilance(saisie, aujourdhui)
    if (!prepare.ok) {
      setErreurs(prepare.erreurs)
      return
    }
    setErreurs({})
    setEnvoi(true)
    setEchec(null)
    const resultat = await enregistrerVigilance(exigerSupabase(), transaction.id, prepare.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier(
      'succes',
      prepare.valeurs.vigilance_fonds_le === null
        ? 'Vigilance sur les fonds décochée'
        : 'Vigilance sur l’origine des fonds notée',
    )
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre="Origine des fonds"
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="vigilance" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="vigilance"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <p className="text-sm text-encre-douce">
          Lutte contre le blanchiment : identifiez les parties et interrogez l’acquéreur sur la
          provenance de son apport. Notez ce que vous avez vérifié.
        </p>
        <label className="flex min-h-11 items-center gap-3 text-base text-encre">
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={saisie.faite}
            onChange={(evenement) => changer('faite', evenement.target.checked)}
          />
          Vigilance sur l’origine des fonds effectuée
        </label>
        {saisie.faite && (
          <ChampSaisie
            libelle="Le"
            type="date"
            max={aujourdhui}
            value={saisie.le}
            onChange={(evenement) => changer('le', evenement.target.value)}
            erreur={erreurs.le}
          />
        )}
        <ChampTexteLong
          libelle="Note"
          rows={3}
          value={saisie.note}
          maxLength={LONGUEURS_MAX_ECHEANCIER.noteVigilance}
          placeholder="Apport issu d’une épargne, relevé vu le…"
          onChange={(evenement) => changer('note', evenement.target.value)}
          erreur={erreurs.note}
        />
      </form>
    </FenetreModale>
  )
}
