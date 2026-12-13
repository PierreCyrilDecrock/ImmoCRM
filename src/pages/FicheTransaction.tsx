import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import BarreEtapes from '../components/BarreEtapes'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import Icone from '../components/Icone'
import Information from '../components/Information'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import MenuActions from '../components/MenuActions'
import Message from '../components/Message'
import Page from '../components/Page'
import { nomComplet } from '../features/contacts/contacts'
import { titreFicheMandat, titreMandat } from '../features/mandats/regles-mandat'
import { adresseCourte } from '../features/projets/carte-pipeline'
import {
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
import PiecesVente from '../features/transactions/PiecesVente'
import { useDossierVente } from '../features/transactions/use-dossier-vente'
import { useChangementEtapeTransaction } from '../features/transactions/changement-etape-transaction'
import {
  attentePassage,
  ETAPES_TRANSACTION,
  estEtapeTransaction,
  genreEtatTransaction,
  libelleEtapeTransaction,
  libelleEtatTransaction,
  libelleMotifAnnulation,
  lignePartiesVente,
  rangEtape,
  repereEtapeFrise,
  resumeEncaissement,
  resumeHonorairesTransaction,
  titreLienProjet,
} from '../features/transactions/regles-transaction'
import {
  lireTransactionAffichee,
  type TransactionAffichee,
} from '../features/transactions/transactions'
import { dateDuJour, formaterDate } from '../lib/dates'
import { etatsEtapes } from '../lib/etapes'
import { formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'
import { CLASSES_LIEN } from '../features/contacts/coordonnees'
import { useTitreChargement } from '../lib/fiche'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; affichee: TransactionAffichee }

type Fenetre =
  | { genre: 'modifier' | 'encaisser' | 'annuler' | 'vigilance' }
  | { genre: 'echeance'; echeance: EcheanceVente | null }
  | { genre: 'piece'; piece: PieceVente | null }

const RETOUR = { vers: '/pipelines', libelle: 'Pipelines' }

/**
 * Fiche d'une transaction (étape 2.3) : la vente d'un bien, de l'offre acceptée à
 * l'encaissement des honoraires. Titrée par l'adresse du bien, le prix et les parties dessous
 * (règle 13). Sa frise d'étapes porte la date de l'étape franchie (« Compromis · signé le
 * 8 déc. ») et un bouton qui dit quand l'étape suivante sera possible tant qu'un délai court
 * (règle 14). Une vente en cours se modifie, change d'étape, s'annule avant l'acte (avec son
 * motif) et se conclut à l'encaissement des honoraires.
 *
 * Le dossier (étapes 2.4 et G.3) : un seul échéancier réunit les étapes faites et les
 * échéances à venir, seul endroit où s'écrivent les dates (règle 4) ; chaque échéance se
 * modifie, avec sa tâche. « Le dossier » ne garde que ce qui n'est pas une date (prix,
 * honoraires, financement, notes), puis les liens, les notaires et la checklist des pièces
 * adaptée au type de bien, avec la vigilance sur l'origine des fonds.
 */
export default function FicheTransaction() {
  const { id = '' } = useParams()
  // Pendant la lecture : le titre de la ligne touchée, sinon « Transaction ».
  const titreChargement = useTitreChargement('Transaction')
  const aujourdhui = dateDuJour()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const toutRelire = () => setVersion((v) => v + 1)
  const changement = useChangementEtapeTransaction(toutRelire)
  const dossierVente = useDossierVente(id, version)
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
      <Page fiche titre="Transaction" retour={RETOUR}>
        <Message genre="erreur">La transaction n'a pas pu être ouverte. {etat.message}</Message>
      </Page>
    )
  }

  const { affichee } = etat
  const { transaction, bien, mandat, vendeur, acquereur, coAcquereur } = affichee
  const enCours = transaction.etat === 'en_cours' && transaction.archived_at === null
  const adresse = titreFicheMandat(bien)
  const titre = bien === null ? 'Vente' : `Vente — ${adresseCourte(bien)}`
  const rang = rangEtape(transaction.etape)
  const suivante = ETAPES_TRANSACTION[rang + 1]
  // Tant qu'un délai court, le bouton dit quand l'étape suivante sera possible (règle 14).
  const attente =
    enCours && suivante !== undefined
      ? attentePassage(transaction, suivante.valeur, aujourdhui)
      : null
  const nomVendeur = vendeur === null ? null : nomComplet(vendeur)
  const nomAcquereur = acquereur === null ? null : nomComplet(acquereur)
  const annulable = enCours && transaction.acte_le === null

  const elementsMenu = [
    ...(transaction.etape === 'honoraires'
      ? [
          {
            libelle: 'Honoraires encaissés…',
            icone: 'succes' as const,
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

  const enTete = (
    <div className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-encre-douce">
          <Etiquette genre={genreEtatTransaction(transaction.etat)}>
            {libelleEtatTransaction(transaction.etat)}
          </Etiquette>
        </p>
        <h1
          title={adresse}
          className="line-clamp-2 text-titre-fiche leading-tight font-bold tracking-tight break-words text-encre md:text-titre"
        >
          {adresse}
        </h1>
        <p className="text-base font-semibold text-encre">
          Vente à {formaterPrix(transaction.prix_vente)}
        </p>
        <p className="text-sm break-words text-encre-douce">
          {/* Chaque partie se replie d'un bloc : un nom n'est jamais coupé du sien. */}
          {lignePartiesVente(
            nomVendeur,
            nomAcquereur,
            coAcquereur === null ? null : nomComplet(coAcquereur),
          )
            .split(' → ')
            .map((partie, rang) => (
              <span key={partie} className="inline-block">
                {rang > 0 && <span aria-hidden="true">→&nbsp;</span>}
                {rang > 0 && <span className="sr-only">; </span>}
                {partie}
                {rang === 0 && '\u00a0'}
              </span>
            ))}
        </p>
      </div>
      {transaction.etat === 'vendue' && transaction.archived_at === null && (
        <div className="flex shrink-0 gap-2">
          <Bouton variante="secondaire" onClick={() => setFenetre({ genre: 'encaisser' })}>
            <Icone nom="modifier" className="size-5 md:hidden" />
            <span className="max-md:sr-only">Corriger l’encaissement</span>
          </Bouton>
        </div>
      )}
      {enCours && (
        <div className="flex shrink-0 gap-2">
          <Bouton variante="secondaire" onClick={() => setFenetre({ genre: 'modifier' })}>
            <Icone nom="modifier" className="size-5 md:hidden" />
            <span className="max-md:sr-only">Modifier</span>
          </Bouton>
          {elementsMenu.length > 0 && (
            <MenuActions libelle="Autres actions sur la transaction" elements={elementsMenu} />
          )}
        </div>
      )}
    </div>
  )

  const frise = (
    <Carte>
      <BarreEtapes
        etapes={etatsEtapes(ETAPES_TRANSACTION, transaction.etape, transaction.etat === 'vendue')}
        anciennete={
          enCours
            ? { ...repereEtapeFrise(transaction, aujourdhui), alerte: false, datee: true }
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
    </Carte>
  )

  const dossier = (
    <Carte titre="Le dossier">
      <dl className="divide-y divide-bord">
        <Information nom="Prix de vente">{formaterPrix(transaction.prix_vente)}</Information>
        <Information nom="Honoraires">{resumeHonorairesTransaction(transaction)}</Information>
        <Information nom="Encaissement">{resumeEncaissement(transaction)}</Information>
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
          vers={`/plus/mandats/${mandat.id}`}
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
          titre={titreLienProjet('vente', nomVendeur)}
          vers={`/pipelines/vendeurs/${transaction.projet_vendeur_id}`}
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
          titre={titreLienProjet('achat', nomAcquereur)}
          vers={`/pipelines/acquereurs/${transaction.projet_acquereur_id}`}
        />
      )}
    </Liste>
  )

  const notaires = (
    <Carte titre="Notaires">
      <dl className="divide-y divide-bord">
        {(
          [
            ['Du vendeur', affichee.notaireVendeur],
            ['De l’acquéreur', affichee.notaireAcquereur],
          ] as const
        ).map(([nom, notaire]) => (
          <Information key={nom} nom={nom}>
            {notaire === null ? (
              <span className="text-encre-douce">
                {enCours ? 'À choisir (« Modifier »)' : 'Non renseigné'}
              </span>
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

  return (
    <Page fiche titre={titre} retour={RETOUR} enTete={enTete}>
      {transaction.archived_at !== null && (
        <Message genre="info">
          Cette transaction est archivée depuis le {formaterDate(transaction.archived_at)}.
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
      {frise}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          {dossierVente.phase === 'erreur' && (
            <Message genre="erreur">
              L’échéancier et les pièces n’ont pas pu être lus. {dossierVente.message}
            </Message>
          )}
          {dossierVente.phase === 'pret' && (
            <>
              <EcheancierVente
                {...echeancierDossier(transaction, dossierVente.dossier.echeances, aujourdhui)}
                aujourdhui={aujourdhui}
                modifiable={enCours}
                compromisSigne={transaction.compromis_le !== null}
                delaisProposes={dossierVente.dossier.echeances.length > 0}
                onOuvrir={(echeanceId) => {
                  const echeance = dossierVente.dossier.echeances.find(
                    (ligne) => ligne.id === echeanceId,
                  )
                  if (echeance !== undefined) setFenetre({ genre: 'echeance', echeance })
                }}
                onAjouter={() => setFenetre({ genre: 'echeance', echeance: null })}
              />
              <PiecesVente
                transaction={transaction}
                pieces={dossierVente.dossier.pieces}
                aujourdhui={aujourdhui}
                modifiable={transaction.archived_at === null && transaction.etat !== 'annulee'}
                onOuvrir={(piece) => setFenetre({ genre: 'piece', piece })}
                onAjouter={() => setFenetre({ genre: 'piece', piece: null })}
                onVigilance={() => setFenetre({ genre: 'vigilance' })}
                onChange={toutRelire}
              />
            </>
          )}
        </div>
        <div className="flex flex-col gap-4">
          {dossier}
          {liens}
          {notaires}
        </div>
      </div>
      {transaction.etat === 'annulee' && (
        <p className="text-sm text-encre-douce">
          Étape « {libelleEtapeTransaction(transaction.etape)} » au moment de l’annulation.
        </p>
      )}

      {changement.fenetre}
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
          rang={dossierVente.phase === 'pret' ? rangSuivant(dossierVente.dossier.pieces) : 0}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
    </Page>
  )
}
