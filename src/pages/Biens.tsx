import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import ListeBiens from '../features/biens/ListeBiens'
import NouveauBien from '../features/biens/NouveauBien'
import ListeMandats from '../features/mandats/ListeMandats'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import { vueBiensLue, type VueBiens } from '../features/biens/liste-biens'

/**
 * Page Biens, en deux vues (revue de design n° 3, proposition 8) : « Biens », la liste des
 * fiches, et « Mandats », les mandats en cours puis terminés. La vue est gardée dans
 * l'adresse (`#/biens?vue=mandats`) : un favori ou le retour d'une fiche y ramène. Créer
 * reste créer un bien : un mandat se note depuis un projet de vente.
 */
export default function Biens() {
  const [parametres, setParametres] = useSearchParams()
  const vue = vueBiensLue(parametres.get('vue'))
  const [archives, setArchives] = useState(false)
  const [creation, setCreation] = useState(false)
  // Sur téléphone et tablette, le « + » crée un bien.
  useCreationDeLaPage('bien')

  function choisirVue(suivante: VueBiens) {
    setParametres(suivante === 'mandats' ? { vue: 'mandats' } : {}, { replace: true })
  }

  // Une seule façon de créer par écran : sous 1024 px, c'est le « + » flottant.
  const ajouter = (
    <div className="hidden lg:block">
      <Bouton icone="ajouter" onClick={() => setCreation(true)}>
        Ajouter
      </Bouton>
    </div>
  )
  const biensArchives = vue === 'biens' && archives

  return (
    <Page titre={biensArchives ? 'Biens archivés' : 'Biens'} actions={!biensArchives && ajouter}>
      {!biensArchives && (
        <div>
          <Onglets
            libelle="Vue de la page"
            options={[
              { valeur: 'biens', libelle: 'Biens' },
              { valeur: 'mandats', libelle: 'Mandats' },
            ]}
            valeur={vue}
            onChange={choisirVue}
          />
        </div>
      )}
      {vue === 'mandats' ? (
        <ListeMandats />
      ) : (
        <ListeBiens archives={archives} onArchives={setArchives} />
      )}
      {/* La fenêtre n'existe que le temps de la saisie : elle repart vide à chaque ouverture. */}
      {creation && <NouveauBien onFermer={() => setCreation(false)} />}
    </Page>
  )
}
