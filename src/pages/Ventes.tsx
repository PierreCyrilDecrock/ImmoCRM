import { useState } from 'react'
import Page from '../components/Page'
import { lireSession } from '../features/projets/onglet-projets'
import OngletTransactions from '../features/transactions/OngletTransactions'
import type { EtatTransaction } from '../features/transactions/regles-transaction'
import { dateDuJour } from '../lib/dates'

const CLE_SESSION = 'immocrm.ventes'
const VUES: readonly EtatTransaction[] = ['en_cours', 'vendue', 'annulee']

function lireVue(): EtatTransaction {
  const lu = lireSession(CLE_SESSION)
  return VUES.find((vue) => vue === lu.vue) ?? 'en_cours'
}

/**
 * Page Ventes (étape H.2, ancien onglet Transactions de Pipelines, contenu inchangé) : les
 * dossiers de vente en cours par étape, de l'offre acceptée à l'encaissement, puis les ventes
 * conclues et annulées. La vue choisie est gardée pendant la session. Une vente naît d'une
 * offre acceptée : pas de bouton de création, le « + » ouvre le menu.
 */
export default function Ventes() {
  const [vue, setVue] = useState(lireVue)

  function choisir(suivante: EtatTransaction) {
    setVue(suivante)
    try {
      sessionStorage.setItem(CLE_SESSION, JSON.stringify({ vue: suivante }))
    } catch {
      // Mémoire de l'onglet indisponible (navigation privée) : on s'en passe.
    }
  }

  return (
    <Page titre="Ventes" large>
      <OngletTransactions vue={vue} onVue={choisir} aujourdhui={dateDuJour()} />
    </Page>
  )
}
