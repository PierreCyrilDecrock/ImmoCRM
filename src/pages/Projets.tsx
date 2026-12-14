import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import DemandeEntrante from '../features/acquereurs/DemandeEntrante'
import OngletAcquereurs from '../features/acquereurs/OngletAcquereurs'
import type { EtatProjetAcquereur } from '../features/acquereurs/pipeline-acquereur'
import NouveauProjetVendeur from '../features/projets/NouveauProjetVendeur'
import OngletVendeurs from '../features/projets/OngletVendeurs'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import type { EtatProjet } from '../features/projets/pipeline-vendeur'
import { dateDuJour } from '../lib/dates'
import { lireSession, ongletProjets, type OngletProjets } from '../features/projets/onglet-projets'

/** Les quatre vues sont les mêmes dans les deux pipelines de projets. */
type Vue = EtatProjet & EtatProjetAcquereur
type Memoire = { onglet: OngletProjets; vues: Record<OngletProjets, Vue> }

const CLE_SESSION = 'immocrm.projets'
const VUES: readonly Vue[] = ['actif', 'a_recontacter', 'perdu', 'gagne']

const vueLue = (valeur: unknown): Vue => VUES.find((vue) => vue === valeur) ?? 'actif'

function lireMemoire(): Memoire {
  const lu = lireSession(CLE_SESSION)
  const vues =
    typeof lu.vues === 'object' && lu.vues !== null ? (lu.vues as Record<string, unknown>) : {}
  return {
    onglet: ongletProjets(lu.onglet) ?? 'vendeurs',
    vues: { vendeurs: vueLue(vues.vendeurs), acquereurs: vueLue(vues.acquereurs) },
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
 * Page Projets (étape H.2, ancienne page Pipelines sans son onglet Transactions, passé dans
 * Ventes) : deux onglets, Vendeurs (du premier contact au mandat) et Acquéreurs (de la
 * demande à l'offre). Chacun montre ses projets en cours par étape, puis ceux à recontacter,
 * perdus et gagnés. L'onglet est dans l'adresse (`?onglet=acquereurs`) ; sans lui, l'onglet et
 * la vue choisis plus tôt dans la session reviennent.
 */
export default function Projets() {
  const [parametres, setParametres] = useSearchParams()
  const [memoire, setMemoire] = useState(lireMemoire)
  const [creation, setCreation] = useState<OngletProjets | null>(null)
  const aujourdhui = dateDuJour()
  const onglet = ongletProjets(parametres.get('onglet')) ?? memoire.onglet
  // Sur téléphone et tablette, le « + » crée un projet de l'onglet affiché.
  useCreationDeLaPage(onglet === 'vendeurs' ? 'projetVendeur' : 'demande')

  function choisir(suivante: Memoire) {
    setMemoire(suivante)
    memoriser(suivante)
  }
  function choisirOnglet(suivant: OngletProjets) {
    choisir({ ...memoire, onglet: suivant })
    setParametres({ onglet: suivant }, { replace: true })
  }
  const choisirVue = (vue: Vue) =>
    choisir({ ...memoire, onglet, vues: { ...memoire.vues, [onglet]: vue } })

  return (
    <Page
      titre="Projets"
      large
      actions={
        // Une seule façon de créer par écran : sous 1024 px, c'est le « + » flottant.
        <div className="hidden lg:block">
          <Bouton icone="ajouter" onClick={() => setCreation(onglet)}>
            {onglet === 'vendeurs' ? 'Projet vendeur' : 'Demande entrante'}
          </Bouton>
        </div>
      }
    >
      {/* Onglets de page, soulignés ; les quatre vues suivent dessous, en petites pastilles. */}
      <Onglets
        forme="soulignee"
        libelle="Projets"
        options={[
          { valeur: 'vendeurs', libelle: 'Vendeurs' },
          { valeur: 'acquereurs', libelle: 'Acquéreurs' },
        ]}
        valeur={onglet}
        onChange={choisirOnglet}
      />

      {onglet === 'vendeurs' ? (
        <OngletVendeurs vue={memoire.vues.vendeurs} onVue={choisirVue} aujourdhui={aujourdhui} />
      ) : (
        <OngletAcquereurs
          vue={memoire.vues.acquereurs}
          onVue={choisirVue}
          aujourdhui={aujourdhui}
        />
      )}

      {creation === 'vendeurs' && <NouveauProjetVendeur onFermer={() => setCreation(null)} />}
      {creation === 'acquereurs' && <DemandeEntrante onFermer={() => setCreation(null)} />}
    </Page>
  )
}
