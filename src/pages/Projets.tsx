import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import MenuFiltre from '../components/MenuFiltre'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import DemandeEntrante from '../features/acquereurs/DemandeEntrante'
import OngletAcquereurs, {
  ListeHorsPipeline as ListeHorsPipelineAcquereurs,
} from '../features/acquereurs/OngletAcquereurs'
import { compterProjetsAcquereursParEtat } from '../features/acquereurs/projets-acquereurs'
import { SOURCES, TEMPERATURES } from '../features/contacts/contacts'
import NouveauProjetVendeur from '../features/projets/NouveauProjetVendeur'
import {
  estOngletPipeline,
  etatDeLOnglet,
  FILTRES_PROJETS_VIDES,
  lireSession,
  memoireProjets,
  nombreFiltres,
  ongletProjets,
  type FiltresProjets,
  type MemoireProjets,
  type OngletPipeline,
  type OngletProjets,
  type VuePipeline,
} from '../features/projets/onglet-projets'
import OngletVendeurs, {
  ListeHorsPipeline as ListeHorsPipelineVendeurs,
} from '../features/projets/OngletVendeurs'
import type { EtatProjet } from '../features/projets/pipeline-vendeur'
import { compterProjetsParEtat } from '../features/projets/projets-vendeurs'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import { dateDuJour } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { exigerSupabase } from '../lib/supabase'

const CLE_SESSION = 'immocrm.projets'

type Comptes = Record<EtatProjet, number | null>
const SANS_COMPTE: Comptes = { actif: null, a_recontacter: null, perdu: null, gagne: null }

const LIBELLES_ONGLETS: Record<OngletProjets, string> = {
  vendeurs: 'Vendeurs',
  acquereurs: 'Acquéreurs',
  a_recontacter: 'À recontacter',
  perdus: 'Perdus',
  gagnes: 'Gagnés',
}

function lireMemoire(): MemoireProjets {
  return memoireProjets(
    lireSession(CLE_SESSION),
    TEMPERATURES.map((t) => t.valeur),
    SOURCES.map((s) => s.valeur),
  )
}

function memoriser(valeur: MemoireProjets) {
  try {
    sessionStorage.setItem(CLE_SESSION, JSON.stringify(valeur))
  } catch {
    // Mémoire de l'onglet indisponible (navigation privée) : on s'en passe.
  }
}

const somme = (a: number | null, b: number | null) => (a === null || b === null ? null : a + b)

/**
 * Page Projets (étape H.12, maquette p01). Cinq onglets sur une ligne : Vendeurs et
 * Acquéreurs (les projets en cours, avec leur nombre), puis À recontacter, Perdus et Gagnés
 * (vendeurs puis acquéreurs). Sur tablette et ordinateur, un pipeline se montre en Colonnes
 * (une par étape, glisser-déposer) ou en Liste (un tableau par étape) ; au téléphone, la liste
 * groupée par étape. Les filtres Température, Source et « Sans action seulement » portent sur
 * les projets déjà lus. À droite du titre, « Nouveau projet vendeur » ou « Nouvelle demande
 * entrante » selon l'onglet. L'onglet est dans l'adresse (`?onglet=acquereurs`) ; sans lui,
 * l'onglet, la vue et les filtres choisis plus tôt dans la session reviennent.
 */
export default function Projets() {
  const [parametres, setParametres] = useSearchParams()
  const [memoire, setMemoire] = useState(lireMemoire)
  const [creation, setCreation] = useState<OngletPipeline | null>(null)
  const [comptes, setComptes] = useState({ vendeurs: SANS_COMPTE, acquereurs: SANS_COMPTE })
  const [versionComptes, setVersionComptes] = useState(0)
  const ecran = useTailleEcran()
  const aujourdhui = dateDuJour()
  const onglet = ongletProjets(parametres.get('onglet')) ?? memoire.onglet
  const pipeline = estOngletPipeline(onglet)
  // Le projet qu'on crée : celui de l'onglet ; hors pipeline, un projet vendeur.
  const aCreer: OngletPipeline = onglet === 'acquereurs' ? 'acquereurs' : 'vendeurs'
  // Sur téléphone et tablette, le « + » crée un projet de l'onglet affiché.
  useCreationDeLaPage(aCreer === 'vendeurs' ? 'projetVendeur' : 'demande')

  // Les nombres des onglets, relus après un changement d'étape.
  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([compterProjetsParEtat(client), compterProjetsAcquereursParEtat(client)]).then(
      ([vendeurs, acquereurs]) => {
        if (actif) setComptes({ vendeurs, acquereurs })
      },
    )
    return () => {
      actif = false
    }
  }, [versionComptes])
  const relireComptes = useCallback(() => setVersionComptes((v) => v + 1), [])

  function choisir(suivante: MemoireProjets) {
    setMemoire(suivante)
    memoriser(suivante)
  }
  function choisirOnglet(suivant: OngletProjets) {
    choisir({ ...memoire, onglet: suivant })
    setParametres({ onglet: suivant }, { replace: true })
  }
  const choisirVue = (vue: VuePipeline) => choisir({ ...memoire, onglet, vue })
  const changerFiltres = (filtres: Partial<FiltresProjets>) =>
    choisir({ ...memoire, onglet, filtres: { ...memoire.filtres, ...filtres } })
  const retirerFiltres = () => changerFiltres(FILTRES_PROJETS_VIDES)

  const compteurs: Partial<Record<OngletProjets, number | null>> = {
    vendeurs: comptes.vendeurs.actif,
    acquereurs: comptes.acquereurs.actif,
    a_recontacter: somme(comptes.vendeurs.a_recontacter, comptes.acquereurs.a_recontacter),
  }
  const { filtres, vue } = memoire
  const telephone = ecran === 'telephone'

  return (
    <Page
      titre="Projets"
      large
      enTete={
        <EnTetePage
          titre="Projets"
          // Colonnes ou Liste : sur tablette et ordinateur, pour un pipeline.
          autresActions={
            pipeline && !telephone ? (
              <Onglets
                libelle="Affichage des projets"
                options={[
                  { valeur: 'colonnes', libelle: 'Colonnes' },
                  { valeur: 'liste', libelle: 'Liste' },
                ]}
                valeur={vue}
                onChange={choisirVue}
              />
            ) : undefined
          }
          // Une seule façon de créer par écran : sous 1024 px, c'est le « + » flottant.
          action={
            ecran === 'ordinateur' ? (
              <Bouton icone="ajouter" onClick={() => setCreation(aCreer)}>
                {aCreer === 'vendeurs' ? 'Nouveau projet vendeur' : 'Nouvelle demande entrante'}
              </Bouton>
            ) : undefined
          }
        />
      }
    >
      <Onglets
        forme="soulignee"
        libelle="Projets"
        options={(Object.keys(LIBELLES_ONGLETS) as OngletProjets[]).map((valeur) => ({
          valeur,
          libelle: LIBELLES_ONGLETS[valeur],
          ...(valeur in compteurs ? { compteur: compteurs[valeur] } : {}),
        }))}
        valeur={onglet}
        onChange={choisirOnglet}
        panneau="projets-onglet"
      />

      <div
        id="projets-onglet"
        role="tabpanel"
        aria-labelledby={`projets-onglet-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {pipeline && (
          <div className="flex flex-wrap items-center gap-2">
            <MenuFiltre
              libelle="Température"
              optionVide="toutes"
              options={TEMPERATURES}
              valeur={filtres.temperature}
              onChange={(temperature) => changerFiltres({ temperature })}
            />
            <MenuFiltre
              libelle="Source"
              optionVide="toutes"
              options={SOURCES}
              valeur={filtres.source}
              onChange={(source) => changerFiltres({ source })}
            />
            <button
              type="button"
              aria-pressed={filtres.sansAction}
              onClick={() => changerFiltres({ sansAction: !filtres.sansAction })}
              className={`inline-flex min-h-11 items-center rounded-full bg-surface px-3.5 text-base ring-1 lg:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte ${
                filtres.sansAction
                  ? 'font-semibold text-accent-texte ring-accent-texte'
                  : 'text-encre ring-bord-fort/40 hover:bg-creux'
              }`}
            >
              Sans action seulement
            </button>
            {nombreFiltres(filtres) > 0 && (
              <Bouton variante="discret" icone="fermer" onClick={retirerFiltres}>
                Retirer les filtres
              </Bouton>
            )}
            {vue === 'colonnes' && (
              <p className="ml-auto text-sm text-encre-douce max-md:hidden">
                Glissez une carte par sa poignée pour changer son étape
              </p>
            )}
          </div>
        )}

        {onglet === 'vendeurs' && (
          <OngletVendeurs
            aujourdhui={aujourdhui}
            vue={vue}
            filtres={filtres}
            onRetirerFiltres={retirerFiltres}
            onChangement={relireComptes}
          />
        )}
        {onglet === 'acquereurs' && (
          <OngletAcquereurs
            aujourdhui={aujourdhui}
            vue={vue}
            filtres={filtres}
            onRetirerFiltres={retirerFiltres}
            onChangement={relireComptes}
          />
        )}
        {!estOngletPipeline(onglet) && (
          <>
            <section aria-labelledby="projets-vendeurs-hors" className="flex flex-col gap-2">
              <h2 id="projets-vendeurs-hors" className="text-lg font-semibold text-encre">
                Vendeurs
              </h2>
              <ListeHorsPipelineVendeurs etat={etatDeLOnglet(onglet)} version={versionComptes} />
            </section>
            <section aria-labelledby="projets-acquereurs-hors" className="flex flex-col gap-2">
              <h2 id="projets-acquereurs-hors" className="text-lg font-semibold text-encre">
                Acquéreurs
              </h2>
              <ListeHorsPipelineAcquereurs etat={etatDeLOnglet(onglet)} version={versionComptes} />
            </section>
          </>
        )}
      </div>

      {creation === 'vendeurs' && <NouveauProjetVendeur onFermer={() => setCreation(null)} />}
      {creation === 'acquereurs' && <DemandeEntrante onFermer={() => setCreation(null)} />}
    </Page>
  )
}
