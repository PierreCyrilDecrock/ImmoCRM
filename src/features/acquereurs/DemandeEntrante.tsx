import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import LigneListe from '../../components/LigneListe'
import Liste from '../../components/Liste'
import Message from '../../components/Message'
import ChoixSegmente from '../../components/ChoixSegmente'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, heureDuMoment } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { adresseBien, type Bien } from '../biens/biens'
import SelecteurBien from '../biens/SelecteurBien'
import { deNom, nomComplet, resumeContact, type Contact } from '../contacts/contacts'
import { chercherDoublons } from '../contacts/doublons'
import SelecteurContact from '../contacts/SelecteurContact'
import AutreCreation from '../saisie/AutreCreation'
import {
  brouillonDemande,
  enregistrerDemande,
  preparerDemande,
  type BrouillonDemande,
  type ErreursDemande,
} from './demande-entrante'
import {
  LONGUEURS_MAX_PROJET_ACQUEREUR,
  ORIGINES_DEMANDE,
  PORTAILS_COURANTS,
} from './pipeline-acquereur'

type Props = {
  /** L'acquéreur, fixé quand on part de sa fiche. */
  contact?: Contact
  /** Le bien concerné, fixé quand on part de sa fiche. */
  bien?: Bien
  onFermer: () => void
  /** Ouverte directement par le « + » : « Créer autre chose » ouvre le menu complet. */
  onAutreChose?: () => void
}

const LEGENDE = 'mb-2 text-sm font-medium text-encre'

/** Les erreurs de la première étape (la personne, par où et quand) ; les autres sont de la seconde. */
const ERREURS_ETAPE_1: readonly (keyof ErreursDemande)[] = [
  'contact',
  'nom',
  'telephone',
  'courriel',
  'recue',
  'portail',
]

/**
 * Nouvelle demande entrante, en deux étapes (étape H.3, maquette s05). 1 · La personne : un
 * contact nouveau (prénom, nom, téléphone, courriel) ou déjà enregistré, la fiche ressemblante
 * signalée avant d'aller plus loin, par où la demande est arrivée et quand. 2 · Sa recherche :
 * le bien concerné, le message reçu, la demande de rappel et l'appel de qualification.
 * L'enregistrement crée le contact s'il le faut, le projet acquéreur à l'étape « Demande » et
 * l'appel de qualification du jour, puis ouvre la fiche du projet. Les règles sont celles de
 * l'étape 2.x (`preparerDemande`) ; seule la mise en page a changé.
 */
export default function DemandeEntrante({
  contact: contactFixe,
  bien: bienFixe,
  onFermer,
  onAutreChose,
}: Props) {
  const naviguer = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [brouillon, setBrouillon] = useState<BrouillonDemande>(() =>
    brouillonDemande(
      { date: aujourdhui, heure: heureDuMoment() },
      { contact: contactFixe ?? null, bien: bienFixe ?? null },
    ),
  )
  const [etape, setEtape] = useState<1 | 2>(1)
  const [chercheContact, setChercheContact] = useState(false)
  const [chercheBien, setChercheBien] = useState(false)
  const [erreurs, setErreurs] = useState<ErreursDemande>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  /** Fiches ressemblantes trouvées avant de créer le contact ; `null` : pas encore cherché. */
  const [doublons, setDoublons] = useState<Contact[] | null>(null)
  /** Contact créé lors d'un essai interrompu : il n'est pas recréé. */
  const [contactCree, setContactCree] = useState<Contact | null>(null)

  function changer<C extends keyof BrouillonDemande>(champ: C, valeur: BrouillonDemande[C]) {
    setBrouillon((actuel) => ({ ...actuel, [champ]: valeur }))
    // Les coordonnées changent : la recherche de doublons est à refaire.
    if (champ === 'nom' || champ === 'prenom' || champ === 'telephone' || champ === 'courriel') {
      setDoublons(null)
    }
  }

  function choisirContact(contact: Contact | null) {
    setBrouillon((actuel) => ({ ...actuel, contact }))
    setChercheContact(false)
    setDoublons(null)
  }

  /** Vrai si la préparation signale une erreur de la première étape. */
  function erreurEtape1(liste: ErreursDemande): boolean {
    return ERREURS_ETAPE_1.some((cle) => liste[cle] !== undefined)
  }

  /**
   * « Continuer » : la personne, l'origine et l'heure sont vérifiées ; un nouveau contact est
   * comparé aux fiches existantes, et une fiche ressemblante est montrée avant d'aller plus loin.
   */
  async function continuer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerDemande(brouillon, aujourdhui)
    const trouvees = preparation.ok ? {} : preparation.erreurs
    const etape1 = Object.fromEntries(
      ERREURS_ETAPE_1.filter((cle) => trouvees[cle] !== undefined).map((cle) => [
        cle,
        trouvees[cle],
      ]),
    ) as ErreursDemande
    setErreurs(etape1)
    if (erreurEtape1(trouvees)) return
    const nouveau = preparation.ok ? preparation.demande.nouveauContact : null
    if (nouveau !== null && contactCree === null && doublons === null) {
      setEnvoi(true)
      setEchec(null)
      const resultat = await chercherDoublons(exigerSupabase(), nouveau)
      setEnvoi(false)
      const liste = resultat.ok ? resultat.donnees : []
      setDoublons(liste)
      // Les fiches ressemblantes restent affichées : il faut en choisir une, ou confirmer.
      if (liste.length > 0) return
    }
    setEtape(2)
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerDemande(brouillon, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) {
      if (erreurEtape1(preparation.erreurs)) setEtape(1)
      return
    }
    // Les fiches ressemblantes ont été regardées à la première étape.
    setEnvoi(true)
    setEchec(null)
    const resultat = await enregistrerDemande(
      exigerSupabase(),
      brouillon,
      preparation.demande,
      contactCree,
    )
    setEnvoi(false)
    if (!resultat.ok) {
      setContactCree(resultat.contactCree)
      setEchec(resultat.erreur.message)
      return
    }
    const { contact, appel } = resultat.donnees
    notifier(
      'succes',
      appel === null
        ? `Demande ${deNom(nomComplet(contact))} enregistrée`
        : `Demande ${deNom(nomComplet(contact))} enregistrée. Appel de qualification prévu aujourd'hui.`,
    )
    void naviguer(`/projets/acquereurs/${resultat.donnees.projet.id}`)
  }

  const contact = contactCree ?? brouillon.contact
  const doublonsAffiches = doublons !== null && doublons.length > 0 && contact === null

  return (
    <FenetreModale
      ouverte
      titre="Nouvelle demande entrante"
      etroite
      onFermer={onFermer}
      actionEnTete={onAutreChose && <AutreCreation onClick={onAutreChose} />}
      pied={
        etape === 1 ? (
          <>
            <Bouton type="submit" form="demande-entrante" pleineLargeur disabled={envoi}>
              {envoi ? 'Vérification…' : 'Continuer'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
              Annuler
            </Bouton>
          </>
        ) : (
          <>
            <Bouton type="submit" form="demande-entrante" pleineLargeur disabled={envoi}>
              {envoi ? 'Enregistrement…' : 'Enregistrer la demande'}
            </Bouton>
            <Bouton
              variante="secondaire"
              pleineLargeur
              disabled={envoi}
              onClick={() => setEtape(1)}
            >
              Retour
            </Bouton>
          </>
        )
      }
    >
      <form
        id="demande-entrante"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(evenement) => void (etape === 1 ? continuer(evenement) : enregistrer(evenement))}
      >
        <EtapesDemande etape={etape} />
        {echec !== null && <Message genre="erreur">{echec}</Message>}

        {etape === 1 && (
          <>
            <fieldset className="flex flex-col gap-3">
              <legend className={LEGENDE}>La personne</legend>
              {contact !== null ? (
                <div className="flex min-h-11 flex-wrap items-center gap-2">
                  <span className="font-medium text-encre">{nomComplet(contact)}</span>
                  {contactFixe === undefined && contactCree === null && (
                    <Bouton variante="discret" onClick={() => choisirContact(null)}>
                      Changer
                    </Bouton>
                  )}
                </div>
              ) : (
                <>
                  <ChoixSegmente
                    libelle="Contact"
                    options={[
                      { valeur: 'nouveau', libelle: 'Nouveau contact' },
                      { valeur: 'existant', libelle: 'Déjà enregistré' },
                    ]}
                    valeur={chercheContact ? 'existant' : 'nouveau'}
                    onChange={(choix) => setChercheContact(choix === 'existant')}
                  />
                  {chercheContact ? (
                    <SelecteurContact
                      libelle="Nom ou téléphone"
                      autoFocus
                      onChoisir={choisirContact}
                    />
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <ChampSaisie
                          libelle="Prénom"
                          autoFocus
                          autoComplete="off"
                          value={brouillon.prenom}
                          onChange={(evenement) => changer('prenom', evenement.target.value)}
                        />
                        <ChampSaisie
                          libelle="Nom"
                          autoComplete="off"
                          value={brouillon.nom}
                          onChange={(evenement) => changer('nom', evenement.target.value)}
                          erreur={erreurs.nom}
                        />
                      </div>
                      <ChampSaisie
                        libelle="Téléphone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="off"
                        value={brouillon.telephone}
                        onChange={(evenement) => changer('telephone', evenement.target.value)}
                        erreur={erreurs.telephone}
                      />
                      <ChampSaisie
                        libelle="Courriel"
                        type="email"
                        autoComplete="off"
                        value={brouillon.courriel}
                        onChange={(evenement) => changer('courriel', evenement.target.value)}
                        erreur={erreurs.courriel}
                      />
                    </>
                  )}
                </>
              )}
              {doublonsAffiches && (
                <div className="flex flex-col gap-2 rounded-2xl bg-alerte-doux p-3">
                  <p className="text-base font-semibold text-encre">
                    Ce contact existe peut-être déjà
                  </p>
                  <Liste>
                    {doublons.map((existant) => (
                      <LigneListe
                        key={existant.id}
                        titre={nomComplet(existant)}
                        detail={resumeContact(existant)}
                        onAction={() => choisirContact(existant)}
                      />
                    ))}
                  </Liste>
                  <p className="text-sm text-encre">
                    Touchez une fiche pour lui rattacher la demande, ou créez une nouvelle fiche.
                  </p>
                  <div className="-ml-2">
                    <Bouton variante="discret" disabled={envoi} onClick={() => setEtape(2)}>
                      Créer quand même une nouvelle fiche
                    </Bouton>
                  </div>
                </div>
              )}
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className={LEGENDE}>Reçue par</legend>
              <div className="flex flex-wrap gap-2">
                {ORIGINES_DEMANDE.map((option) => (
                  <Pastille
                    key={option.valeur}
                    choisie={brouillon.origine === option.valeur}
                    onClick={() => changer('origine', option.valeur)}
                  >
                    {option.libelle}
                  </Pastille>
                ))}
              </div>
              {brouillon.origine === 'portail' && (
                <>
                  <div role="group" aria-label="Portail" className="flex flex-wrap gap-2">
                    {PORTAILS_COURANTS.map((portail) => (
                      <Pastille
                        key={portail}
                        choisie={brouillon.portail === portail}
                        onClick={() => changer('portail', portail)}
                      >
                        {portail}
                      </Pastille>
                    ))}
                  </div>
                  <ChampSaisie
                    libelle="Portail"
                    autoComplete="off"
                    maxLength={LONGUEURS_MAX_PROJET_ACQUEREUR.portail}
                    value={brouillon.portail}
                    onChange={(evenement) => changer('portail', evenement.target.value)}
                    erreur={erreurs.portail}
                  />
                </>
              )}
              <div className="grid grid-cols-2 gap-3">
                <ChampSaisie
                  libelle="Reçue le"
                  type="date"
                  max={aujourdhui}
                  value={brouillon.recueDate}
                  onChange={(evenement) => changer('recueDate', evenement.target.value)}
                  erreur={erreurs.recue}
                />
                <ChampSaisie
                  libelle="À"
                  type="time"
                  value={brouillon.recueHeure}
                  onChange={(evenement) => changer('recueHeure', evenement.target.value)}
                />
              </div>
            </fieldset>
          </>
        )}

        {etape === 2 && (
          <>
            <p className="text-sm text-encre-douce">
              {contact !== null
                ? nomComplet(contact)
                : [brouillon.prenom.trim(), brouillon.nom.trim()].filter(Boolean).join(' ')}
            </p>
            <fieldset className="flex flex-col gap-3">
              <legend className={LEGENDE}>Bien concerné (facultatif)</legend>
              {brouillon.bien !== null ? (
                <div className="flex min-h-11 flex-wrap items-center gap-2">
                  <span className="min-w-0 font-medium break-words text-encre">
                    {adresseBien(brouillon.bien)}
                  </span>
                  {bienFixe === undefined && (
                    <Bouton variante="discret" onClick={() => changer('bien', null)}>
                      Retirer
                    </Bouton>
                  )}
                </div>
              ) : chercheBien ? (
                <SelecteurBien
                  libelle="Chercher le bien"
                  autoFocus
                  onChoisir={(bien) => {
                    changer('bien', bien)
                    setChercheBien(false)
                  }}
                />
              ) : (
                <div>
                  <Bouton variante="secondaire" icone="biens" onClick={() => setChercheBien(true)}>
                    Choisir le bien
                  </Bouton>
                  <p className="mt-1 text-sm text-encre-douce">
                    Une demande peut porter sur une recherche en général.
                  </p>
                </div>
              )}
            </fieldset>

            <ChampTexteLong
              libelle="Message reçu (facultatif)"
              rows={3}
              maxLength={LONGUEURS_MAX_PROJET_ACQUEREUR.notes - 100}
              placeholder="Collez ou dictez le message"
              value={brouillon.message}
              onChange={(evenement) => changer('message', evenement.target.value)}
              erreur={erreurs.message}
            />

            <div className="flex flex-col gap-1">
              {contact === null && (
                <label className="flex min-h-11 items-center gap-3 text-base text-encre">
                  <input
                    type="checkbox"
                    className="size-5 accent-accent"
                    checked={brouillon.demandeRappel}
                    onChange={(evenement) => changer('demandeRappel', evenement.target.checked)}
                  />
                  Demande à être rappelé
                </label>
              )}
              {contact === null && brouillon.demandeRappel && (
                <p className="text-sm text-encre-douce">
                  L'accord pour être appelé est noté sur la fiche, avec la demande pour preuve.
                </p>
              )}
              <label className="flex min-h-11 items-center gap-3 text-base text-encre">
                <input
                  type="checkbox"
                  className="size-5 accent-accent"
                  checked={brouillon.planifierAppel}
                  onChange={(evenement) => changer('planifierAppel', evenement.target.checked)}
                />
                Prévoir l'appel de qualification aujourd'hui
              </label>
            </div>
          </>
        )}
      </form>
    </FenetreModale>
  )
}

/** « 1 La personne — 2 Sa recherche » : où l'on en est des deux étapes. */
function EtapesDemande({ etape }: { etape: 1 | 2 }) {
  const etapes = ['La personne', 'Sa recherche'] as const
  return (
    <ol className="flex items-center gap-2" aria-label={`Étape ${etape} sur 2`}>
      {etapes.map((libelle, rang) => {
        const numero = rang + 1
        const active = numero === etape
        return (
          <li
            key={libelle}
            aria-current={active ? 'step' : undefined}
            className="flex min-w-0 items-center gap-2"
          >
            {rang > 0 && <span aria-hidden="true" className="h-px w-6 shrink-0 bg-bord-fort" />}
            <span
              aria-hidden="true"
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? 'bg-accent text-sur-plein' : numero < etape ? 'bg-succes-doux text-succes' : 'bg-creux text-encre-douce'}`}
            >
              {numero}
            </span>
            <span
              className={`truncate text-sm ${active ? 'font-semibold text-encre' : 'text-encre-douce'}`}
            >
              {libelle}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
