import { useEffect, useState } from 'react'
import BarreActionsFiche from '../components/BarreActionsFiche'
import { useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampTexteLong from '../components/ChampTexteLong'
import ChoixSegmente from '../components/ChoixSegmente'
import EtatChargement from '../components/EtatChargement'
import Information from '../components/Information'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import EnTetePage from '../components/EnTetePage'
import Page from '../components/Page'
import Volet from '../components/Volet'
import { useNotifications } from '../components/notifications-contexte'
import { adresseBien } from '../features/biens/biens'
import { nomComplet } from '../features/contacts/contacts'
import {
  barreCompteRendu,
  consignerCompteRendu,
  lireDonneesCompteRendu,
  suiteEnvoi,
  type DonneesCompteRendu,
  type EtapeEnvoi,
  type EvenementEnvoi,
} from '../features/mandats/comptes-rendus'
import { lireModelesMessages } from '../features/messages/messages'
import {
  remplir,
  valeursVariables,
  variablesRestantes,
  type ModeleMessage,
} from '../features/messages/modeles'
import {
  bilanVisites,
  CANAUX_COMPTE_RENDU,
  canalPropose,
  evolutionProposee,
  lienCourrielAvecTexte,
  lienSmsAvecTexte,
  LONGUEUR_MAX_COMPTE_RENDU,
  retourVisitePourVendeur,
  texteCompteRendu,
  type CanalCompteRendu,
} from '../features/mandats/suivi-vendeur'
import {
  ajouterJours,
  dateDuJour,
  ecartJours,
  formaterDate,
  formaterDateCourte,
} from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { accorder } from '../lib/nombres'
import { copierTexte } from '../lib/presse-papiers'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; donnees: DonneesCompteRendu; prepare: string; objet: string }

/**
 * Le texte et l'objet préparés à partir de ce qui a été lu : d'après le modèle « Compte rendu
 * au vendeur » (Réglages → Modèles de messages, étape 2.8), ou le texte d'origine s'il a été
 * retiré.
 */
function preparer(
  donnees: DonneesCompteRendu,
  modele: ModeleMessage | null,
  aujourdhui: string,
): { texte: string; objet: string } {
  const { mandat, bien, contact } = donnees.affiche
  const preparation = {
    prenom: contact?.prenom ?? '',
    adresse: bien === null ? 'votre bien' : adresseBien(bien),
    depuis: donnees.periode.jour,
    visites: donnees.visites,
    visitesPrevues: donnees.visitesPrevues,
    demandes: donnees.demandes,
    evolution: evolutionProposee({
      visites: donnees.visites,
      demandes: donnees.demandes,
      joursEnVente: ecartJours(mandat.date_debut ?? mandat.date_signature, aujourdhui),
      frequence: donnees.frequence,
    }),
    signature: donnees.signature,
  }
  const objetParDefaut = `Point sur la vente${bien === null ? '' : ` — ${adresseBien(bien)}`}`
  if (modele === null) return { texte: texteCompteRendu(preparation), objet: objetParDefaut }
  const valeurs = valeursVariables(
    {
      contact,
      bien,
      rendezVous: null,
      nbVisites: donnees.visites.length,
      signature: donnees.signature,
      suivi: {
        debut: donnees.periode.jour,
        bilan: bilanVisites(preparation),
        evolution: preparation.evolution,
      },
    },
    aujourdhui,
  )
  return {
    texte: remplir(modele.texte, valeurs).texte,
    objet: modele.objet === '' ? objetParDefaut : remplir(modele.objet, valeurs).texte,
  }
}

/** Le modèle du compte rendu : le premier modèle actif de cet usage. */
function modeleCompteRendu(modeles: readonly ModeleMessage[]): ModeleMessage | null {
  return modeles.find((m) => m.usage === 'compte_rendu_vendeur' && m.archived_at === null) ?? null
}

/**
 * Compte rendu au vendeur (étape 2.2 ; nouvelle interface, maquette b08, étape H.11 :
 * « Compte rendu à Jeanne Bernard », le texte à gauche, « Ce que le texte reprend » à droite,
 * « Déjà envoyé ? Consigner l'envoi » dans l'en-tête). À l'ouverture, le CRM prépare le texte : visites
 * depuis le dernier compte rendu (ou le début du mandat), retours des visiteurs tirés de
 * leurs comptes rendus, visites prévues, demandes reçues, évolution proposée. On le relit,
 * on le corrige, puis on l'envoie depuis l'application de SMS ou de messagerie du téléphone ;
 * l'envoi se consigne ensuite d'un geste (journal, liste des comptes rendus, tâche
 * suivante). Le CRM n'envoie jamais rien lui-même.
 */
export default function CompteRenduVendeur() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [texte, setTexte] = useState('')
  const [canal, setCanal] = useState<CanalCompteRendu>('sms')
  const [etape, setEtape] = useState<EtapeEnvoi>('preparation')
  const [resumeOuvert, setResumeOuvert] = useState(false)
  const telephoneSeul = useTailleEcran() === 'telephone'
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState<string | null>(null)
  const retour = { vers: `/mandats/${id}`, libelle: 'Mandat' }

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      lireDonneesCompteRendu(client, id, dateDuJour()),
      lireModelesMessages(client),
    ]).then(([lu, modeles]) => {
      if (!actif) return
      if (!lu.ok) {
        setEtat({ phase: 'erreur', message: lu.erreur.message })
        return
      }
      // Sans modèle lisible, le texte d'origine : le compte rendu reste possible.
      const modele = modeles.ok ? modeleCompteRendu(modeles.donnees) : null
      const { texte: prepare, objet } = preparer(lu.donnees, modele, dateDuJour())
      setEtat({ phase: 'pret', donnees: lu.donnees, prepare, objet })
      setTexte(prepare)
      const contact = lu.donnees.affiche.contact
      setCanal(
        modele?.canal === 'courriel' && contact !== null && contact.courriels.length > 0
          ? 'courriel'
          : canalPropose(contact),
      )
    })
    return () => {
      actif = false
    }
  }, [id])

  const signaler = (evenement: EvenementEnvoi) =>
    setEtape((actuelle) => suiteEnvoi(actuelle, evenement))
  const ouvert = etape !== 'preparation'

  // Messages ou Mail ouvert : au retour dans l'application, la barre demande « Message envoyé ? ».
  const attendRetour = etape === 'ouvert' || etape === 'parti'
  useEffect(() => {
    if (!attendRetour) return
    const suivre = () =>
      setEtape((actuelle) => suiteEnvoi(actuelle, document.hidden ? 'page_cachee' : 'page_visible'))
    document.addEventListener('visibilitychange', suivre)
    return () => document.removeEventListener('visibilitychange', suivre)
  }, [attendRetour])

  if (etat.phase === 'chargement') {
    return (
      <Page fiche titre="Compte rendu au vendeur" retour={retour}>
        <EtatChargement />
      </Page>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Page fiche titre="Compte rendu au vendeur" retour={retour}>
        <Message genre="erreur">Le compte rendu n'a pas pu être préparé. {etat.message}</Message>
      </Page>
    )
  }

  const { donnees, prepare, objet } = etat
  const { mandat, bien, contact } = donnees.affiche
  const enCours = mandat.etat === 'actif' && mandat.archived_at === null
  const telephone = contact?.telephones[0]
  const courriel = contact?.courriels[0]
  const lienPossible =
    canal === 'sms' && telephone !== undefined
      ? lienSmsAvecTexte(telephone, texte)
      : canal === 'courriel' && courriel !== undefined
        ? lienCourrielAvecTexte(courriel, objet, texte)
        : null
  const trop = texte.length > LONGUEUR_MAX_COMPTE_RENDU
  // Une variable restée vide (« {signature} » sans nom affiché) ne part pas chez le vendeur.
  const restantes = variablesRestantes(`${objet}\n${texte}`)
  const bloque = trop || restantes.length > 0
  const lien = bloque ? null : lienPossible

  async function copier() {
    if (restantes.length > 0) {
      notifier('erreur', 'Complétez le texte avant de le copier.')
      return
    }
    const reussi = await copierTexte(texte)
    if (reussi) {
      notifier('succes', 'Texte copié : collez-le dans votre messagerie')
      signaler('copier')
    } else notifier('erreur', 'Le navigateur a refusé la copie : sélectionnez le texte à la main.')
  }

  async function consigner() {
    if (texte.trim() === '' || bloque) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await consignerCompteRendu(exigerSupabase(), {
      mandatId: mandat.id,
      canal,
      texte,
      depuis: donnees.periode.jour,
      nbVisites: donnees.visites.length,
    })
    setEnvoi(false)
    if (!resultat.ok) {
      const message = `L'envoi n'a pas été consigné. ${resultat.erreur.message}`
      setEchec(message)
      // Au téléphone, la barre du bas a le regard : l'échec se dit aussi en bulle.
      if (telephoneSeul) notifier('erreur', message)
      return
    }
    notifier(
      'succes',
      `Compte rendu consigné. Le prochain est prévu le ${formaterDate(
        ajouterJours(aujourdhui, donnees.frequence),
      )}`,
    )
    navigate(`/mandats/${mandat.id}`)
  }

  const visitesEtDemandes = [
    donnees.visites.length === 0 ? 'Aucune visite' : accorder(donnees.visites.length, 'visite'),
    donnees.demandes === 0 ? 'aucune demande' : accorder(donnees.demandes, 'demande'),
  ].join(' · ')
  const depuis = formaterDateCourte(donnees.periode.jour, aujourdhui)
  const debutMandat = mandat.date_debut ?? mandat.date_signature

  const contenuResume = (
    <>
      <dl className="divide-y divide-bord">
        <Information nom="Début du mandat">
          {formaterDateCourte(debutMandat, aujourdhui)}
        </Information>
        <Information nom="Visites">
          {donnees.visites.length === 0 ? 'Aucune' : accorder(donnees.visites.length, 'visite')}{' '}
          {donnees.dernier === null ? 'depuis le début du mandat' : `depuis le ${depuis}`}
          {donnees.visitesPrevues > 0 && (
            <span className="block text-sm text-encre-douce">
              {accorder(donnees.visitesPrevues, 'autre prévue', 'autres prévues')}
            </span>
          )}
        </Information>
        <Information nom="Demandes">
          {donnees.demandes === 0 ? 'Aucune' : donnees.demandes}
        </Information>
        <Information nom="Retours">
          {donnees.visites.length === 0 ? (
            <span className="text-encre-douce">Aucun retour de visite</span>
          ) : (
            <ul className="flex flex-col gap-1 text-sm break-words">
              {donnees.visites.map((visite, rang) => (
                <li key={`${visite.date_activite}-${visite.heure}-${rang}`}>
                  {retourVisitePourVendeur(visite)}
                </li>
              ))}
            </ul>
          )}
        </Information>
      </dl>
      <p className="mt-3 rounded-lg bg-creux p-3 text-sm text-encre-douce">
        Relisez puis corrigez librement : rien n’est envoyé par le CRM.
      </p>
    </>
  )

  // Au téléphone, « Ce que le texte reprend » est replié sous le texte : son résumé suffit.
  const resume = telephoneSeul ? (
    <section className="rounded-2xl bg-surface px-4 ring-1 ring-bord">
      <Volet
        titre="Ce que le texte reprend"
        resume={visitesEtDemandes}
        ouvert={resumeOuvert}
        onBasculer={() => setResumeOuvert(!resumeOuvert)}
      >
        {contenuResume}
      </Volet>
    </section>
  ) : (
    <Carte titre="Ce que le texte reprend">{contenuResume}</Carte>
  )

  const barre = barreCompteRendu(etape, canal, lien !== null)
  const consignable = !envoi && !bloque && texte.trim() !== ''

  const choixCanal = (
    <ChoixSegmente
      libelle="Envoyer par"
      options={CANAUX_COMPTE_RENDU}
      valeur={canal}
      onChange={(valeur) => {
        setCanal(valeur)
        signaler('canal')
      }}
    />
  )

  const titre =
    contact === null ? 'Compte rendu au vendeur' : `Compte rendu à ${nomComplet(contact)}`
  const numero = mandat.numero.trim()
  const sousTitre = [
    bien === null ? 'Bien introuvable' : adresseBien(bien),
    donnees.dernier === null
      ? 'premier compte rendu'
      : `dernier compte rendu le ${formaterDateCourte(dateDuJour(new Date(donnees.dernier.envoye_le)), aujourdhui)}`,
    donnees.tache === null
      ? null
      : `prévu ${donnees.tache.echeance <= aujourdhui ? 'aujourd’hui' : `le ${formaterDateCourte(donnees.tache.echeance, aujourdhui)}`}`,
  ]
    .filter((morceau): morceau is string => morceau !== null)
    .join(' · ')

  // « Déjà envoyé ? Consigner l'envoi » : pour un message parti sans passer par ici.
  const dejaEnvoye = enCours && (
    <Bouton
      variante="discret"
      icone="succes"
      disabled={!consignable}
      onClick={() => void consigner()}
    >
      {envoi ? 'Consignation…' : 'Déjà envoyé ? Consigner l’envoi'}
    </Bouton>
  )

  return (
    <Page
      fiche
      titre={titre}
      enTete={
        <EnTetePage
          fil={[
            { libelle: 'Mandats', vers: '/biens?vue=mandats' },
            { libelle: numero === '' ? 'Mandat' : `n° ${numero}`, vers: retour.vers },
            { libelle: 'Compte rendu' },
          ]}
          titre={titre}
          sousTitre={sousTitre}
          {...(telephoneSeul || !enCours ? {} : { autresActions: dejaEnvoye })}
        />
      }
    >
      {!enCours && (
        <Message genre="info">
          Ce mandat est terminé : il n'y a plus de compte rendu à envoyer.
        </Message>
      )}
      {contact === null && (
        <Message genre="info">
          Le vendeur n’est pas connu : rattachez le mandat à un projet de vente pour lui écrire
          d’ici. Le texte peut être copié.
        </Message>
      )}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21.25rem]">
        <section className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="text-lg font-bold tracking-tight text-encre">Texte à envoyer</h2>
            {enCours && <div className="max-md:hidden">{choixCanal}</div>}
          </div>
          <ChampTexteLong
            libelle="Texte à envoyer"
            libelleMasque
            aide="Le texte grandit avec ce que vous écrivez : relisez-le en entier."
            value={texte}
            onChange={(evenement) => {
              setTexte(evenement.target.value)
              signaler('texte')
            }}
            rows={10}
            hauteurAuto
            erreur={
              trop
                ? `${LONGUEUR_MAX_COMPTE_RENDU} caractères au plus.`
                : texte.trim() === ''
                  ? 'Le texte est vide.'
                  : restantes.length > 0
                    ? `À compléter avant l’envoi : ${restantes.map((nom) => `{${nom}}`).join(', ')}. La fiche ne le dit pas : écrivez-le à la place.`
                    : undefined
            }
          />
          {texte !== prepare && (
            <div>
              <Bouton variante="discret" icone="retablir" onClick={() => setTexte(prepare)}>
                Revenir au texte préparé
              </Bouton>
            </div>
          )}
          {enCours && (
            <>
              {canal === 'sms' && telephone === undefined && (
                <p className="text-sm text-alerte">
                  Le vendeur n'a pas de numéro : copiez le texte, ou choisissez le courriel.
                </p>
              )}
              {canal === 'courriel' && courriel === undefined && (
                <p className="text-sm text-alerte">
                  Le vendeur n'a pas d'adresse de courriel : copiez le texte, ou choisissez le SMS.
                </p>
              )}
              {echec !== null && <Message genre="erreur">{echec}</Message>}
              {/* Tablette et ordinateur : les gestes sous le texte, à droite (maquette b08). */}
              <div className="hidden flex-col gap-2 md:flex">
                <div className="flex flex-wrap justify-end gap-2">
                  <Bouton variante="secondaire" icone="copier" onClick={() => void copier()}>
                    Copier le texte
                  </Bouton>
                  {lien !== null && (
                    <LienBouton
                      icone={canal === 'sms' ? 'sms' : 'courriel'}
                      href={lien}
                      variante="secondaire"
                      onClick={() => signaler('ouvrir')}
                    >
                      {canal === 'sms' ? 'Ouvrir dans Messages' : 'Ouvrir dans la messagerie'}
                    </LienBouton>
                  )}
                  <Bouton
                    variante="principal"
                    icone="succes"
                    disabled={!consignable}
                    onClick={() => void consigner()}
                  >
                    {envoi ? 'Consignation…' : 'Consigner l’envoi'}
                  </Bouton>
                </div>
                <p role="status" className="text-right text-sm text-encre-douce">
                  {ouvert
                    ? `Le message est parti ? Consignez-le : il entre au journal et le prochain compte rendu est prévu dans ${donnees.frequence} jours.`
                    : 'Envoyez le message depuis votre téléphone ou votre messagerie, puis consignez-le ici.'}
                </p>
              </div>
              {/* Téléphone : un recours si la question ne vient pas (message envoyé autrement). */}
              {barre.mode === 'preparation' && <div className="md:hidden">{dejaEnvoye}</div>}
            </>
          )}
        </section>
        <div className="flex flex-col gap-4">{resume}</div>
      </div>
      {enCours && (
        <BarreActionsFiche libelle="Envoyer le compte rendu">
          {barre.mode === 'question' ? (
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p role="status" className="text-base font-semibold text-encre">
                Message envoyé ?
              </p>
              <div className="flex gap-2">
                <div className="flex shrink-0 whitespace-nowrap">
                  <Bouton variante="secondaire" onClick={() => signaler('pas_encore')}>
                    Pas encore
                  </Bouton>
                </div>
                <div className="flex min-w-0 flex-1">
                  <Bouton
                    variante="principal"
                    icone="succes"
                    pleineLargeur
                    disabled={!consignable}
                    onClick={() => void consigner()}
                  >
                    {envoi ? 'Consignation…' : 'Consigner l’envoi'}
                  </Bouton>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {choixCanal}
              <div className="flex gap-2">
                <div className="flex min-w-0 flex-1">
                  <Bouton
                    variante={barre.principal === 'copier' ? 'principal' : 'secondaire'}
                    icone="copier"
                    pleineLargeur
                    onClick={() => void copier()}
                  >
                    Copier
                  </Bouton>
                </div>
                {barre.ouvrir !== null && lien !== null && (
                  <div className="flex min-w-0 flex-[2] [&>a]:w-full">
                    <LienBouton
                      icone={canal === 'sms' ? 'sms' : 'courriel'}
                      href={lien}
                      variante="principal"
                      onClick={() => signaler('ouvrir')}
                    >
                      {barre.ouvrir}
                    </LienBouton>
                  </div>
                )}
              </div>
            </div>
          )}
        </BarreActionsFiche>
      )}
    </Page>
  )
}
