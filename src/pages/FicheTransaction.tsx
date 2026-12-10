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
import { titreMandat } from '../features/mandats/regles-mandat'
import { adresseCourte } from '../features/projets/carte-pipeline'
import { ancienneteCourte, ancienneteEtape } from '../features/projets/pipeline-vendeur'
import ChronologieVente from '../features/transactions/ChronologieVente'
import {
  prochaineEcheanceDossier,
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
  ETAPES_TRANSACTION,
  estEtapeTransaction,
  finRetractationAcquereur,
  genreEtatTransaction,
  libelleEtapeTransaction,
  libelleEtatTransaction,
  ligneEcheance,
  phraseIssue,
  prochaineEcheance,
  rangEtape,
  resumeHonorairesTransaction,
} from '../features/transactions/regles-transaction'
import {
  lireTransactionAffichee,
  type TransactionAffichee,
} from '../features/transactions/transactions'
import { dateDuJour, formaterDate, jourEnMots } from '../lib/dates'
import { etatsEtapes } from '../lib/etapes'
import { formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; affichee: TransactionAffichee }

const enCoursDeVente = (transaction: { etat: string; archived_at: string | null }) =>
  transaction.etat === 'en_cours' && transaction.archived_at === null

type Fenetre =
  | { genre: 'modifier' | 'encaisser' | 'annuler' | 'vigilance' }
  | { genre: 'echeance'; echeance: EcheanceVente | null }
  | { genre: 'piece'; piece: PieceVente | null }

const RETOUR = { vers: '/pipelines', libelle: 'Pipelines' }

/**
 * Fiche d'une transaction (étape 2.3) : la vente d'un bien, de l'offre acceptée à
 * l'encaissement des honoraires. Sa frise d'étapes, la prochaine échéance, les dates clés
 * (compromis, rétractation, prêt, acte), les honoraires, les parties et leurs notaires. Une
 * vente en cours se modifie, change d'étape, s'annule avant l'acte (avec son motif) et se
 * conclut à l'encaissement des honoraires.
 *
 * Le dossier (étape 2.4) : la chronologie (fait, à venir, en retard), l'échéancier généré à la
 * signature du compromis (chaque échéance modifiable, avec sa tâche) et la checklist des pièces
 * adaptée au type de bien, avec la vigilance sur l'origine des fonds.
 */
export default function FicheTransaction() {
  const { id = '' } = useParams()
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
      <Page fiche titre="Transaction" retour={RETOUR}>
        <EtatChargement />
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
  const adresse = bien === null ? 'Bien introuvable' : bien.adresse
  const titre = bien === null ? 'Vente' : `Vente — ${adresseCourte(bien)}`
  const rang = rangEtape(transaction.etape)
  const suivante = ETAPES_TRANSACTION[rang + 1]
  // La prochaine échéance : celle de l'échéancier s'il y en a une à tenir, sinon celle de l'étape.
  const duDossier =
    enCoursDeVente(transaction) && dossierVente.phase === 'pret'
      ? prochaineEcheanceDossier(dossierVente.dossier.echeances)
      : null
  const echeance = ligneEcheance(
    duDossier ?? prochaineEcheance(transaction, aujourdhui),
    aujourdhui,
    jourEnMots,
  )
  const finRetractation = finRetractationAcquereur(transaction)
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
          <span>{adresse}</span>
        </p>
        <h1 className="text-titre-fiche leading-tight font-bold tracking-tight break-words text-encre md:text-titre">
          Vente à {formaterPrix(transaction.prix_vente)}
        </h1>
      </div>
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
            ? {
                court: ancienneteCourte(transaction.etape_le, aujourdhui),
                texte: ancienneteEtape(transaction.etape_le, aujourdhui),
                alerte: false,
              }
            : undefined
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
      {enCours && echeance.texte !== '' && (
        <p className={`mt-3 text-sm ${echeance.alerte ? 'text-danger' : 'text-encre-douce'}`}>
          Prochaine échéance : {echeance.texte}
        </p>
      )}
    </Carte>
  )

  const aNoter = <span className="text-encre-douce">À noter</span>
  const dossier = (
    <Carte titre="Le dossier">
      <dl className="divide-y divide-bord">
        <Information nom="Prix de vente">{formaterPrix(transaction.prix_vente)}</Information>
        <Information nom="Honoraires">{resumeHonorairesTransaction(transaction)}</Information>
        <Information nom="Offre acceptée le">
          {formaterDate(transaction.offre_acceptee_le)}
        </Information>
        <Information nom="Compromis">
          {transaction.compromis_le !== null
            ? `Signé le ${formaterDate(transaction.compromis_le)}`
            : transaction.compromis_prevu_le !== null
              ? `Prévu le ${formaterDate(transaction.compromis_prevu_le)}`
              : aNoter}
          {transaction.notification_le !== null && (
            <span className="block text-sm text-encre-douce">
              Notifié le {formaterDate(transaction.notification_le)}
            </span>
          )}
        </Information>
        {finRetractation !== null && (
          <Information nom="Rétractation de l’acquéreur">
            Jusqu’au {formaterDate(finRetractation)} inclus
            {aujourdhui > finRetractation && (
              <span className="block text-sm text-encre-douce">Délai purgé</span>
            )}
          </Information>
        )}
        <Information nom="Financement">
          {transaction.sans_pret
            ? 'Sans prêt'
            : transaction.accord_pret_le !== null
              ? `Accord de prêt le ${formaterDate(transaction.accord_pret_le)}`
              : transaction.pret_limite_le !== null
                ? `Accord attendu au plus tard le ${formaterDate(transaction.pret_limite_le)}`
                : aNoter}
        </Information>
        <Information nom="Acte">
          {transaction.acte_le !== null
            ? `Signé le ${formaterDate(transaction.acte_le)}`
            : transaction.acte_prevu_le !== null
              ? `Prévu le ${formaterDate(transaction.acte_prevu_le)}`
              : aNoter}
        </Information>
        {transaction.honoraires_encaisses_le !== null && (
          <Information nom="Honoraires encaissés le">
            {formaterDate(transaction.honoraires_encaisses_le)}
          </Information>
        )}
        {!enCours && (
          <Information nom="Issue">
            {phraseIssue(transaction)}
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
          titre="Projet de vente"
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
          titre="Projet d’achat"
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
              <a
                className="text-accent underline-offset-2 hover:underline"
                href={`#/contacts/${notaire.id}`}
              >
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
              <ChronologieVente
                transaction={transaction}
                echeances={dossierVente.dossier.echeances}
                aujourdhui={aujourdhui}
                onOuvrir={
                  enCours
                    ? (echeanceId) => {
                        const echeance = dossierVente.dossier.echeances.find(
                          (ligne) => ligne.id === echeanceId,
                        )
                        if (echeance !== undefined) setFenetre({ genre: 'echeance', echeance })
                      }
                    : undefined
                }
              />
              <EcheancierVente
                echeances={dossierVente.dossier.echeances}
                aujourdhui={aujourdhui}
                modifiable={enCours}
                compromisSigne={transaction.compromis_le !== null}
                onOuvrir={(echeance) => setFenetre({ genre: 'echeance', echeance })}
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
      <p className="text-sm text-encre-douce">
        Étape « {libelleEtapeTransaction(transaction.etape)} »
        {transaction.etat === 'annulee' ? ' au moment de l’annulation.' : '.'}
      </p>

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
