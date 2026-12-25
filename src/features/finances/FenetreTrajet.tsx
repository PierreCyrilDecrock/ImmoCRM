import { useEffect, useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Interrupteur from '../../components/Interrupteur'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, estDateValide } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import GroupePastilles from '../saisie/GroupePastilles'
import {
  MOTIF_MAX,
  brouillonTrajet,
  creerTrajet,
  modifierTrajet,
  motifDuRendezVous,
  preparerTrajet,
  rendezVousDuJour,
  retirerTrajet,
  type BrouillonTrajet,
  type ErreursTrajet,
  type RendezVousTrajet,
  type Trajet,
} from './trajets'

type Props = {
  /** Le trajet à modifier ; absent : un nouveau trajet. */
  trajet?: Trajet
  onFermer: () => void
  onFait: () => void
}

/**
 * Saisie d'un trajet (étape 4.4) : date, motif, distance (aller et retour par défaut), et
 * le rendez-vous du jour qui l'a motivé, en un geste : choisir le rendez-vous écrit le motif.
 */
export default function FenetreTrajet({ trajet, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonTrajet>(() => brouillonTrajet(aujourdhui, trajet))
  const [erreurs, setErreurs] = useState<ErreursTrajet>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [confirmerRetrait, setConfirmerRetrait] = useState(false)
  const [rendezVous, setRendezVous] = useState<{ jour: string; liste: RendezVousTrajet[] }>({
    jour: '',
    liste: [],
  })
  const changer = <C extends keyof BrouillonTrajet>(cle: C, valeur: BrouillonTrajet[C]) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  // Les rendez-vous du jour choisi, relus quand la date change.
  const jour = saisie.le
  useEffect(() => {
    if (!estDateValide(jour)) return
    let actif = true
    void rendezVousDuJour(exigerSupabase(), jour).then((resultat) => {
      if (actif) setRendezVous({ jour, liste: resultat.ok ? resultat.donnees : [] })
    })
    return () => {
      actif = false
    }
  }, [jour])
  const proposes = rendezVous.jour === jour ? rendezVous.liste : []

  function choisirRendezVous(choix: RendezVousTrajet) {
    if (saisie.tacheId === choix.id) {
      changer('tacheId', null)
      return
    }
    setSaisie((actuelle) => ({
      ...actuelle,
      tacheId: choix.id,
      motif: actuelle.motif.trim() === '' ? motifDuRendezVous(choix) : actuelle.motif,
    }))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerTrajet(saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    // Un rendez-vous d'un autre jour ne reste pas lié quand la date a changé.
    const valeurs = {
      ...preparation.valeurs,
      tache_id:
        preparation.valeurs.tache_id !== null &&
        (proposes.some((r) => r.id === preparation.valeurs.tache_id) ||
          preparation.valeurs.tache_id === trajet?.tache_id)
          ? preparation.valeurs.tache_id
          : null,
    }
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat =
      trajet === undefined
        ? await creerTrajet(client, valeurs)
        : await modifierTrajet(client, trajet.id, valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', trajet === undefined ? 'Trajet enregistré' : 'Trajet modifié')
    onFait()
    onFermer()
  }

  async function retirer() {
    if (trajet === undefined) return
    setEnvoi(true)
    const resultat = await retirerTrajet(exigerSupabase(), trajet.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`Le trajet n'a pas pu être retiré. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Trajet retiré')
    onFait()
    onFermer()
  }

  return (
    <FenetreModale
      ouverte
      titre={trajet === undefined ? 'Nouveau trajet' : 'Trajet'}
      onFermer={onFermer}
      pied={
        confirmerRetrait ? (
          <>
            <Bouton variante="danger" pleineLargeur disabled={envoi} onClick={() => void retirer()}>
              Retirer le trajet
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setConfirmerRetrait(false)}>
              Garder
            </Bouton>
          </>
        ) : (
          <>
            <Bouton type="submit" form="trajet" pleineLargeur disabled={envoi}>
              {envoi ? 'Enregistrement…' : 'Enregistrer'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
              Annuler
            </Bouton>
          </>
        )
      }
    >
      <form
        id="trajet"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {confirmerRetrait && (
          <Message genre="info">
            Le trajet sort des listes et des totaux. Il reste dans l’export complet des Réglages.
          </Message>
        )}
        <ChampSaisie
          libelle="Date"
          type="date"
          max={aujourdhui}
          value={saisie.le}
          onChange={(evenement) => changer('le', evenement.target.value)}
          erreur={erreurs.le}
        />
        {proposes.length > 0 && (
          <GroupePastilles legende="Rendez-vous de ce jour (facultatif)">
            {proposes.map((choix) => (
              <Pastille
                key={choix.id}
                choisie={saisie.tacheId === choix.id}
                onClick={() => choisirRendezVous(choix)}
              >
                {choix.heure === null ? '' : `${choix.heure.slice(0, 5).replace(':', ' h ')} · `}
                {choix.titre}
              </Pastille>
            ))}
          </GroupePastilles>
        )}
        <ChampSaisie
          libelle="Motif"
          autoComplete="off"
          maxLength={MOTIF_MAX}
          placeholder="Estimation, visite, signature…"
          value={saisie.motif}
          onChange={(evenement) => changer('motif', evenement.target.value)}
          erreur={erreurs.motif}
        />
        <ChampSaisie
          libelle="Distance (km)"
          inputMode="decimal"
          autoComplete="off"
          value={saisie.distance}
          onChange={(evenement) => changer('distance', evenement.target.value)}
          erreur={erreurs.distance}
          aide={
            saisie.allerRetour
              ? 'Distance d’un aller : elle sera doublée pour le retour.'
              : 'Distance totale parcourue.'
          }
        />
        <Interrupteur
          libelle="Aller et retour"
          actif={saisie.allerRetour}
          onChange={(actif) => changer('allerRetour', actif)}
        />
        {trajet !== undefined && !confirmerRetrait && (
          <Bouton variante="sobre" icone="archiver" onClick={() => setConfirmerRetrait(true)}>
            Retirer ce trajet…
          </Bouton>
        )}
      </form>
    </FenetreModale>
  )
}
