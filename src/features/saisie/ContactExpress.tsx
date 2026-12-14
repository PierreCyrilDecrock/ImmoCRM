import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import ChoixSegmente from '../../components/ChoixSegmente'
import Pastille from '../../components/Pastille'
import { dateDuJour, heureDuMoment, phraseProchaineAction } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { LONGUEUR_MAX_COMPTE_RENDU } from '../activites/activites'
import AlerteDoublons from '../contacts/AlerteDoublons'
import { LONGUEURS_MAX, SOURCES, TEMPERATURES, type Contact } from '../contacts/contacts'
import { chercherDoublons } from '../contacts/doublons'
import { libelleDelai, proposerRelance } from '../relances/delais'
import AutreCreation from './AutreCreation'
import ChampsProchaineAction from './ChampsProchaineAction'
import { useDelaisRelance } from './delais-relance'
import GroupePastilles from './GroupePastilles'
import {
  AVANCEE_VIDE,
  brouillonContactExpress,
  enregistrerContactExpress,
  preparerContactExpress,
  prochaineProposeeContact,
  type AvanceeContactExpress,
  type BrouillonContactExpress,
  type ErreursContactExpress,
  type PrerempliExpress,
} from './contact-express'

/** La température dans l'ordre de la maquette s05 : du plus froid au plus chaud, puis Veille. */
const TEMPERATURES_SEGMENT = ['froid', 'tiede', 'chaud', 'veille'].flatMap((valeur) =>
  TEMPERATURES.filter((option) => option.valeur === valeur),
)

/**
 * « Nouveau contact express » (maquette s05, étape H.3) : prénom, nom, téléphone, source,
 * température, note, et la prochaine action proposée, en une ligne qu'on déplie pour la
 * changer ; l'alerte de doublon avant de créer. Une source ou une température se choisit d'un
 * toucher ; la prochaine action est proposée et suit la température. L'enregistrement ouvre
 * la fiche.
 */
export default function ContactExpress({
  onFermer,
  onAutreChose,
  prerempli,
  contexte,
  onCree,
}: {
  onFermer: () => void
  /** Ouverte directement par le « + » : « Créer autre chose » ouvre le menu complet. */
  onAutreChose?: () => void
  /** Ouverte par une campagne (porte frappée, annonce) : source, adresse et campagne remplies. */
  prerempli?: PrerempliExpress
  /** Ce que la campagne a rempli, en mots : « 12 bis Rue des Lilas · Porte-à-porte Lilas ». */
  contexte?: string
  /** Fourni : appelé à l'enregistrement au lieu d'ouvrir la fiche (le terrain continue). */
  onCree?: (contact: Contact) => void
}) {
  const naviguer = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const delais = useDelaisRelance()
  const [brouillon, setBrouillon] = useState<BrouillonContactExpress>(() =>
    brouillonContactExpress(prerempli),
  )
  const [erreurs, setErreurs] = useState<ErreursContactExpress>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  /** Fiches ressemblantes, pour la saisie qui les a fait remonter. */
  const [alerte, setAlerte] = useState<{
    pour: BrouillonContactExpress
    doublons: Contact[]
  } | null>(null)
  const [avancee, setAvancee] = useState<AvanceeContactExpress>(AVANCEE_VIDE)
  const doublons = alerte !== null && alerte.pour === brouillon ? alerte.doublons : []

  function changer<C extends keyof BrouillonContactExpress>(
    champ: C,
    valeur: BrouillonContactExpress[C],
  ) {
    setBrouillon((actuel) => ({ ...actuel, [champ]: valeur }))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerContactExpress(brouillon, { aujourdhui, delais })
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    // Un contact déjà créé lors d'un essai interrompu n'est pas recontrôlé.
    if (doublons.length === 0 && avancee.contact === null) {
      const controle = await chercherDoublons(client, preparation.valeurs.contact)
      if (controle.ok && controle.donnees.length > 0) {
        setAlerte({ pour: brouillon, doublons: controle.donnees })
        setEnvoi(false)
        return
      }
    }
    const resultat = await enregistrerContactExpress(client, preparation.valeurs, avancee, {
      date: aujourdhui,
      heure: heureDuMoment(),
    })
    setEnvoi(false)
    if (!resultat.ok) {
      setAvancee(resultat.avancee)
      setEchec(resultat.message)
      return
    }
    notifier(
      'succes',
      resultat.tache === null
        ? 'Contact enregistré'
        : `Contact enregistré. ${phraseProchaineAction(resultat.tache.echeance, aujourdhui)}`,
    )
    if (onCree !== undefined) {
      onCree(resultat.contact)
      return
    }
    onFermer()
    void naviguer(`/contacts/${resultat.contact.id}`)
  }

  const proposee = prochaineProposeeContact(brouillon, aujourdhui, delais)
  const rythme = proposerRelance(aujourdhui, brouillon.temperature || null, delais)
  const contactCree = avancee.contact !== null
  const preparationAffichee =
    doublons.length > 0 ? preparerContactExpress(brouillon, { aujourdhui, delais }) : null

  return (
    <FenetreModale
      ouverte
      titre="Nouveau contact"
      etroite
      onFermer={onFermer}
      actionEnTete={onAutreChose && <AutreCreation onClick={onAutreChose} />}
      pied={
        <>
          <Bouton
            type="submit"
            form="contact-express"
            variante={doublons.length > 0 ? 'secondaire' : 'principal'}
            pleineLargeur
            disabled={envoi}
          >
            {envoi
              ? 'Enregistrement…'
              : contactCree
                ? 'Réessayer'
                : doublons.length > 0
                  ? 'Créer quand même'
                  : 'Créer le contact'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="contact-express"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {doublons.length > 0 && (
          <AlerteDoublons
            doublons={doublons}
            valeurs={preparationAffichee?.ok === true ? preparationAffichee.valeurs.contact : null}
          />
        )}
        {contexte !== undefined && (
          <p className="text-sm text-encre-douce">
            <span className="font-medium text-encre">Noté avec la fiche :</span> {contexte}. Le
            reste se complète sur la fiche.
          </p>
        )}
        <fieldset disabled={contactCree} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <ChampSaisie
              libelle="Prénom"
              autoFocus
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
              maxLength={LONGUEURS_MAX.prenom}
              value={brouillon.prenom}
              onChange={(evenement) => changer('prenom', evenement.target.value)}
            />
            <ChampSaisie
              libelle="Nom"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
              maxLength={LONGUEURS_MAX.nom}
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
            enterKeyHint="done"
            value={brouillon.telephone}
            onChange={(evenement) => changer('telephone', evenement.target.value)}
            erreur={erreurs.telephone}
          />
          <GroupePastilles legende="Source">
            {SOURCES.map((option) => (
              <Pastille
                key={option.valeur}
                choisie={brouillon.source === option.valeur}
                onClick={() =>
                  changer('source', brouillon.source === option.valeur ? '' : option.valeur)
                }
              >
                {option.libelle}
              </Pastille>
            ))}
          </GroupePastilles>
          <div className="flex flex-col gap-2">
            <p aria-hidden="true" className="text-sm font-medium text-encre">
              Température
            </p>
            <ChoixSegmente
              libelle="Température"
              options={TEMPERATURES_SEGMENT}
              valeur={brouillon.temperature === '' ? null : brouillon.temperature}
              onChange={(temperature) => changer('temperature', temperature)}
              desactive={contactCree}
            />
          </div>
          <ChampTexteLong
            libelle="Note"
            rows={2}
            maxLength={LONGUEUR_MAX_COMPTE_RENDU}
            placeholder="Une phrase sur le premier échange"
            value={brouillon.note}
            onChange={(evenement) => changer('note', evenement.target.value)}
            aide="Facultative. Elle rejoint le journal du contact."
            erreur={erreurs.note}
          />
        </fieldset>
        <section className="flex flex-col gap-2" aria-labelledby="contact-express-suite">
          <h3 id="contact-express-suite" className="text-sm font-medium text-encre-douce">
            Prochaine action proposée
          </h3>
          <ChampsProchaineAction
            compacte
            brouillon={brouillon.prochaine}
            proposee={proposee}
            onChange={(prochaine) => changer('prochaine', prochaine)}
            aujourdhui={aujourdhui}
            erreurs={erreurs}
            origineDate={`dans ${libelleDelai(rythme.delai)}, ${
              rythme.parDefaut
                ? 'rythme d’un contact tiède (température non choisie)'
                : `rythme d’un contact ${TEMPERATURES.find((t) => t.valeur === rythme.temperature)?.libelle.toLowerCase() ?? ''}`
            }`}
          />
        </section>
      </form>
    </FenetreModale>
  )
}
