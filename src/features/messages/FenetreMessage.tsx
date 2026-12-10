import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixSegmente from '../../components/ChoixSegmente'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import LienBouton from '../../components/LienBouton'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { copierTexte } from '../../lib/presse-papiers'
import { exigerSupabase } from '../../lib/supabase'
import type { TypeActivite } from '../activites/activites'
import type { Bien } from '../biens/biens'
import { deNom, nomComplet, type Contact } from '../contacts/contacts'
import { estPortable, formaterTelephone } from '../contacts/telephone'
import { lienCourrielAvecTexte, lienSmsAvecTexte } from '../mandats/suivi-vendeur'
import type { Tache } from '../taches/taches'
import { consignerMessage, lireDonneesMessage, lireModelesMessages } from './messages'
import {
  CANAUX_MESSAGE,
  demandeLeSuivi,
  LONGUEUR_MAX_ENVOI,
  messageFaitLaTache,
  modeleConseille,
  modelesProposes,
  remplir,
  texteJournal,
  usageConseille,
  valeursVariables,
  variablesRestantes,
  type CanalMessage,
  type ModeleMessage,
} from './modeles'

type Props = {
  contact: Contact
  /** La tâche d'où l'on vient : son modèle adapté est choisi d'office. */
  tache?: Tache | null
  bien?: Bien | null
  onFermer: () => void
  /** Après la consignation : le journal et les listes se relisent. */
  onChangement: () => void
  /**
   * Le message fait la tâche : la boucle de relance s'ouvre, préremplie avec le message,
   * pour clore la tâche et prévoir la suite (une seule activité au journal).
   */
  onFaireTache?: (prerempli: { type: TypeActivite; compteRendu: string }) => void
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      proposes: ModeleMessage[]
      ecartes: number
      valeurs: Map<string, string | null>
    }

/** Ce qui se saisit : le modèle choisi, le canal, l'objet et le texte. */
type Saisie = { modeleId: string; canal: CanalMessage; objet: string; texte: string }

const SAISIE_VIDE: Saisie = { modeleId: '', canal: 'sms', objet: '', texte: '' }

/**
 * La saisie d'un modèle choisi, remplie. Le canal du modèle, sauf s'il manque la coordonnée
 * et que l'autre existe.
 */
function saisieDuModele(
  choisi: ModeleMessage | null,
  valeurs: Map<string, string | null>,
  contact: Pick<Contact, 'telephones' | 'courriels'>,
): Saisie {
  if (choisi === null) return SAISIE_VIDE
  const sms = contact.telephones.length > 0
  const courriel = contact.courriels.length > 0
  const voulu: CanalMessage = choisi.canal === 'courriel' ? 'courriel' : 'sms'
  return {
    modeleId: choisi.id,
    canal:
      voulu === 'sms' && !sms && courriel
        ? 'courriel'
        : voulu === 'courriel' && !courriel && sms
          ? 'sms'
          : voulu,
    objet: remplir(choisi.objet === '' ? choisi.nom : choisi.objet, valeurs).texte,
    texte: remplir(choisi.texte, valeurs).texte,
  }
}

/**
 * Écrire à un contact à partir d'un modèle (étape 2.8) : choisir le modèle, relire le texte
 * rempli avec les données de la fiche, le corriger, puis l'ouvrir dans l'application de SMS
 * ou de messagerie du téléphone. Le CRM n'envoie rien : une fois le message parti, on le
 * consigne d'un geste, et il entre au journal avec son texte.
 */
export default function FenetreMessage({
  contact,
  tache = null,
  bien = null,
  onFermer,
  onChangement,
  onFaireTache,
}: Props) {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [saisie, setSaisie] = useState<Saisie>(SAISIE_VIDE)
  const { modeleId, canal, objet, texte } = saisie
  const changer = (valeurs: Partial<Saisie>) =>
    setSaisie((actuelle) => ({ ...actuelle, ...valeurs }))
  const [ouvert, setOuvert] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState<string | null>(null)
  const usage = tache === null ? null : usageConseille(tache, contact)
  const portable = contact.telephones.find(estPortable) ?? contact.telephones[0]
  const courriel = contact.courriels[0]

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      lireModelesMessages(client),
      lireDonneesMessage(client, { contact, tache, bien }, dateDuJour()),
    ]).then(([modeles, donnees]) => {
      if (!actif) return
      if (!modeles.ok || !donnees.ok) {
        const erreur = !modeles.ok ? modeles.erreur : !donnees.ok ? donnees.erreur : null
        setEtat({ phase: 'erreur', message: erreur?.message ?? '' })
        return
      }
      // Le compte rendu au vendeur se prépare depuis le mandat : il y a ses chiffres.
      const utilisables = modeles.donnees.filter((m) => !demandeLeSuivi(m.texte))
      const { proposes, ecartes } = modelesProposes(utilisables, contact)
      const lu = donnees.donnees
      const valeurs = valeursVariables(
        {
          contact,
          bien: lu.bien,
          rendezVous: lu.rendezVous,
          nbVisites: lu.nbVisites,
          signature: lu.signature,
        },
        dateDuJour(),
      )
      setEtat({ phase: 'pret', proposes, ecartes, valeurs })
      // Premier affichage : le modèle adapté à la tâche, sinon le premier.
      const conseille = tache === null ? null : usageConseille(tache, contact)
      const depart = modeleConseille(proposes, conseille) ?? proposes[0] ?? null
      setSaisie(saisieDuModele(depart, valeurs, contact))
    })
    return () => {
      actif = false
    }
  }, [contact, tache, bien])

  const pret = etat.phase === 'pret' ? etat : null
  const modele = pret?.proposes.find((m) => m.id === modeleId) ?? null

  /** Choisir un modèle remplit le texte (et l'objet) ; les corrections faites sont perdues. */
  function choisir(choisi: ModeleMessage | null, valeurs: Map<string, string | null>) {
    setSaisie(saisieDuModele(choisi, valeurs, contact))
    setOuvert(false)
  }

  const rempliDuModele = useMemo(
    () => (modele === null || pret === null ? null : remplir(modele.texte, pret.valeurs)),
    [modele, pret],
  )
  const restantes = variablesRestantes(`${canal === 'courriel' ? objet : ''}\n${texte}`)
  const journal = texteJournal(canal, objet, texte)
  const trop = journal.length > LONGUEUR_MAX_ENVOI
  const vide = texte.trim() === ''
  const bloque = restantes.length > 0 || trop || vide
  const lien = bloque
    ? null
    : canal === 'sms' && portable !== undefined
      ? lienSmsAvecTexte(portable, texte.trim())
      : canal === 'courriel' && courriel !== undefined
        ? lienCourrielAvecTexte(courriel, objet.trim(), texte.trim())
        : null
  const peutFaireLaTache = tache !== null && tache.etat === 'a_faire' && onFaireTache !== undefined
  // Le bouton mis en avant : faire la tâche quand c'est son modèle qui part (avis de valeur…).
  const faitLaTache = peutFaireLaTache && modele?.usage === usage && messageFaitLaTache(usage)

  async function copier() {
    const reussi = await copierTexte(texte.trim())
    if (reussi) {
      notifier('succes', 'Texte copié : collez-le dans votre messagerie')
      setOuvert(true)
    } else notifier('erreur', 'Le navigateur a refusé la copie : sélectionnez le texte à la main.')
  }

  async function consigner() {
    if (bloque) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await consignerMessage(exigerSupabase(), {
      canal,
      objet,
      texte,
      contactId: contact.id,
      bienId: tache?.bien_id ?? bien?.id ?? null,
      projetVendeurId: tache?.projet_vendeur_id ?? null,
      projetAcquereurId: tache?.projet_acquereur_id ?? null,
    })
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'envoi n'a pas été consigné. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', `${canal === 'sms' ? 'SMS' : 'Courriel'} consigné au journal`)
    onChangement()
    onFermer()
  }

  function faireLaTache() {
    if (bloque || onFaireTache === undefined) return
    onFaireTache({ type: canal, compteRendu: journal })
  }

  const destinataire =
    canal === 'sms'
      ? portable === undefined
        ? null
        : formaterTelephone(portable)
      : (courriel ?? null)

  return (
    <FenetreModale
      ouverte
      titre={`Message à ${nomComplet(contact)}`}
      onFermer={onFermer}
      pied={
        <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
          Fermer
        </Bouton>
      }
    >
      {etat.phase === 'chargement' && <EtatChargement />}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">Le message n'a pas pu être préparé. {etat.message}</Message>
      )}
      {pret !== null && (
        <div className="flex flex-col gap-4">
          {pret.ecartes > 0 && (
            <Message genre="info">
              {accorder(
                pret.ecartes,
                'modèle de prospection n’est pas proposé',
                'modèles de prospection ne sont pas proposés',
              )}{' '}
              : cette personne a refusé le démarchage.
            </Message>
          )}
          {pret.proposes.length === 0 ? (
            <Message genre="info">
              Aucun modèle à proposer. Créez-en dans{' '}
              <Link to="/plus/reglages/modeles" className="underline underline-offset-2">
                Réglages → Modèles de messages
              </Link>
              .
            </Message>
          ) : (
            <>
              <ChampChoix
                libelle="Modèle"
                options={pret.proposes.map((m) => ({ valeur: m.id, libelle: m.nom }))}
                value={modeleId}
                aide={
                  modele !== null && usage !== null && modele.usage === usage
                    ? 'Le modèle adapté à cette tâche.'
                    : undefined
                }
                onChange={(evenement) =>
                  choisir(
                    pret.proposes.find((m) => m.id === evenement.target.value) ?? null,
                    pret.valeurs,
                  )
                }
              />
              <ChoixSegmente
                libelle="Envoyer par"
                options={CANAUX_MESSAGE}
                valeur={canal}
                onChange={(valeur) => {
                  changer({ canal: valeur })
                  setOuvert(false)
                }}
              />
              <p className="text-sm text-encre-douce">
                {destinataire === null ? (
                  <span className="text-alerte">
                    {canal === 'sms'
                      ? `Pas de numéro sur la fiche ${deNom(nomComplet(contact))} : copiez le texte, ou choisissez le courriel.`
                      : `Pas d’adresse de courriel sur la fiche ${deNom(nomComplet(contact))} : copiez le texte, ou choisissez le SMS.`}
                  </span>
                ) : (
                  `À : ${destinataire}`
                )}
              </p>
              {canal === 'courriel' && (
                <ChampSaisie
                  libelle="Objet"
                  value={objet}
                  maxLength={200}
                  onChange={(evenement) => changer({ objet: evenement.target.value })}
                />
              )}
              <ChampTexteLong
                libelle="Texte"
                aide="Relisez et corrigez : rien ne part sans vous."
                rows={canal === 'sms' ? 6 : 10}
                value={texte}
                onChange={(evenement) => {
                  changer({ texte: evenement.target.value })
                  setOuvert(false)
                }}
                erreur={
                  vide
                    ? 'Le texte est vide.'
                    : trop
                      ? `${LONGUEUR_MAX_ENVOI} caractères au plus.`
                      : restantes.length > 0
                        ? `À compléter avant l’envoi : ${restantes.map((nom) => `{${nom}}`).join(', ')}. La fiche ne le dit pas : écrivez-le à la place.`
                        : undefined
                }
              />
              {rempliDuModele !== null && texte !== rempliDuModele.texte && (
                <div>
                  <Bouton
                    variante="discret"
                    icone="retablir"
                    onClick={() => choisir(modele, pret.valeurs)}
                  >
                    Revenir au texte du modèle
                  </Bouton>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {lien !== null && (
                  <LienBouton
                    icone={canal === 'sms' ? 'sms' : 'courriel'}
                    href={lien}
                    variante={ouvert ? 'secondaire' : 'principal'}
                    onClick={() => setOuvert(true)}
                  >
                    {canal === 'sms' ? 'Ouvrir dans Messages' : 'Ouvrir dans la messagerie'}
                  </LienBouton>
                )}
                <Bouton
                  variante={lien === null && !ouvert ? 'principal' : 'secondaire'}
                  icone="copier"
                  disabled={bloque}
                  onClick={() => void copier()}
                >
                  Copier le texte
                </Bouton>
              </div>
              {echec !== null && <Message genre="erreur">{echec}</Message>}
              <div className="flex flex-col gap-2 rounded-lg bg-creux p-3">
                <p className="text-sm text-encre">
                  {ouvert
                    ? 'Le message est parti ? Consignez-le : il entre au journal avec son texte.'
                    : 'Une fois le message envoyé depuis votre téléphone, consignez-le ici.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {peutFaireLaTache && (
                    <Bouton
                      variante={ouvert && faitLaTache ? 'principal' : 'secondaire'}
                      icone="succes"
                      disabled={bloque || envoi}
                      onClick={faireLaTache}
                    >
                      Consigner et faire la tâche
                    </Bouton>
                  )}
                  <Bouton
                    variante={ouvert && !faitLaTache ? 'principal' : 'secondaire'}
                    icone={peutFaireLaTache ? 'journal' : 'succes'}
                    disabled={bloque || envoi}
                    onClick={() => void consigner()}
                  >
                    {envoi
                      ? 'Consignation…'
                      : peutFaireLaTache
                        ? 'Consigner seulement'
                        : 'Consigner l’envoi'}
                  </Bouton>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </FenetreModale>
  )
}
