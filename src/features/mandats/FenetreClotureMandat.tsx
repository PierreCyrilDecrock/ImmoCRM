import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { cloturerMandat } from './mandats'
import {
  dateClotureProposee,
  erreurDateCloture,
  FINS_MANDAT,
  type EtatTermine,
  type Mandat,
} from './regles-mandat'

type Props = { mandat: Mandat; onFermer: () => void; onFait: () => void }

/** Clôturer un mandat : vendu, expiré ou résilié, à une date. Le bien suit. */
export default function FenetreClotureMandat({ mandat, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [fin, setFin] = useState<EtatTermine | null>(null)
  const [date, setDate] = useState(aujourdhui)
  const [erreurs, setErreurs] = useState<{ fin?: string; date?: string }>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function choisir(valeur: EtatTermine) {
    setFin(valeur)
    setDate(dateClotureProposee(valeur, mandat, aujourdhui))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const erreurDate = erreurDateCloture(date, mandat, aujourdhui)
    const suivantes = {
      ...(fin === null ? { fin: 'Choisissez comment le mandat se termine.' } : {}),
      ...(erreurDate === null ? {} : { date: erreurDate }),
    }
    setErreurs(suivantes)
    if (fin === null || erreurDate !== null) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await cloturerMandat(exigerSupabase(), mandat.id, fin, date)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', fin === 'vendu' ? 'Mandat clôturé : le bien est vendu' : 'Mandat clôturé')
    onFait()
  }

  const choisie = FINS_MANDAT.find((option) => option.valeur === fin)

  return (
    <FenetreModale
      ouverte
      titre="Clôturer le mandat"
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="cloture-mandat" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Clôturer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="cloture-mandat"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium text-encre">Comment se termine-t-il ?</legend>
          <div className="flex flex-wrap gap-2">
            {FINS_MANDAT.map((option) => (
              <Pastille
                key={option.valeur}
                choisie={fin === option.valeur}
                onClick={() => choisir(option.valeur)}
              >
                {option.libelle}
              </Pastille>
            ))}
          </div>
          {choisie !== undefined && <p className="text-sm text-encre-douce">{choisie.aide}</p>}
          {erreurs.fin !== undefined && <p className="text-sm text-danger">{erreurs.fin}</p>}
        </fieldset>
        <ChampSaisie
          libelle="Le"
          type="date"
          max={aujourdhui}
          value={date}
          onChange={(evenement) => setDate(evenement.target.value)}
          erreur={erreurs.date}
        />
        <p className="text-sm text-encre-douce">
          Un mandat clôturé reste consultable dans « Mandats », onglet « Terminés ».
        </p>
      </form>
    </FenetreModale>
  )
}
