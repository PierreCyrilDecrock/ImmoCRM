import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import { useCompteursBiens } from '../features/biens/lecture-biens'
import ListeBiens from '../features/biens/ListeBiens'
import NouveauBien from '../features/biens/NouveauBien'
import {
  memoriserAdresseBiens,
  VUES_BIENS,
  vueBiensLue,
  type VueBiens,
} from '../features/biens/liste-biens'
import ListeMandats from '../features/mandats/ListeMandats'
import TableauMandats from '../features/mandats/TableauMandats'
import { tuileMandatsLue, type TuileMandats } from '../features/mandats/tableau-mandats'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import { useTailleEcran } from '../lib/ecran'

const LIBELLES_VUES: Record<VueBiens, string> = {
  biens: 'Biens',
  mandats: 'Mandats',
  archives: 'Archivés',
}

/**
 * Page Biens et mandats (étape H.9, maquettes b01 et b02). En-tête et « Nouveau bien » à
 * droite (le « + » flottant sous 1024 px) ; onglets Biens et Mandats avec leur nombre, puis
 * Archivés. L'onglet est dans l'adresse (`#/biens?vue=mandats`, `?vue=archives`) : un
 * favori, une alerte ou le retour d'une fiche y ramène, et les anciennes adresses
 * `#/plus/mandats` et `#/mandats` mènent à la vue Mandats. Sur tablette et ordinateur, la
 * vue Mandats montre ses tuiles (filtre gardé dans l'adresse, `&tuile=echus`) et son
 * tableau ; au téléphone, la liste d'avant. Créer reste créer un bien : un mandat se note
 * depuis un projet de vente.
 */
export default function Biens() {
  const [parametres, setParametres] = useSearchParams()
  const vue = vueBiensLue(parametres.get('vue'))
  const tuile = tuileMandatsLue(parametres.get('tuile'))
  const termines = parametres.get('mandats') === 'termines'
  const ecran = useTailleEcran()
  const compteurs = useCompteursBiens()
  const [creation, setCreation] = useState(false)
  const location = useLocation()
  // L'onglet laissé, pour le lien « ‹ Biens » de la fiche d'un bien.
  useEffect(() => memoriserAdresseBiens(location.search), [location.search])
  // Sur téléphone et tablette, le « + » crée un bien.
  useCreationDeLaPage('bien')

  function changerParametres(valeurs: Record<string, string | null>) {
    setParametres(
      (actuels) => {
        const suite = new URLSearchParams(actuels)
        for (const [nom, valeur] of Object.entries(valeurs)) {
          if (valeur === null) suite.delete(nom)
          else suite.set(nom, valeur)
        }
        return suite
      },
      { replace: true },
    )
  }

  function choisirVue(suivante: VueBiens) {
    changerParametres({
      vue: suivante === 'biens' ? null : suivante,
      tuile: null,
      mandats: null,
    })
  }

  return (
    <Page
      titre="Biens et mandats"
      large={ecran === 'ordinateur'}
      enTete={
        <EnTetePage
          titre="Biens et mandats"
          // Une seule façon de créer par écran : sous 1024 px, c'est le « + » flottant.
          action={
            ecran === 'ordinateur' ? (
              <Bouton icone="ajouter" onClick={() => setCreation(true)}>
                Nouveau bien
              </Bouton>
            ) : undefined
          }
        />
      }
    >
      <Onglets
        libelle="Vues de la page"
        forme="soulignee"
        options={VUES_BIENS.map((valeur) => ({
          valeur,
          libelle: LIBELLES_VUES[valeur],
          ...(valeur === 'biens' ? { compteur: compteurs.biens } : {}),
          ...(valeur === 'mandats' ? { compteur: compteurs.mandats } : {}),
        }))}
        valeur={vue}
        onChange={choisirVue}
        panneau="biens-vue"
      />
      <div
        id="biens-vue"
        role="tabpanel"
        aria-labelledby={`biens-vue-${vue}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {vue === 'mandats' ? (
          ecran === 'telephone' ? (
            <ListeMandats />
          ) : (
            <TableauMandats
              tuile={tuile}
              onTuile={(choisie: TuileMandats) =>
                changerParametres({ tuile: choisie === 'tous' ? null : choisie })
              }
              termines={termines}
              onTermines={(oui) =>
                changerParametres({ mandats: oui ? 'termines' : null, tuile: null })
              }
            />
          )
        ) : (
          // Une clé par onglet : la pagination repart du début en passant aux archivés.
          <ListeBiens key={vue} archives={vue === 'archives'} />
        )}
      </div>
      {/* La fenêtre n'existe que le temps de la saisie : elle repart vide à chaque ouverture. */}
      {creation && <NouveauBien onFermer={() => setCreation(false)} />}
    </Page>
  )
}
