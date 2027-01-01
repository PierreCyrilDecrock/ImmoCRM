import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import BarreEtapes from '../components/BarreEtapes'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import Information from '../components/Information'
import LienAction from '../components/LienAction'
import LienBouton from '../components/LienBouton'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import type { ElementMenu } from '../components/MenuActions'
import Message from '../components/Message'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import SectionJournal from '../features/activites/SectionJournal'
import { nomComplet, type Contact } from '../features/contacts/contacts'
import { CLASSES_LIEN } from '../features/contacts/coordonnees'
import { appelFiche } from '../features/liens/appel-fiche'
import { titreFicheMandat, titreMandat } from '../features/mandats/regles-mandat'
import HistoriqueIllisible from '../features/historique/HistoriqueIllisible'
import { useHistorique } from '../features/historique/use-historique'
import { useFenetreEchange } from '../features/saisie/fenetre-echange'
import { useChangementEtapeTransaction } from '../features/transactions/changement-etape-transaction'
import CarteVigilance from '../features/transactions/CarteVigilance'
import {
  avancementPieces,
  echeancierDossier,
  rangSuivant,
  type EcheanceVente,
  type PieceVente,
} from '../features/transactions/echeancier'
import EcheancierVente from '../features/transactions/EcheancierVente'
import FenetreAnnulationTransaction from '../features/transactions/FenetreAnnulationTransaction'
import FenetreEcheance from '../features/transactions/FenetreEcheance'
import FenetreEncaissement from '../features/transactions/FenetreEncaissement'
import FenetreModifierTransaction from '../features/transactions/FenetreModifierTransaction'
import FenetrePiece from '../features/transactions/FenetrePiece'
import FenetreVigilance from '../features/transactions/FenetreVigilance'
import {
  criteresPassageVente,
  LIBELLES_ONGLETS_VENTE,
  ONGLETS_VENTE,
  resumeHonorairesVente,
  type OngletVente,
} from '../features/transactions/fiche-vente'
import { partiesCourtes } from '../features/transactions/liste-ventes'
import PiecesVente from '../features/transactions/PiecesVente'
import { CHAMPS_DATES_VENTE, reportsVente } from '../features/transactions/reports-vente'
import {
  attentePassage,
  ETAPES_TRANSACTION,
  estEtapeTransaction,
  genreEtatTransaction,
  libelleEtapeTransaction,
  libelleEtatTransaction,
  libelleMotifAnnulation,
  rangEtape,
  repereEtapeFrise,
  titreLienProjet,
} from '../features/transactions/regles-transaction'
import {
  lireTransactionAffichee,
  type TransactionAffichee,
} from '../features/transactions/transactions'
import { useDossierVente } from '../features/transactions/use-dossier-vente'
import { dateDuJour, formaterDate } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { etatsEtapes, titrePassage } from '../lib/etapes'
import { useOngletFiche, useRaccourcisFiche, useTitreChargement } from '../lib/fiche'
import { formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; affichee: TransactionAffichee }

type Fenetre =
  | { genre: 'modifier' | 'encaisser' | 'annuler' | 'vigilance' }
  | { genre: 'echeance'; echeance: EcheanceVente | null }
  | { genre: 'piece'; piece: PieceVente | null }

const RETOUR = { vers: '/ventes', libelle: 'Ventes' }
const PANNEAU = 'onglets-fiche-vente'

/** Un nom qui mène à sa fiche (le projet de la personne, sinon son contact). */
function NomLie({ nom, vers }: { nom: string; vers: string | null }) {
  if (vers === null) return <>{nom}</>
  return (
    <Link
      to={vers}
      className="relative font-medium text-encre underline-offset-2 before:absolute before:inset-x-0 before:-inset-y-3.5 before:content-[''] hover:underline"
    >
      {nom}
    </Link>
  )
}

/**
 * Fiche d'une vente (étape H.13, maquette p05), de l'offre acceptée à l'encaissement des
 * honoraires. En-tête sur toute la largeur : le fil « Ventes › Bernard → Lemoine », l'état et
 * le prix au-dessus de l'adresse en titre, « vendeur → acquéreur » dessous (chaque nom mène à
 * son projet) ; Modifier, « Consigner un échange » (bleu) et le menu « … » (Honoraires
 * encaissés…, Annuler la vente…). Puis la frise datée (« Compromis · signé le 5 déc. »),
 * « Pour passer à Financement : » et ses critères, et le bouton, gris et daté tant que court
 * la rétractation (règle 14). Enfin les onglets, gardés dans l'adresse (touches 1 à 5) :
 * Échéancier (avec la vigilance sur l'origine des fonds et les honoraires), Pièces du
 * dossier « 4/6 », Parties et notaires, Honoraires, Activité. Mêmes fonctions de la base,
 * mêmes règles (`regles-transaction.ts`).
 */
export default function FicheTransaction() {
  const { id = '' } = useParams()
  // Pendant la lecture : le titre de la ligne touchée, sinon « Vente ».
  const titreChargement = useTitreChargement('Vente')
  const telephone = useTailleEcran() === 'telephone'
  const aujourdhui = dateDuJour()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const toutRelire = () => setVersion((v) => v + 1)
  const changement = useChangementEtapeTransaction(toutRelire)
  // « Consigner un échange » : la fenêtre en trois étapes (étape H.4).
  const echange = useFenetreEchange(toutRelire)
  const dossierVente = useDossierVente(id, version)
  const [onglet, choisirOnglet] = useOngletFiche(ONGLETS_VENTE)
  // Les dates repoussées (étape J.9) : lues avec l'onglet Échéancier, sans le retarder.
  const echeanceIds =
    onglet === 'echeancier' && dossierVente.phase === 'pret'
      ? dossierVente.dossier.echeances.map((echeance) => echeance.id)
      : null
  const datesVente = useHistorique(
    echeanceIds === null ? null : { objet: 'transactions', ids: [id], champs: CHAMPS_DATES_VENTE },
    version,
  )
  const datesEcheances = useHistorique(
    echeanceIds === null
      ? null
      : { objet: 'transactions_echeances', ids: echeanceIds, champs: ['echeance_le'] },
    version,
  )
  useRaccourcisFiche({ onglets: ONGLETS_VENTE, choisir: choisirOnglet, parcours: null })
  const fait = () => {
    setFenetre(null)
    toutRelire()
  }

  useEffect(() => {
    let actif = true
    void lireTransactionAffichee(exigerSupabase(), id).then((lu) => {
      if (!actif) return
      setEtat(
        lu.ok
          ? { phase: 'pret', affichee: lu.donnees }
          : { phase: 'erreur', message: lu.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [id, version])

  if (etat.phase === 'chargement') {
    return (
      <Page fiche titre={titreChargement} retour={RETOUR}>
        <EtatChargement silhouettes="fiche-tuiles" />
      </Page>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Page fiche titre="Vente" retour={RETOUR}>
        <Message genre="erreur">La vente n'a pas pu être ouverte. {etat.message}</Message>
      </Page>
    )
  }

  const { affichee } = etat
  const { transaction, bien, mandat, vendeur, acquereur, coAcquereur } = affichee
  const archivee = transaction.archived_at !== null
  const enCours = transaction.etat === 'en_cours' && !archivee
  const adresse = titreFicheMandat(bien)
  const rang = rangEtape(transaction.etape)
  const suivante = ETAPES_TRANSACTION[rang + 1]
  // Tant qu'un délai court, le bouton dit quand l'étape suivante sera possible (règle 14).
  const attente =
    enCours && suivante !== undefined
      ? attentePassage(transaction, suivante.valeur, aujourdhui)
      : null
  const annulable = enCours && transaction.acte_le === null
  const aEncaisser = enCours && transaction.etape === 'honoraires'
  const corrigible = transaction.etat === 'vendue' && !archivee
  const dossier = dossierVente.phase === 'pret' ? dossierVente.dossier : null
  const pieces = dossier === null ? null : avancementPieces(dossier.pieces)
  const honoraires = resumeHonorairesVente(transaction, aujourdhui)
  const echeancier =
    dossier === null ? null : echeancierDossier(transaction, dossier.echeances, aujourdhui)
  // Une seule des deux suites compterait mal les reports : il faut les deux.
  const reports =
    dossier !== null &&
    echeancier !== null &&
    datesVente.phase === 'pret' &&
    datesEcheances.phase === 'pret'
      ? reportsVente(
          [...echeancier.passe, ...echeancier.aVenir],
          dossier.echeances,
          [...datesVente.lignes, ...datesEcheances.lignes],
          aujourdhui,
        )
      : undefined

  // Les acquéreurs, à appeler sur un retard ; l'échange se consigne sur le bien de la vente.
  const acquereurs = [acquereur, coAcquereur].filter(
    (contact): contact is Contact => contact !== null,
  )
  const appelAcquereur = appelFiche(acquereurs, 'acquéreur introuvable')
  const personnes = [...acquereurs, ...(vendeur === null ? [] : [vendeur])]
  const consigner =
    archivee || bien === null
      ? undefined
      : () => echange.ouvrir({ fiche: { bien }, contacts: personnes })

  const versProjetVendeur =
    transaction.projet_vendeur_id !== null
      ? `/projets/vendeurs/${transaction.projet_vendeur_id}`
      : vendeur === null
        ? null
        : `/contacts/${vendeur.id}`
  const versProjetAcquereur =
    transaction.projet_acquereur_id !== null
      ? `/projets/acquereurs/${transaction.projet_acquereur_id}`
      : acquereur === null
        ? null
        : `/contacts/${acquereur.id}`

  const menu: ElementMenu[] = [
    ...(telephone && enCours
      ? [
          {
            libelle: 'Modifier',
            icone: 'modifier' as const,
            onChoisir: () => setFenetre({ genre: 'modifier' }),
          },
        ]
      : []),
    ...(aEncaisser
      ? [
          {
            libelle: 'Honoraires encaissés…',
            icone: 'succes' as const,
            onChoisir: () => setFenetre({ genre: 'encaisser' }),
          },
        ]
      : []),
    ...(corrigible
      ? [
          {
            libelle: 'Corriger l’encaissement',
            icone: 'modifier' as const,
            onChoisir: () => setFenetre({ genre: 'encaisser' }),
          },
        ]
      : []),
    ...(annulable
      ? [
          {
            libelle: 'Annuler la vente…',
            icone: 'fermer' as const,
            onChoisir: () => setFenetre({ genre: 'annuler' }),
          },
        ]
      : []),
  ]

  const libelleSuivante = suivante === undefined ? null : suivante.libelle
  const frise = (
    <div className="rounded-2xl bg-creux/60 p-4 ring-1 ring-bord md:p-5">
      <BarreEtapes
        etapes={etatsEtapes(ETAPES_TRANSACTION, transaction.etape, transaction.etat === 'vendue')}
        anciennete={
          enCours
            ? { ...repereEtapeFrise(transaction, aujourdhui), alerte: false, datee: true }
            : undefined
        }
        passage={
          enCours
            ? {
                titre:
                  libelleSuivante === null
                    ? 'Pour conclure la vente'
                    : titrePassage(libelleSuivante),
                criteres: criteresPassageVente(
                  transaction,
                  suivante?.valeur ?? null,
                  dossier?.echeances ?? [],
                  aujourdhui,
                ),
              }
            : undefined
        }
        attente={
          attente === null
            ? undefined
            : { libelle: attente.libelle, explication: attente.explication }
        }
        suivante={
          !enCours
            ? undefined
            : suivante === undefined
              ? {
                  libelle: 'Honoraires encaissés',
                  onPasser: () => setFenetre({ genre: 'encaisser' }),
                  principal: true,
                }
              : {
                  libelle: suivante.libelle,
                  onPasser: () => changement.demander(transaction, suivante.valeur),
                  desactive: changement.enCours !== null,
                  principal: true,
                }
        }
        choix={
          enCours
            ? {
                onChoisir: (valeur) => {
                  if (estEtapeTransaction(valeur)) changement.demander(transaction, valeur)
                },
                desactive: changement.enCours !== null,
              }
            : undefined
        }
      />
    </div>
  )

  const carteHonoraires = (enTete: boolean) => (
    <Carte titre="Honoraires">
      <dl className="divide-y divide-bord">
        <Information nom="Prévus">{honoraires.prevus}</Information>
        <Information nom={honoraires.encaissement.nom}>
          {honoraires.encaissement.valeur}
          {honoraires.ecart !== null && (
            <span className="block text-sm text-encre-douce">{honoraires.ecart}</span>
          )}
        </Information>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {aEncaisser && (
          <Bouton
            variante={enTete ? 'secondaire' : 'principal'}
            icone="succes"
            onClick={() => setFenetre({ genre: 'encaisser' })}
          >
            Honoraires encaissés…
          </Bouton>
        )}
        {corrigible && (
          <Bouton variante="secondaire" onClick={() => setFenetre({ genre: 'encaisser' })}>
            Corriger l’encaissement
          </Bouton>
        )}
        {enCours && !aEncaisser && (
          <p className="text-sm text-encre-douce">
            « Honoraires encaissés… » viendra une fois l’acte signé.
          </p>
        )}
      </div>
    </Carte>
  )

  const liens = (
    <Liste>
      {bien !== null && (
        <LigneListe
          icone="biens"
          titre={bien.adresse}
          titreSurDeuxLignes
          detail="Bien"
          vers={`/biens/${bien.id}`}
        />
      )}
      {mandat !== null && (
        <LigneListe
          icone="document"
          titre={titreMandat(mandat)}
          detail="Mandat"
          vers={`/mandats/${mandat.id}`}
        />
      )}
      {vendeur !== null && (
        <LigneListe
          icone="contacts"
          titre={nomComplet(vendeur)}
          detail="Vendeur"
          vers={`/contacts/${vendeur.id}`}
        />
      )}
      {transaction.projet_vendeur_id !== null && (
        <LigneListe
          icone="pipelines"
          titre={titreLienProjet('vente', vendeur === null ? null : nomComplet(vendeur))}
          vers={`/projets/vendeurs/${transaction.projet_vendeur_id}`}
        />
      )}
      {acquereur !== null && (
        <LigneListe
          icone="contacts"
          titre={nomComplet(acquereur)}
          detail="Acquéreur"
          vers={`/contacts/${acquereur.id}`}
        />
      )}
      {coAcquereur !== null && (
        <LigneListe
          icone="contacts"
          titre={nomComplet(coAcquereur)}
          detail="Co-acquéreur"
          vers={`/contacts/${coAcquereur.id}`}
        />
      )}
      {transaction.projet_acquereur_id !== null && (
        <LigneListe
          icone="pipelines"
          titre={titreLienProjet('achat', acquereur === null ? null : nomComplet(acquereur))}
          vers={`/projets/acquereurs/${transaction.projet_acquereur_id}`}
        />
      )}
    </Liste>
  )

  const notaires = (
    <Carte
      titre="Notaires"
      action={
        enCours ? (
          <Bouton
            variante="discret"
            icone="modifier"
            onClick={() => setFenetre({ genre: 'modifier' })}
          >
            Modifier
          </Bouton>
        ) : undefined
      }
    >
      <dl className="divide-y divide-bord">
        {(
          [
            ['Du vendeur', affichee.notaireVendeur],
            ['De l’acquéreur', affichee.notaireAcquereur],
          ] as const
        ).map(([nom, notaire]) => (
          <Information key={nom} nom={nom}>
            {notaire === null ? (
              <span className="text-encre-douce">{enCours ? 'À choisir' : 'Non renseigné'}</span>
            ) : (
              // Zone de 44 px de haut autour du nom (recette G.7).
              <a className={CLASSES_LIEN} href={`#/contacts/${notaire.id}`}>
                {nomComplet(notaire)}
              </a>
            )}
          </Information>
        ))}
      </dl>
    </Carte>
  )

  const leDossier = (
    <Carte titre="Le dossier">
      <dl className="divide-y divide-bord">
        <Information nom="Prix de vente">{formaterPrix(transaction.prix_vente)}</Information>
        <Information nom="Financement">
          {transaction.sans_pret
            ? 'Sans prêt'
            : transaction.accord_pret_le !== null
              ? 'Prêt accordé'
              : 'Avec prêt, accord attendu'}
        </Information>
        {transaction.etat === 'annulee' && (
          <Information nom="Motif de l’annulation">
            {libelleMotifAnnulation(transaction.motif_annulation) || 'Non précisé'}
            {transaction.motif_annulation_detail !== '' && (
              <span className="block text-sm break-words text-encre-douce">
                {transaction.motif_annulation_detail}
              </span>
            )}
          </Information>
        )}
        {transaction.notes !== '' && (
          <Information nom="Notes">
            <span className="break-words whitespace-pre-wrap">{transaction.notes}</span>
          </Information>
        )}
      </dl>
    </Carte>
  )

  const erreurDossier = dossierVente.phase === 'erreur' && (
    <Message genre="erreur">
      L’échéancier et les pièces n’ont pas pu être lus. {dossierVente.message}
    </Message>
  )

  function contenuOnglet(choisi: OngletVente): ReactNode {
    switch (choisi) {
      case 'echeancier':
        return (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[3fr_2fr]">
            <div className="flex min-w-0 flex-col gap-4">
              {erreurDossier}
              {dossierVente.phase === 'chargement' && <EtatChargement />}
              {dossier !== null && echeancier !== null && (
                <EcheancierVente
                  {...echeancier}
                  reports={reports}
                  aujourdhui={aujourdhui}
                  modifiable={enCours}
                  compromisSigne={transaction.compromis_le !== null}
                  delaisProposes={dossier.echeances.length > 0}
                  onOuvrir={(echeanceId) => {
                    const echeance = dossier.echeances.find((ligne) => ligne.id === echeanceId)
                    if (echeance !== undefined) setFenetre({ genre: 'echeance', echeance })
                  }}
                  onAjouter={() => setFenetre({ genre: 'echeance', echeance: null })}
                  actionRetard={
                    <LienBouton
                      variante="secondaire"
                      icone="telephone"
                      href={appelAcquereur.lien}
                      aria-label={appelAcquereur.annonce}
                    >
                      Appeler l’acquéreur
                    </LienBouton>
                  }
                />
              )}
              {(datesVente.phase === 'erreur' || datesEcheances.phase === 'erreur') && (
                <HistoriqueIllisible
                  reessayer={() => {
                    if (datesVente.phase === 'erreur') datesVente.reessayer()
                    if (datesEcheances.phase === 'erreur') datesEcheances.reessayer()
                  }}
                />
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              {dossier !== null && (
                <CarteVigilance
                  transaction={transaction}
                  pieces={dossier.pieces}
                  modifiable={!archivee && transaction.etat !== 'annulee'}
                  onNoter={() => setFenetre({ genre: 'vigilance' })}
                />
              )}
              {carteHonoraires(true)}
            </div>
          </div>
        )
      case 'pieces':
        return (
          <>
            {erreurDossier}
            {dossierVente.phase === 'chargement' && <EtatChargement />}
            {dossier !== null && (
              <PiecesVente
                pieces={dossier.pieces}
                aujourdhui={aujourdhui}
                modifiable={!archivee && transaction.etat !== 'annulee'}
                onOuvrir={(piece) => setFenetre({ genre: 'piece', piece })}
                onAjouter={() => setFenetre({ genre: 'piece', piece: null })}
                onChange={toutRelire}
              />
            )}
          </>
        )
      case 'parties':
        return (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-4">{liens}</div>
            <div className="flex min-w-0 flex-col gap-4">
              {notaires}
              {leDossier}
            </div>
          </div>
        )
      case 'honoraires':
        return (
          <div className="flex max-w-2xl flex-col gap-4">
            {carteHonoraires(false)}
            <p className="text-sm text-encre-douce">
              Une fois notés, les honoraires encaissés apparaissent dans{' '}
              <Link
                to="/finances"
                className="relative font-medium text-accent-texte before:absolute before:inset-x-0 before:-inset-y-3.5 before:content-[''] hover:underline"
              >
                Commissions et frais
              </Link>
              .
            </p>
          </div>
        )
      case 'activite':
        return bien === null ? (
          <p className="text-base text-encre-douce">Le bien de la vente est introuvable.</p>
        ) : (
          <>
            <p className="text-sm text-encre-douce">
              Les échanges consignés sur le bien de la vente, avec l’une ou l’autre des parties.
            </p>
            <SectionJournal bien={bien} version={version} onChangement={toutRelire} historique />
          </>
        )
    }
  }

  const compteurDe: Partial<Record<OngletVente, number | string | null>> = {
    pieces: pieces === null || pieces.total === 0 ? null : `${pieces.recues}/${pieces.total}`,
  }

  return (
    <Page
      fiche
      titre={adresse}
      titreOnglet={`Vente · ${adresse}`}
      enTete={
        <EnTetePage
          fil={[RETOUR, { libelle: partiesCourtes(vendeur, acquereur) }]}
          surtitre={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Etiquette genre={genreEtatTransaction(transaction.etat)}>
                {libelleEtatTransaction(transaction.etat)}
              </Etiquette>
              <span>Vente à {formaterPrix(transaction.prix_vente)}</span>
            </span>
          }
          titre={adresse}
          sousTitre={
            <span className="break-words">
              <span className="inline-block">
                <NomLie
                  nom={vendeur === null ? 'Vendeur inconnu' : nomComplet(vendeur)}
                  vers={versProjetVendeur}
                />
                {' '}
              </span>
              <span aria-hidden="true">→&nbsp;</span>
              <span className="sr-only">; </span>
              <span className="inline-block">
                <NomLie
                  nom={acquereur === null ? 'Acquéreur inconnu' : nomComplet(acquereur)}
                  vers={versProjetAcquereur}
                />
                {coAcquereur !== null && ` et ${nomComplet(coAcquereur)}`}
              </span>
            </span>
          }
          {...(telephone || !enCours
            ? {}
            : {
                autresActions: (
                  <Bouton variante="secondaire" onClick={() => setFenetre({ genre: 'modifier' })}>
                    Modifier
                  </Bouton>
                ),
              })}
          {...(telephone || consigner === undefined
            ? {}
            : {
                action: (
                  <Bouton icone="journal" onClick={consigner}>
                    Consigner un échange
                  </Bouton>
                ),
              })}
          {...(menu.length === 0
            ? {}
            : { menu: { libelle: 'Autres actions sur la vente', elements: menu } })}
        >
          {frise}
          <Onglets
            libelle="Rubriques de la vente"
            forme="soulignee"
            options={ONGLETS_VENTE.map((valeur) => ({
              valeur,
              libelle: LIBELLES_ONGLETS_VENTE[valeur],
              compteur: compteurDe[valeur],
            }))}
            valeur={onglet}
            onChange={choisirOnglet}
            panneau={PANNEAU}
          />
        </EnTetePage>
      }
    >
      {archivee && (
        <Message genre="info">
          Cette vente est archivée depuis le {formaterDate(transaction.archived_at ?? '')}.
        </Message>
      )}
      {enCours &&
        !transaction.sans_pret &&
        rang >= rangEtape('financement') &&
        transaction.accord_pret_le === null && (
          <p className="text-sm text-alerte">
            L’accord de prêt n’est pas noté : l’acte ne peut pas être signé sans lui.
          </p>
        )}
      {transaction.etat === 'annulee' && (
        <p className="text-sm text-encre-douce">
          Étape « {libelleEtapeTransaction(transaction.etape)} » au moment de l’annulation.
        </p>
      )}
      <div
        id={PANNEAU}
        role="tabpanel"
        aria-labelledby={`${PANNEAU}-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {contenuOnglet(onglet)}
      </div>

      {telephone && (
        <BarreActionsFiche libelle={`Actions sur la vente ${adresse}`}>
          <div className="flex flex-[2]">
            <LienAction
              libelle="Appeler"
              icone="telephone"
              variante="secondaire"
              href={appelAcquereur.lien}
              annonce={appelAcquereur.annonce}
            />
          </div>
          <LienAction
            libelle="Consigner"
            icone="journal"
            variante="principal"
            onClick={consigner}
          />
        </BarreActionsFiche>
      )}

      {changement.fenetre}
      {echange.fenetre}
      {fenetre?.genre === 'modifier' && (
        <FenetreModifierTransaction
          transaction={transaction}
          notaires={{
            vendeur: affichee.notaireVendeur === null ? null : nomComplet(affichee.notaireVendeur),
            acquereur:
              affichee.notaireAcquereur === null ? null : nomComplet(affichee.notaireAcquereur),
          }}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
      {fenetre?.genre === 'encaisser' && (
        <FenetreEncaissement
          transaction={transaction}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
      {fenetre?.genre === 'annuler' && (
        <FenetreAnnulationTransaction
          transaction={transaction}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
      {fenetre?.genre === 'vigilance' && (
        <FenetreVigilance
          transaction={transaction}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
      {fenetre?.genre === 'echeance' && (
        <FenetreEcheance
          transactionId={transaction.id}
          echeance={fenetre.echeance}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
      {fenetre?.genre === 'piece' && (
        <FenetrePiece
          transactionId={transaction.id}
          piece={fenetre.piece}
          rang={dossier === null ? 0 : rangSuivant(dossier.pieces)}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
    </Page>
  )
}
