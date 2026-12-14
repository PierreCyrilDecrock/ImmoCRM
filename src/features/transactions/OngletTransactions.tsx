import { useCallback, useEffect, useState } from 'react'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import LigneListe from '../../components/LigneListe'
import Liste from '../../components/Liste'
import Message from '../../components/Message'
import Onglets from '../../components/Onglets'
import SuiteListe from '../../components/SuiteListe'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { nomComplet } from '../contacts/contacts'
import { adresseCourte } from '../projets/carte-pipeline'
import { useChangementEtapeTransaction } from './changement-etape-transaction'
import {
  phraseIssue,
  resumeHonorairesTransaction,
  resumeParties,
  type EtatTransaction,
} from './regles-transaction'
import TableauPipelineTransaction from './TableauPipelineTransaction'
import {
  compterTransactionsParEtat,
  lirePageTransactionsParEtat,
  lirePipelineTransactions,
  MAX_TRANSACTIONS_PIPELINE,
  TAILLE_PAGE_TRANSACTIONS,
  type TransactionAffichee,
} from './transactions'

type Props = {
  vue: EtatTransaction
  onVue: (vue: EtatTransaction) => void
  aujourdhui: string
}

type Tableau =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; transactions: TransactionAffichee[]; tronque: boolean }

const lirePage: LecteurPage<TransactionAffichee> = (cle, debut, compter) => {
  const [etat] = JSON.parse(cle) as [Exclude<EtatTransaction, 'en_cours'>, number]
  return lirePageTransactionsParEtat(exigerSupabase(), { etat, debut, compter })
}

const nom = (contact: Parameters<typeof nomComplet>[0] | null) =>
  contact === null ? null : nomComplet(contact)

function ListeTerminees({
  etat,
  version,
}: {
  etat: Exclude<EtatTransaction, 'en_cours'>
  version: number
}) {
  const liste = useListePaginee(JSON.stringify([etat, version]), lirePage, TAILLE_PAGE_TRANSACTIONS)
  if (liste.chargement) return <EtatChargement />
  if (liste.erreur !== null) {
    return <Message genre="erreur">La liste n'a pas pu être lue. {liste.erreur}</Message>
  }
  if (liste.lignes.length === 0) {
    return (
      <EtatVide
        icone="pipelines"
        titre={etat === 'vendue' ? 'Aucune vente conclue' : 'Aucune vente annulée'}
      >
        {etat === 'vendue'
          ? 'Les ventes dont les honoraires sont encaissés s’afficheront ici.'
          : 'Les ventes annulées s’afficheront ici, avec leur motif.'}
      </EtatVide>
    )
  }
  return (
    <>
      <Liste>
        {liste.lignes.map((affichee) => (
          <LigneListe
            key={affichee.id}
            icone="biens"
            titre={affichee.bien === null ? 'Bien introuvable' : adresseCourte(affichee.bien)}
            detail={[
              resumeParties(
                nom(affichee.vendeur),
                nom(affichee.acquereur),
                nom(affichee.coAcquereur),
              ),
              formaterPrix(affichee.transaction.prix_vente),
              etat === 'vendue'
                ? resumeHonorairesTransaction(affichee.transaction)
                : phraseIssue(affichee.transaction),
            ].join(' · ')}
            detailSurDeuxLignes
            vers={`/ventes/${affichee.id}`}
            titreFiche={affichee.bien?.adresse}
          />
        ))}
      </Liste>
      <SuiteListe
        resteALire={liste.resteALire}
        suiteEnCours={liste.suiteEnCours}
        erreurSuite={liste.erreurSuite}
        chargerSuite={liste.chargerSuite}
      />
    </>
  )
}

/**
 * Liste de la page Ventes (ancien onglet Transactions de Pipelines), sur le modèle des projets : les dossiers de
 * vente en cours par étape (offre acceptée, compromis, financement, acte, honoraires), puis
 * les ventes conclues (honoraires encaissés) et annulées.
 */
export default function OngletTransactions({ vue, onVue, aujourdhui }: Props) {
  const [tableau, setTableau] = useState<Tableau>({ phase: 'chargement' })
  const [comptes, setComptes] = useState<Record<EtatTransaction, number | null> | null>(null)
  const [version, setVersion] = useState(0)
  const relire = useCallback(() => setVersion((v) => v + 1), [])
  const changement = useChangementEtapeTransaction(relire)

  const enCours = vue === 'en_cours'
  useEffect(() => {
    if (!enCours) return
    let actif = true
    void lirePipelineTransactions(exigerSupabase()).then((resultat) => {
      if (!actif) return
      setTableau(
        resultat.ok
          ? { phase: 'pret', ...resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [enCours, version])

  useEffect(() => {
    let actif = true
    void compterTransactionsParEtat(exigerSupabase()).then((resultat) => {
      if (actif) setComptes(resultat)
    })
    return () => {
      actif = false
    }
  }, [version])

  const vues: { valeur: EtatTransaction; libelle: string; compteur?: number | null }[] = [
    { valeur: 'en_cours', libelle: 'En cours', compteur: comptes?.en_cours },
    { valeur: 'vendue', libelle: 'Vendues', compteur: comptes?.vendue },
    { valeur: 'annulee', libelle: 'Annulées', compteur: comptes?.annulee },
  ]

  return (
    <>
      <Onglets
        forme="pastilles"
        libelle="Transactions"
        options={vues}
        valeur={vue}
        onChange={onVue}
      />

      {vue !== 'en_cours' ? (
        <ListeTerminees etat={vue} version={version} />
      ) : tableau.phase === 'chargement' ? (
        <EtatChargement />
      ) : tableau.phase === 'erreur' ? (
        <Message genre="erreur">Le pipeline n'a pas pu être lu. {tableau.message}</Message>
      ) : tableau.transactions.length === 0 ? (
        <EtatVide icone="pipelines" titre="Aucune vente en cours">
          Une transaction s’ouvre quand une offre est acceptée : saisissez l’offre depuis la fiche
          du projet d’achat ou du bien, rubrique « Offres », puis acceptez-la.
        </EtatVide>
      ) : (
        <>
          {tableau.tronque && (
            <Message genre="info">
              Seules les {MAX_TRANSACTIONS_PIPELINE} transactions les plus anciennes dans leur étape
              sont affichées.
            </Message>
          )}
          <TableauPipelineTransaction
            transactions={tableau.transactions}
            aujourdhui={aujourdhui}
            onDeposer={(affichee, cible) => changement.demander(affichee.transaction, cible)}
            enCours={changement.enCours}
          />
          <p className="text-sm text-encre-douce">
            <span className="hidden md:inline">
              Glissez une carte par sa poignée pour changer son étape.{' '}
            </span>
            L’acte signé termine le mandat ; la vente est conclue une fois les honoraires encaissés,
            depuis la fiche de la transaction.
          </p>
        </>
      )}
      {changement.fenetre}
    </>
  )
}
