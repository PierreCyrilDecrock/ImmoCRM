import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Icone from '../../components/Icone'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { useSession } from '../connexion/session-contexte'
import AutreCreation from '../saisie/AutreCreation'
import GroupePastilles from '../saisie/GroupePastilles'
import {
  CATEGORIES_DEPENSE,
  NOTE_MAX,
  adresseJustificatif,
  brouillonDepense,
  creerDepense,
  joindreJustificatif,
  modifierDepense,
  preparerDepense,
  retirerDepense,
  retirerJustificatif,
  type BrouillonDepense,
  type Depense,
  type ErreursDepense,
} from './depenses'

type Props = {
  /** La dépense à modifier ; absente : une nouvelle dépense (saisie express). */
  depense?: Depense
  onFermer: () => void
  /** Après un enregistrement, une photo jointe ou retirée, une dépense retirée. */
  onFait?: () => void
  /** Ouvert par le « + » : « Créer autre chose » ramène au menu. */
  onAutreChose?: () => void
}

/**
 * Saisie express d'une dépense (étape 4.4 ; mise en page de la maquette s05 à l'étape H.3 :
 * grand montant, catégorie, date, grand bouton du ticket), pensée pour le téléphone et moins de 20 secondes :
 * le montant (clavier numérique, curseur déjà dedans), une catégorie en un geste, la photo du
 * ticket prise à l'appareil, et c'est enregistré. La date est celle du jour ; la note est
 * facultative. La photo est compressée dans le téléphone avant l'envoi.
 *
 * Ouverte sur une dépense existante, la même fenêtre la modifie, montre son justificatif, le
 * remplace ou le retire, et retire la dépense.
 */
export default function FenetreDepense({ depense, onFermer, onFait, onAutreChose }: Props) {
  const { notifier } = useNotifications()
  const { session } = useSession()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonDepense>(() =>
    brouillonDepense(aujourdhui, depense),
  )
  // La photo choisie et son aperçu, fabriqué dans l'appareil.
  const [choisie, setChoisie] = useState<{ fichier: File; apercu: string } | null>(null)
  const photo = choisie?.fichier ?? null
  const [erreurs, setErreurs] = useState<ErreursDepense>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [apercu, setApercu] = useState<string | null>(null)
  const [confirmerRetrait, setConfirmerRetrait] = useState(false)
  const champAppareil = useRef<HTMLInputElement>(null)
  const champGalerie = useRef<HTMLInputElement>(null)
  const changer = <C extends keyof BrouillonDepense>(cle: C, valeur: BrouillonDepense[C]) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  // Le justificatif déjà enregistré : une adresse temporaire, demandée à l'ouverture.
  // Retiré depuis la fenêtre, il n'y est plus, sans attendre qu'on la rouvre.
  const [photoRetiree, setPhotoRetiree] = useState(false)
  const justificatif = photoRetiree ? null : (depense?.justificatif ?? null)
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

  // L'adresse d'aperçu est rendue au navigateur quand la photo change ou que la fenêtre se ferme.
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
    const preparation = preparerDepense(saisie, aujourdhui)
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
      depense === undefined
        ? await creerDepense(client, preparation.valeurs)
        : await modifierDepense(client, depense.id, preparation.valeurs)
    if (!resultat.ok) {
      setEnvoi(false)
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    if (photo !== null) {
      const jointe = await joindreJustificatif(client, {
        userId,
        depense: resultat.donnees,
        fichier: photo,
      })
      if (!jointe.ok) {
        setEnvoi(false)
        notifier('erreur', `Dépense enregistrée, mais pas la photo. ${jointe.erreur.message}`)
        onFait?.()
        onFermer()
        return
      }
    }
    setEnvoi(false)
    notifier('succes', depense === undefined ? 'Dépense enregistrée' : 'Dépense modifiée')
    onFait?.()
    onFermer()
  }

  async function retirerPhoto() {
    if (depense === undefined) return
    setEnvoi(true)
    const resultat = await retirerJustificatif(exigerSupabase(), depense)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La photo n'a pas pu être retirée. ${resultat.erreur.message}`)
      return
    }
    // La fenêtre reste ouverte : la saisie en cours n'est pas perdue.
    setPhotoRetiree(true)
    setApercu(null)
    notifier('succes', 'Photo retirée')
    onFait?.()
  }

  async function retirer() {
    if (depense === undefined) return
    setEnvoi(true)
    const resultat = await retirerDepense(exigerSupabase(), depense.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La dépense n'a pas pu être retirée. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Dépense retirée')
    onFait?.()
    onFermer()
  }

  const apercuAffiche = apercuNouvelle ?? apercu

  return (
    <FenetreModale
      ouverte
      titre={depense === undefined ? 'Nouvelle dépense' : 'Dépense'}
      etroite
      onFermer={onFermer}
      actionEnTete={
        depense === undefined && (
          <>
            {onAutreChose && <AutreCreation onClick={onAutreChose} />}
            <kbd className="hidden rounded-md px-1.5 py-0.5 font-sans text-xs text-encre-douce ring-1 ring-bord-fort lg:inline">
              F
            </kbd>
          </>
        )
      }
      pied={
        confirmerRetrait ? (
          <>
            <Bouton variante="danger" pleineLargeur disabled={envoi} onClick={() => void retirer()}>
              Retirer la dépense
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setConfirmerRetrait(false)}>
              Garder
            </Bouton>
          </>
        ) : (
          <>
            <Bouton type="submit" form="depense" pleineLargeur disabled={envoi}>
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
        id="depense"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {confirmerRetrait && (
          <Message genre="info">
            La dépense sort des listes et des totaux. Elle reste dans l’export complet des Réglages.
          </Message>
        )}
        <ChampSaisie
          libelle="Montant (€)"
          grand
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          autoFocus={depense === undefined}
          placeholder="0,00"
          value={saisie.montant}
          onChange={(evenement) => changer('montant', evenement.target.value)}
          erreur={erreurs.montant}
        />
        <div className="flex flex-col gap-1">
          <GroupePastilles legende="Catégorie">
            {CATEGORIES_DEPENSE.map((option) => (
              <Pastille
                key={option.valeur}
                choisie={saisie.categorie === option.valeur}
                onClick={() => changer('categorie', option.valeur)}
              >
                {option.libelle}
              </Pastille>
            ))}
          </GroupePastilles>
          {erreurs.categorie !== undefined && (
            <p className="text-sm text-danger" role="alert">
              {erreurs.categorie}
            </p>
          )}
        </div>

        <ChampSaisie
          libelle="Date"
          type="date"
          max={aujourdhui}
          value={saisie.le}
          onChange={(evenement) => changer('le', evenement.target.value)}
          erreur={erreurs.le}
        />
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="sr-only">Justificatif</legend>
          {apercuAffiche !== null && (
            <img
              src={apercuAffiche}
              alt="Photo du justificatif"
              className="max-h-48 w-fit max-w-full rounded-xl object-contain ring-1 ring-bord"
            />
          )}
          {photo !== null && (
            <p className="text-sm text-encre-douce">
              Photo prête : elle sera allégée puis envoyée à l’enregistrement.
            </p>
          )}
          {photo === null && justificatif === null ? (
            // Le grand bouton en pointillés de la maquette s05 : photographier, ou choisir une
            // image déjà prise (« Galerie », dessous).
            <>
              <button
                type="button"
                disabled={envoi}
                onClick={() => champAppareil.current?.click()}
                className="flex min-h-16 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-bord-fort px-4 text-base font-semibold text-encre hover:bg-creux focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte disabled:opacity-60"
              >
                <Icone nom="photo" className="size-5" />
                Photographier ou joindre le ticket
              </button>
              <div className="-ml-2 flex flex-wrap items-center gap-x-2">
                <Bouton
                  variante="sobre"
                  icone="galerie"
                  disabled={envoi}
                  onClick={() => champGalerie.current?.click()}
                >
                  Galerie
                </Bouton>
                <span className="text-sm text-encre-douce">Facultatif.</span>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Bouton
                variante="secondaire"
                icone="photo"
                disabled={envoi}
                onClick={() => champAppareil.current?.click()}
              >
                Reprendre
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
          )}
          {/* Champs invisibles : les boutons ci-dessus les déclenchent. */}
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

        <ChampTexteLong
          libelle="Note (facultative)"
          rows={2}
          maxLength={NOTE_MAX}
          value={saisie.note}
          onChange={(evenement) => changer('note', evenement.target.value)}
          erreur={erreurs.note}
        />
        {depense !== undefined && !confirmerRetrait && (
          <Bouton variante="sobre" icone="archiver" onClick={() => setConfirmerRetrait(true)}>
            Retirer cette dépense…
          </Bouton>
        )}
      </form>
    </FenetreModale>
  )
}
