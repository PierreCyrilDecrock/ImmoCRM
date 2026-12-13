import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import Pastille from '../../components/Pastille'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { LONGUEUR_MAX_COMPTE_RENDU } from '../activites/activites'
import GroupePastilles from '../saisie/GroupePastilles'
import {
  noterAppelPige,
  rappelPropose,
  reponseClose,
  REPONSES_PIGE,
  type AnnoncePige,
  type ReponsePige,
} from './campagnes'

type Props = {
  ouverte: boolean
  onFermer: () => void
  annonce: AnnoncePige
  onNote: (annonce: AnnoncePige) => void
}

/**
 * Noter un appel sur une annonce : la réponse obtenue (d'un toucher), la date de rappel
 * (proposée selon la réponse) et un compte rendu. L'appel rejoint le journal du vendeur ; la
 * base refuse s'il n'y a ni accord ni motif du jour, et le dit.
 */
export default function FenetreAppelPige({ ouverte, onFermer, annonce, onNote }: Props) {
  return (
    <FenetreModale ouverte={ouverte} titre="Noter l’appel" onFermer={onFermer}>
      <Contenu annonce={annonce} onAnnuler={onFermer} onNote={onNote} />
    </FenetreModale>
  )
}

function Contenu({
  annonce,
  onAnnuler,
  onNote,
}: {
  annonce: AnnoncePige
  onAnnuler: () => void
  onNote: (annonce: AnnoncePige) => void
}) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [reponse, setReponse] = useState<ReponsePige | ''>('')
  const [rappel, setRappel] = useState('')
  const [compteRendu, setCompteRendu] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function choisir(suite: ReponsePige) {
    setReponse(suite)
    setRappel(rappelPropose(suite, aujourdhui))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    if (reponse === '') {
      setErreur('Choisissez la réponse obtenue.')
      return
    }
    if (rappel !== '' && rappel < aujourdhui) {
      setErreur('La date de rappel ne peut pas être passée.')
      return
    }
    setErreur(null)
    setEnvoi(true)
    const resultat = await noterAppelPige(exigerSupabase(), {
      annonceId: annonce.id,
      reponse,
      rappelLe: rappel,
      compteRendu,
    })
    setEnvoi(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', 'Appel noté')
    onNote(resultat.donnees)
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void enregistrer(e)} noValidate>
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      <GroupePastilles legende="Réponse obtenue">
        {REPONSES_PIGE.map((r) => (
          <Pastille key={r.valeur} choisie={reponse === r.valeur} onClick={() => choisir(r.valeur)}>
            {r.libelle}
          </Pastille>
        ))}
      </GroupePastilles>
      {reponse !== '' && !reponseClose(reponse) && (
        <ChampSaisie
          libelle="Rappeler le"
          type="date"
          min={aujourdhui}
          value={rappel}
          onChange={(e) => setRappel(e.target.value)}
          aide={
            reponse === 'rendez_vous'
              ? 'Facultatif : le rendez-vous se planifie dans l’agenda.'
              : 'Vide : aucun rappel prévu.'
          }
        />
      )}
      <ChampTexteLong
        libelle="Compte rendu"
        rows={3}
        maxLength={LONGUEUR_MAX_COMPTE_RENDU}
        value={compteRendu}
        onChange={(e) => setCompteRendu(e.target.value)}
        placeholder="Ce qui a été dit, le délai du projet"
        aide="Facultatif. Il rejoint le journal du vendeur."
      />
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Bouton type="submit" disabled={envoi || reponse === ''}>
          {envoi ? 'Enregistrement…' : 'Noter l’appel'}
        </Bouton>
        <Bouton type="button" variante="secondaire" onClick={onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </form>
  )
}
