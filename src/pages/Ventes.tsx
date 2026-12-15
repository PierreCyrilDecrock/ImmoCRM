import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import EnTetePage from '../components/EnTetePage'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import { lireSession } from '../features/projets/onglet-projets'
import {
  estTuileVentes,
  ongletVentes,
  ONGLETS_VENTES,
  type OngletVentes,
  type TuileVentes,
} from '../features/transactions/liste-ventes'
import { compterTransactionsParEtat } from '../features/transactions/transactions'
import VentesEnCours, { type AffichageVentes } from '../features/transactions/VentesEnCours'
import VentesTerminees from '../features/transactions/VentesTerminees'
import { dateDuJour } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { exigerSupabase } from '../lib/supabase'

const CLE_SESSION = 'immocrm.ventes'

const LIBELLES: Record<OngletVentes, string> = {
  en_cours: 'En cours',
  vendues: 'Vendues',
  annulees: 'Annulées',
}

/** Ce que la page garde pendant la session : l'onglet et l'affichage des ventes en cours. */
type Memoire = { onglet: OngletVentes; affichage: AffichageVentes }

function lireMemoire(): Memoire {
  const lu = lireSession(CLE_SESSION)
  // Avant l'étape H.13, la page gardait `vue` : en_cours, vendue ou annulee.
  const ancienne = lu.vue === 'vendue' ? 'vendues' : lu.vue === 'annulee' ? 'annulees' : null
  return {
    onglet:
      ongletVentes(typeof lu.onglet === 'string' ? lu.onglet : null) ?? ancienne ?? 'en_cours',
    affichage: lu.affichage === 'colonnes' ? 'colonnes' : 'tableau',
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
 * Page Ventes (étape H.13, maquette p04). Sous le titre, le rappel qu'une vente s'ouvre en
 * acceptant une offre depuis le projet de l'acquéreur : pas de bouton de création. Onglets En
 * cours, Vendues et Annulées, dans l'adresse (`?onglet=vendues`) ; les ventes en cours ont
 * quatre tuiles qui filtrent (`&tuile=depassee`) et un tableau ; sur ordinateur, « Colonnes »
 * montre le pipeline des cinq étapes, avec son glisser-déposer. L'onglet et l'affichage
 * choisis reviennent pendant la session.
 */
export default function Ventes() {
  const [parametres, setParametres] = useSearchParams()
  const [memoire, setMemoire] = useState(lireMemoire)
  const [comptes, setComptes] = useState<Record<string, number | null> | null>(null)
  const [version, setVersion] = useState(0)
  const ecran = useTailleEcran()
  const aujourdhui = dateDuJour()
  const onglet = ongletVentes(parametres.get('onglet')) ?? memoire.onglet
  const tuileLue = parametres.get('tuile')
  const tuile: TuileVentes | null =
    onglet === 'en_cours' && estTuileVentes(tuileLue) ? tuileLue : null
  // « Colonnes » se garde sur ordinateur seulement ; ailleurs, le tableau (cartes au téléphone).
  const affichage: AffichageVentes =
    ecran === 'ordinateur' && onglet === 'en_cours' ? memoire.affichage : 'tableau'

  useEffect(() => {
    let actif = true
    void compterTransactionsParEtat(exigerSupabase()).then((lus) => {
      if (actif) setComptes(lus)
    })
    return () => {
      actif = false
    }
  }, [version])
  const relireComptes = useCallback(() => setVersion((v) => v + 1), [])

  function choisir(suivante: Memoire) {
    setMemoire(suivante)
    memoriser(suivante)
  }
  function choisirOnglet(suivant: OngletVentes) {
    choisir({ ...memoire, onglet: suivant })
    setParametres({ onglet: suivant }, { replace: true })
  }
  function choisirTuile(suivante: TuileVentes | null) {
    setParametres(
      suivante === null ? { onglet: 'en_cours' } : { onglet: 'en_cours', tuile: suivante },
      { replace: true },
    )
  }

  const compteurs: Record<OngletVentes, number | null | undefined> = {
    en_cours: comptes?.en_cours,
    vendues: comptes?.vendue,
    annulees: undefined,
  }

  return (
    <Page
      titre="Ventes"
      large
      enTete={
        <EnTetePage
          titre="Ventes"
          sousTitre="Une vente s’ouvre en acceptant une offre, depuis le projet de l’acquéreur"
          autresActions={
            ecran === 'ordinateur' && onglet === 'en_cours' ? (
              <Onglets
                libelle="Affichage des ventes"
                options={[
                  { valeur: 'tableau', libelle: 'Tableau' },
                  { valeur: 'colonnes', libelle: 'Colonnes' },
                ]}
                valeur={memoire.affichage}
                onChange={(suivant) => choisir({ ...memoire, onglet, affichage: suivant })}
              />
            ) : undefined
          }
        />
      }
    >
      <Onglets
        forme="soulignee"
        libelle="Ventes"
        options={ONGLETS_VENTES.map((valeur) => ({
          valeur,
          libelle: LIBELLES[valeur],
          compteur: compteurs[valeur],
        }))}
        valeur={onglet}
        onChange={choisirOnglet}
        panneau="ventes-onglet"
      />
      <div
        id="ventes-onglet"
        role="tabpanel"
        aria-labelledby={`ventes-onglet-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {onglet === 'en_cours' ? (
          <VentesEnCours
            aujourdhui={aujourdhui}
            affichage={affichage}
            tuile={tuile}
            onTuile={choisirTuile}
            onChangement={relireComptes}
          />
        ) : (
          <VentesTerminees
            etat={onglet === 'vendues' ? 'vendue' : 'annulee'}
            aujourdhui={aujourdhui}
            version={version}
          />
        )}
      </div>
    </Page>
  )
}
