import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { useSession } from '../connexion/session-contexte'
import { adresseJustificatif } from '../finances/depenses'
import {
  TEXTE_MAX,
  brouillonFormation,
  creerFormation,
  joindreAttestation,
  modifierFormation,
  preparerFormation,
  retirerAttestation,
  retirerFormation,
  type BrouillonFormation,
  type ErreursFormation,
  type Formation,
} from './formations'

type Props = {
  /** La formation à modifier ; absente : une nouvelle formation. */
  formation?: Formation
  onFermer: () => void
  /** Après un enregistrement, une photo jointe ou retirée, une formation retirée. */
  onFait: () => void
}

/**
 * Saisie d'une formation suivie (étape 4.5) : date, intitulé, organisme, heures et, au choix,
 * la photo de l'attestation (compressée dans l'appareil, rangée dans l'espace privé
 * « justificatifs »). Ouverte sur une formation existante, la même fenêtre la modifie, montre
 * l'attestation, la remplace ou la retire, et retire la formation du compteur.
 */
export default function FenetreFormation({ formation, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const { session } = useSession()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonFormation>(() =>
    brouillonFormation(aujourdhui, formation),
  )
  const [choisie, setChoisie] = useState<{ fichier: File; apercu: string } | null>(null)
  const photo = choisie?.fichier ?? null
  const [erreurs, setErreurs] = useState<ErreursFormation>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [apercu, setApercu] = useState<string | null>(null)
  const [confirmerRetrait, setConfirmerRetrait] = useState(false)
  const champAppareil = useRef<HTMLInputElement>(null)
  const champGalerie = useRef<HTMLInputElement>(null)
  const changer = <C extends keyof BrouillonFormation>(cle: C, valeur: BrouillonFormation[C]) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  // L'attestation déjà enregistrée : une adresse temporaire, demandée à l'ouverture.
  // Retirée depuis la fenêtre, elle n'y est plus, sans attendre qu'on la rouvre.
  const [photoRetiree, setPhotoRetiree] = useState(false)
  const justificatif = photoRetiree ? null : (formation?.justificatif ?? null)
  useEffect(() => {
    if (justificatif === null) return
    let actif = true
    void adresseJustificatif(exigerSupabase(), justificatif).then((resultat) => {
      if (actif && resultat.ok) setApercu(resultat.donnees)
    })
    return () => {
      actif = false
    }
  }, [justificatif])

  const apercuNouvelle = choisie?.apercu ?? null
  useEffect(() => {
    if (apercuNouvelle === null) return
    return () => URL.revokeObjectURL(apercuNouvelle)
  }, [apercuNouvelle])

  function choisirPhoto(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0] ?? null
    evenement.target.value = ''
    if (fichier !== null) setChoisie({ fichier, apercu: URL.createObjectURL(fichier) })
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerFormation(saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    const userId = session?.user.id
    if (userId === undefined) {
      setEchec('Votre session a expiré : reconnectez-vous.')
      return
    }
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat =
      formation === undefined
        ? await creerFormation(client, preparation.valeurs)
        : await modifierFormation(client, formation.id, preparation.valeurs)
    if (!resultat.ok) {
      setEnvoi(false)
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    if (photo !== null) {
      const jointe = await joindreAttestation(client, {
        userId,
        formation: resultat.donnees,
        fichier: photo,
      })
      if (!jointe.ok) {
        setEnvoi(false)
        notifier('erreur', `Formation enregistrée, mais pas la photo. ${jointe.erreur.message}`)
        onFait()
        onFermer()
        return
      }
    }
    setEnvoi(false)
    notifier('succes', formation === undefined ? 'Formation enregistrée' : 'Formation modifiée')
    onFait()
    onFermer()
  }

  async function retirerPhoto() {
    if (formation === undefined) return
    setEnvoi(true)
    const resultat = await retirerAttestation(exigerSupabase(), formation)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La photo n'a pas pu être retirée. ${resultat.erreur.message}`)
      return
    }
    // La fenêtre reste ouverte : la saisie en cours n'est pas perdue.
    setPhotoRetiree(true)
    setApercu(null)
    notifier('succes', 'Photo retirée')
    onFait()
  }

  async function retirer() {
    if (formation === undefined) return
    setEnvoi(true)
    const resultat = await retirerFormation(exigerSupabase(), formation.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La formation n'a pas pu être retirée. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Formation retirée')
    onFait()
    onFermer()
  }

  const apercuAffiche = apercuNouvelle ?? apercu

  return (
    <FenetreModale
      ouverte
      titre={formation === undefined ? 'Nouvelle formation' : 'Formation'}
      onFermer={onFermer}
      pied={
        confirmerRetrait ? (
          <>
            <Bouton variante="danger" pleineLargeur disabled={envoi} onClick={() => void retirer()}>
              Retirer la formation
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setConfirmerRetrait(false)}>
              Garder
            </Bouton>
          </>
        ) : (
          <>
            <Bouton type="submit" form="formation" pleineLargeur disabled={envoi}>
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
        id="formation"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {confirmerRetrait && (
          <Message genre="info">
            La formation sort de la liste et du compteur. Elle reste dans l’export complet des
            Réglages.
          </Message>
        )}
        <ChampSaisie
          libelle="Intitulé"
          autoComplete="off"
          autoFocus={formation === undefined}
          maxLength={TEXTE_MAX}
          placeholder="Exemple : Déontologie et loi Hoguet"
          value={saisie.intitule}
          onChange={(evenement) => changer('intitule', evenement.target.value)}
          erreur={erreurs.intitule}
        />
        <div className="grid grid-cols-2 gap-3">
          <ChampSaisie
            libelle="Heures"
            inputMode="decimal"
            autoComplete="off"
            placeholder="7"
            value={saisie.heures}
            onChange={(evenement) => changer('heures', evenement.target.value)}
            erreur={erreurs.heures}
          />
          <ChampSaisie
            libelle="Date"
            type="date"
            max={aujourdhui}
            value={saisie.le}
            onChange={(evenement) => changer('le', evenement.target.value)}
            erreur={erreurs.le}
          />
        </div>
        <ChampSaisie
          libelle="Organisme (facultatif)"
          autoComplete="off"
          maxLength={TEXTE_MAX}
          value={saisie.organisme}
          onChange={(evenement) => changer('organisme', evenement.target.value)}
          erreur={erreurs.organisme}
        />

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-sm font-medium text-encre">Attestation</legend>
          {apercuAffiche !== null && (
            <img
              src={apercuAffiche}
              alt="Photo de l’attestation de formation"
              className="max-h-48 w-fit max-w-full rounded-xl object-contain ring-1 ring-bord"
            />
          )}
          {photo !== null && (
            <p className="text-sm text-encre-douce">
              Photo prête : elle sera allégée puis envoyée à l’enregistrement.
            </p>
          )}
          {photo === null && justificatif === null && (
            <p className="text-sm text-encre-douce">
              Facultatif : la photo de l’attestation remise par l’organisme.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Bouton
              variante="secondaire"
              icone="photo"
              disabled={envoi}
              onClick={() => champAppareil.current?.click()}
            >
              {photo === null && justificatif === null ? 'Photographier' : 'Reprendre'}
            </Bouton>
            <Bouton
              variante="sobre"
              icone="galerie"
              disabled={envoi}
              onClick={() => champGalerie.current?.click()}
            >
              Galerie
            </Bouton>
            {photo !== null && (
              <Bouton variante="sobre" disabled={envoi} onClick={() => setChoisie(null)}>
                Ne pas joindre
              </Bouton>
            )}
            {photo === null && justificatif !== null && (
              <Bouton variante="sobre" disabled={envoi} onClick={() => void retirerPhoto()}>
                Retirer la photo
              </Bouton>
            )}
          </div>
          <input
            ref={champAppareil}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={choisirPhoto}
          />
          <input ref={champGalerie} type="file" accept="image/*" hidden onChange={choisirPhoto} />
        </fieldset>

        {formation !== undefined && !confirmerRetrait && (
          <Bouton variante="sobre" icone="archiver" onClick={() => setConfirmerRetrait(true)}>
            Retirer cette formation…
          </Bouton>
        )}
      </form>
    </FenetreModale>
  )
}
