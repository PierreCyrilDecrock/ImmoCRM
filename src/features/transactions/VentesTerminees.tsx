import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Message from '../../components/Message'
import SuiteListe from '../../components/SuiteListe'
import Tableau, { type ColonneAffichee } from '../../components/Tableau'
import { formaterDateCourte } from '../../lib/dates'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { etatAvecTitre } from '../../lib/navigation'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { titreFicheMandat } from '../mandats/regles-mandat'
import { adresseCourte } from '../projets/carte-pipeline'
import { partiesCourtes } from './liste-ventes'
import { libelleMotifAnnulation, type EtatTransaction } from './regles-transaction'
import {
  lirePageTransactionsParEtat,
  TAILLE_PAGE_TRANSACTIONS,
  type TransactionAffichee,
} from './transactions'

type Terminee = Exclude<EtatTransaction, 'en_cours'>

type Props = { etat: Terminee; aujourdhui: string; version: number }

const lirePage: LecteurPage<TransactionAffichee> = (cle, debut, compter) => {
  const [etat] = JSON.parse(cle) as [Terminee, number]
  return lirePageTransactionsParEtat(exigerSupabase(), { etat, debut, compter })
}

/**
 * Les ventes vendues (honoraires encaissés) ou annulées (avec leur motif), en tableau, les plus
 * récentes d'abord, cinquante à la fois (étape H.13). Au téléphone, une carte par vente.
 */
export default function VentesTerminees({ etat, aujourdhui, version }: Props) {
  const liste = useListePaginee(JSON.stringify([etat, version]), lirePage, TAILLE_PAGE_TRANSACTIONS)
  if (liste.chargement) return <EtatChargement />
  if (liste.erreur !== null) {
    return <Message genre="erreur">La liste n'a pas pu être lue. {liste.erreur}</Message>
  }
  const vendue = etat === 'vendue'

  const colonnes: ColonneAffichee<TransactionAffichee>[] = [
    {
      cle: 'vente',
      titre: 'Vente',
      largeur: '36%',
      rendu: (affichee) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-words text-encre">
            {partiesCourtes(affichee.vendeur, affichee.acquereur)}
          </span>
          <span className="text-sm break-words text-encre-douce">
            {affichee.bien === null ? 'Bien introuvable' : adresseCourte(affichee.bien)}
          </span>
        </span>
      ),
    },
    {
      cle: 'prix',
      titre: 'Prix',
      droite: true,
      masqueeTablette: true,
      rendu: (affichee) => formaterPrix(affichee.transaction.prix_vente),
    },
    vendue
      ? {
          cle: 'quand',
          titre: 'Encaissés le',
          rendu: ({ transaction }) =>
            transaction.honoraires_encaisses_le === null
              ? '—'
              : formaterDateCourte(transaction.honoraires_encaisses_le, aujourdhui),
        }
      : {
          cle: 'quand',
          titre: 'Annulée le',
          rendu: ({ transaction }) =>
            transaction.annulee_le === null
              ? '—'
              : formaterDateCourte(transaction.annulee_le, aujourdhui),
        },
    vendue
      ? {
          cle: 'honoraires',
          titre: 'Honoraires encaissés',
          droite: true,
          telephone: 'fin',
          rendu: ({ transaction }) => {
            const montant = transaction.honoraires_encaisses ?? transaction.honoraires_part
            return montant === null ? '—' : formaterPrix(montant)
          },
        }
      : {
          cle: 'motif',
          titre: 'Motif',
          largeur: '28%',
          rendu: ({ transaction }) =>
            libelleMotifAnnulation(transaction.motif_annulation) || 'Non précisé',
        },
  ]

  return (
    <>
      <Tableau
        libelle={vendue ? 'Ventes conclues' : 'Ventes annulées'}
        colonnes={colonnes}
        lignes={liste.lignes}
        versLigne={(affichee) => `/ventes/${affichee.id}`}
        etatLigne={(affichee) => etatAvecTitre(null, titreFicheMandat(affichee.bien))}
        vide={
          <EtatVide
            icone="pipelines"
            titre={vendue ? 'Aucune vente conclue' : 'Aucune vente annulée'}
          >
            {vendue
              ? 'Les ventes dont les honoraires sont encaissés s’afficheront ici.'
              : 'Les ventes annulées s’afficheront ici, avec leur motif.'}
          </EtatVide>
        }
      />
      <SuiteListe
        resteALire={liste.resteALire}
        suiteEnCours={liste.suiteEnCours}
        erreurSuite={liste.erreurSuite}
        chargerSuite={liste.chargerSuite}
      />
    </>
  )
}
