import { useState } from 'react'
import Bouton from '../components/Bouton'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import DemandeEntrante from '../features/acquereurs/DemandeEntrante'
import OngletAcquereurs from '../features/acquereurs/OngletAcquereurs'
import type { EtatProjetAcquereur } from '../features/acquereurs/pipeline-acquereur'
import NouveauProjetVendeur from '../features/projets/NouveauProjetVendeur'
import OngletVendeurs from '../features/projets/OngletVendeurs'
import OngletTransactions from '../features/transactions/OngletTransactions'
import type { EtatTransaction } from '../features/transactions/regles-transaction'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import type { EtatProjet } from '../features/projets/pipeline-vendeur'
import { dateDuJour } from '../lib/dates'

type Pipeline = 'vendeurs' | 'acquereurs' | 'transactions'
/** Les quatre vues sont les mêmes dans les deux pipelines de projets. */
type Vue = EtatProjet & EtatProjetAcquereur
type Memoire = {
  pipeline: Pipeline
  vues: Record<Exclude<Pipeline, 'transactions'>, Vue>
  vueTransactions: EtatTransaction
}

const CLE_SESSION = 'immocrm.pipelines'
const VUES: readonly Vue[] = ['actif', 'a_recontacter', 'perdu', 'gagne']
const VUES_TRANSACTIONS: readonly EtatTransaction[] = ['en_cours', 'vendue', 'annulee']
const PIPELINES: readonly Pipeline[] = ['vendeurs', 'acquereurs', 'transactions']

const vueLue = (valeur: unknown): Vue => VUES.find((vue) => vue === valeur) ?? 'actif'

function lireMemoire(): Memoire {
  try {
    const lu = JSON.parse(sessionStorage.getItem(CLE_SESSION) ?? '{}') as {
      pipeline?: unknown
      vues?: Record<string, unknown>
      vueTransactions?: unknown
    }
    return {
      pipeline: PIPELINES.find((pipeline) => pipeline === lu.pipeline) ?? 'vendeurs',
      vues: { vendeurs: vueLue(lu.vues?.vendeurs), acquereurs: vueLue(lu.vues?.acquereurs) },
      vueTransactions: VUES_TRANSACTIONS.find((vue) => vue === lu.vueTransactions) ?? 'en_cours',
    }
  } catch {
    return {
      pipeline: 'vendeurs',
      vues: { vendeurs: 'actif', acquereurs: 'actif' },
      vueTransactions: 'en_cours',
    }
  }
}

function memoriser(valeur: Memoire) {
  try {
    sessionStorage.setItem(CLE_SESSION, JSON.stringify(valeur))
  } catch {
    // Mémoire de l'onglet indisponible (navigation privée) : on s'en passe.
  }
}

/**
 * Page Pipelines : trois onglets, Vendeurs (du premier contact au mandat), Acquéreurs (de la
 * demande à l'offre) et Transactions (de l'offre acceptée à l'encaissement). Les deux
 * premiers montrent leurs projets en cours par étape, puis ceux à recontacter, perdus et
 * gagnés ; le troisième ses dossiers en cours, puis les ventes conclues et annulées. L'onglet
 * et la vue choisis sont gardés pendant la session.
 */
export default function Pipelines() {
  const [memoire, setMemoire] = useState(lireMemoire)
  const [creation, setCreation] = useState<Exclude<Pipeline, 'transactions'> | null>(null)
  const aujourdhui = dateDuJour()
  // Sur téléphone et tablette, le « + » crée un projet de l'onglet affiché ; une transaction
  // naît d'une offre acceptée : le « + » ouvre alors le menu.
  useCreationDeLaPage(
    memoire.pipeline === 'vendeurs'
      ? 'projetVendeur'
      : memoire.pipeline === 'acquereurs'
        ? 'demande'
        : null,
  )

  function choisir(suivante: Memoire) {
    setMemoire(suivante)
    memoriser(suivante)
  }
  const choisirVue = (vue: Vue) => {
    if (memoire.pipeline !== 'transactions') {
      choisir({ ...memoire, vues: { ...memoire.vues, [memoire.pipeline]: vue } })
    }
  }
  const pipelineProjets = memoire.pipeline === 'transactions' ? null : memoire.pipeline

  return (
    <Page
      titre="Pipelines"
      large
      actions={
        // Une seule façon de créer par écran : sous 1024 px, c'est le « + » flottant.
        pipelineProjets !== null && (
          <div className="hidden lg:block">
            <Bouton icone="ajouter" onClick={() => setCreation(pipelineProjets)}>
              {pipelineProjets === 'vendeurs' ? 'Projet vendeur' : 'Demande entrante'}
            </Bouton>
          </div>
        )
      }
    >
      {/* Onglets de page, soulignés ; les quatre vues suivent dessous, en petites pastilles. */}
      <Onglets
        forme="soulignee"
        libelle="Pipeline"
        options={[
          { valeur: 'vendeurs', libelle: 'Vendeurs' },
          { valeur: 'acquereurs', libelle: 'Acquéreurs' },
          { valeur: 'transactions', libelle: 'Transactions' },
        ]}
        valeur={memoire.pipeline}
        onChange={(pipeline) => choisir({ ...memoire, pipeline })}
      />

      {memoire.pipeline === 'vendeurs' ? (
        <OngletVendeurs vue={memoire.vues.vendeurs} onVue={choisirVue} aujourdhui={aujourdhui} />
      ) : memoire.pipeline === 'acquereurs' ? (
        <OngletAcquereurs
          vue={memoire.vues.acquereurs}
          onVue={choisirVue}
          aujourdhui={aujourdhui}
        />
      ) : (
        <OngletTransactions
          vue={memoire.vueTransactions}
          onVue={(vueTransactions) => choisir({ ...memoire, vueTransactions })}
          aujourdhui={aujourdhui}
        />
      )}

      {creation === 'vendeurs' && <NouveauProjetVendeur onFermer={() => setCreation(null)} />}
      {creation === 'acquereurs' && <DemandeEntrante onFermer={() => setCreation(null)} />}
    </Page>
  )
}
