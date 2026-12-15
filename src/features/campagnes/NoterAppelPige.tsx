import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixSegmente from '../../components/ChoixSegmente'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import Pastille from '../../components/Pastille'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { LONGUEUR_MAX_COMPTE_RENDU } from '../activites/activites'
import { changerAccordAppel, enregistrerAppelSansAccord } from '../contacts/consentement'
import type { Contact } from '../contacts/contacts'
import GroupePastilles from '../saisie/GroupePastilles'
import {
  noterAppelPige,
  rappelPropose,
  reponseClose,
  REPONSES_PIGE,
  type AnnoncePige,
  type ReponsePige,
} from './campagnes'
import {
  ACCORDS_DEMARCHAGE,
  accordDuVendeur,
  LONGUEUR_MAX_MOTIF_PIGE,
  preparerAppelPige,
  preuveAccordPige,
  type AccordDemarchage,
} from './liste-pige'

type Props = {
  annonce: AnnoncePige
  /** La fiche du vendeur ; sans elle, pas d'appel. */
  vendeur: Contact | null
  /** Le titre de l'annonce, repris dans la preuve d'un accord donné au téléphone. */
  titre: string
  /** Un motif a déjà été noté aujourd'hui (« Appeler quand même… » de la carte Vendeur). */
  motifDuJour: boolean
  onNote: (annonce: AnnoncePige, vendeur: Contact) => void
}

/**
 * « Noter l'appel » sur la fiche d'une annonce (étape H.14, maquette r08) : l'accord pour le
 * démarchage (Oui, Non, Pas demandé), le motif, **obligatoire sans accord préalable**, la
 * réponse, la date de rappel proposée et une note. Enregistrer note l'accord sur la fiche du
 * vendeur s'il change, le motif (appel sans accord), puis l'appel ; la base refuse toujours un
 * appel sans accord ni motif du jour (`pige_noter_appel`), et l'écran le dit avant elle.
 */
export default function NoterAppelPige({ annonce, vendeur, titre, motifDuJour, onNote }: Props) {
  if (vendeur === null) {
    return (
      <Carte titre="Noter l’appel">
        <p className="text-base text-encre-douce">
          Pour noter un appel, liez d’abord la fiche du vendeur : elle porte son téléphone et son
          accord pour être appelé.
        </p>
      </Carte>
    )
  }
  if (vendeur.opposition_demarchage) {
    return (
      <Carte titre="Noter l’appel">
        <Message genre="erreur">
          Appel refusé : ce vendeur s’oppose au démarchage. La pige ne peut pas l’appeler ; vous
          pouvez seulement lui écrire s’il vous a sollicité.
        </Message>
      </Carte>
    )
  }
  return (
    <Formulaire
      key={`${vendeur.id}-${annonce.appels}`}
      annonce={annonce}
      vendeur={vendeur}
      titre={titre}
      motifDuJour={motifDuJour}
      onNote={onNote}
    />
  )
}

function Formulaire({
  annonce,
  vendeur,
  titre,
  motifDuJour,
  onNote,
}: Omit<Props, 'vendeur'> & { vendeur: Contact }) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const accordAvant = accordDuVendeur(vendeur)
  const [accord, setAccord] = useState<AccordDemarchage>(accordAvant)
  const [motif, setMotif] = useState('')
  const [reponse, setReponse] = useState<ReponsePige | ''>('')
  const [rappel, setRappel] = useState('')
  const [note, setNote] = useState('')
  const [erreurs, setErreurs] = useState<Partial<Record<string, string>>>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const motifExige = accordAvant !== 'oui' && !motifDuJour

  function choisir(suite: ReponsePige) {
    setReponse(suite)
    setRappel(rappelPropose(suite, aujourdhui))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerAppelPige(
      vendeur,
      { accord, motif, reponse, rappelLe: rappel, note },
      aujourdhui,
      motifDuJour,
    )
    if (!preparation.ok) {
      setErreurs(preparation.erreurs)
      setErreur(preparation.erreurs.appel ?? null)
      return
    }
    setErreurs({})
    setErreur(null)
    setEnvoi(true)
    const client = exigerSupabase()
    let fiche = vendeur
    if (preparation.nouvelAccord !== null) {
      const accordNote = await changerAccordAppel(
        client,
        vendeur.id,
        preparation.nouvelAccord,
        aujourdhui,
        preuveAccordPige(titre, aujourdhui),
      )
      if (!accordNote.ok) {
        setEnvoi(false)
        setErreur(`L’accord n’a pas pu être noté. ${accordNote.erreur.message}`)
        return
      }
      fiche = accordNote.donnees
    }
    if (preparation.motif !== null) {
      const motifNote = await enregistrerAppelSansAccord(client, {
        contactId: vendeur.id,
        telephone: vendeur.telephones[0] ?? '',
        motif: 'autre',
        detail: preparation.motif,
      })
      if (!motifNote.ok) {
        setEnvoi(false)
        setErreur(
          `Le motif n’a pas pu être noté : l’appel n’est pas enregistré. ${motifNote.erreur.message}`,
        )
        return
      }
    }
    const resultat = await noterAppelPige(client, {
      annonceId: annonce.id,
      reponse: preparation.reponse,
      rappelLe: preparation.rappelLe,
      compteRendu: preparation.note,
    })
    setEnvoi(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', 'Appel noté')
    onNote(resultat.donnees, fiche)
  }

  return (
    <Carte titre="Noter l’appel">
      <form className="flex flex-col gap-5" onSubmit={(e) => void enregistrer(e)} noValidate>
        {erreur !== null && <Message genre="erreur">{erreur}</Message>}
        <ChoixSegmente
          libelle="Accord pour le démarchage"
          options={ACCORDS_DEMARCHAGE}
          valeur={accord}
          onChange={setAccord}
        />
        {accordAvant !== 'oui' && (
          <ChampSaisie
            libelle={
              motifExige ? 'Motif, obligatoire sans accord' : 'Motif (déjà noté aujourd’hui)'
            }
            value={motif}
            maxLength={LONGUEUR_MAX_MOTIF_PIGE}
            onChange={(e) => setMotif(e.target.value)}
            placeholder="Ex. : il a demandé à être rappelé"
            erreur={erreurs.motif}
            aide={
              motifExige
                ? accord === 'oui'
                  ? 'À noter aujourd’hui, sinon l’appel est refusé. L’accord vaudra pour les appels suivants.'
                  : 'À noter aujourd’hui, sinon l’appel est refusé.'
                : 'Un motif a été noté avant l’appel : celui-ci est facultatif.'
            }
          />
        )}
        <GroupePastilles legende="Réponse">
          {REPONSES_PIGE.map((r) => (
            <Pastille
              key={r.valeur}
              choisie={reponse === r.valeur}
              onClick={() => choisir(r.valeur)}
            >
              {r.libelle}
            </Pastille>
          ))}
        </GroupePastilles>
        {erreurs.reponse !== undefined && (
          <p className="-mt-3 text-sm text-danger">{erreurs.reponse}</p>
        )}
        {reponse !== '' && !reponseClose(reponse) && (
          <ChampSaisie
            libelle="Rappeler le"
            type="date"
            min={aujourdhui}
            value={rappel}
            onChange={(e) => setRappel(e.target.value)}
            erreur={erreurs.rappelLe}
            aide={
              reponse === 'rendez_vous'
                ? 'Facultatif : le rendez-vous se planifie dans l’agenda.'
                : 'Vide : aucun rappel prévu.'
            }
          />
        )}
        <ChampTexteLong
          libelle="Note"
          rows={3}
          maxLength={LONGUEUR_MAX_COMPTE_RENDU}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ce qui a été dit, le délai du projet"
          aide="Facultative. Elle rejoint le journal du vendeur."
        />
        <div className="flex">
          <Bouton type="submit" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer l’appel'}
          </Bouton>
        </div>
      </form>
    </Carte>
  )
}
