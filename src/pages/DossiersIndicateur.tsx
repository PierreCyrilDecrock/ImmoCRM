import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Message from '../components/Message'
import Page from '../components/Page'
import { lireObjectifs, type Objectif } from '../features/objectifs/objectifs'
import {
  CLES_SOURCES,
  lireCleIndicateur,
  listeIndicateur,
  ongletDeLIndicateur,
  type CleIndicateur,
  type CleListeSources,
} from '../features/tableau-de-bord/dossiers-indicateur'
import {
  objectifDeLAnnee,
  type CleIndicateur as CleEffort,
} from '../features/tableau-de-bord/effort'
import { estListeParcours } from '../features/tableau-de-bord/listes-parcours'
import ListeEffort from '../features/tableau-de-bord/ListeEffort'
import ListeParcours from '../features/tableau-de-bord/ListeParcours'
import ListeSources from '../features/tableau-de-bord/ListeSources'
import PageIndicateur, {
  LigneDossier,
  ListeDossiers,
} from '../features/tableau-de-bord/PageIndicateur'
import {
  bornesPeriode,
  lireDossiers,
  lirePeriode,
  type ClePeriodeTableau,
  type Dossier,
} from '../features/tableau-de-bord/pilotage'
import { dateDuJour } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; dossiers: Dossier[]; objectif: Objectif | null }

const EFFORT: Record<string, CleEffort> = {
  'effort-appels': 'appels',
  'effort-portes': 'portes',
  'effort-contacts': 'contacts',
  'effort-estimations': 'estimations',
}

function estListeSources(cle: CleIndicateur): cle is CleListeSources {
  return (CLES_SOURCES as readonly string[]).includes(cle)
}

/** Les listes des onglets Transformation et Revenu, calculées sur `pilotage_dossiers`. */
function ListePilotage({
  cle,
  periode,
  onPeriode,
}: {
  cle: CleIndicateur
  periode: ClePeriodeTableau
  onPeriode: (cle: ClePeriodeTableau) => void
}) {
  const aujourdhui = dateDuJour()
  const [parametres] = useSearchParams()
  const mois = parametres.get('mois')
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireDossiers(client, aujourdhui), lireObjectifs(client)]).then(
      ([dossiers, objectifs]) => {
        if (!actif) return
        if (!dossiers.ok) {
          setLecture({ phase: 'erreur', message: dossiers.erreur.message })
          return
        }
        setLecture({
          phase: 'pret',
          dossiers: dossiers.donnees,
          objectif: objectifs.ok ? objectifDeLAnnee(objectifs.donnees, aujourdhui) : null,
        })
      },
    )
    return () => {
      actif = false
    }
  }, [aujourdhui])

  const liste = useMemo(
    () =>
      lecture.phase !== 'pret'
        ? null
        : listeIndicateur(cle, lecture.dossiers, periode, aujourdhui, lecture.objectif, mois),
    [lecture, cle, periode, aujourdhui, mois],
  )
  const bornes = bornesPeriode(periode, aujourdhui)
  const vide = liste !== null && liste.groupes.every((groupe) => groupe.lignes.length === 0)

  return (
    <PageIndicateur
      onglet={ongletDeLIndicateur(cle)}
      periode={periode}
      titre={liste?.titre ?? 'Dossiers'}
      nombre={liste?.nombre}
      sousTitre={liste === null ? undefined : `${liste.resume} ${liste.explication}`}
      onPeriode={liste?.selonPeriode === true ? onPeriode : undefined}
    >
      {lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les dossiers n'ont pas pu être lus. {lecture.message}</Message>
      ) : liste === null ? (
        <EtatChargement />
      ) : vide ? (
        <EtatVide titre="Aucun dossier">
          Aucun dossier ne compose ce chiffre
          {liste.selonPeriode ? ` sur ${bornes.libelle}` : ' pour le moment'}.
        </EtatVide>
      ) : (
        liste.groupes
          .filter((groupe) => groupe.lignes.length > 0)
          .map((groupe) => (
            <section key={groupe.titre} className="flex flex-col gap-2">
              <h2 className="font-titre text-base font-bold text-encre">
                {groupe.titre}{' '}
                <span className="font-normal text-encre-douce">({groupe.lignes.length})</span>
              </h2>
              <ListeDossiers>
                {groupe.lignes.map((ligne) => (
                  <LigneDossier
                    key={ligne.cle}
                    titre={ligne.titre}
                    detail={ligne.detail}
                    fin={ligne.fin ?? undefined}
                    vers={ligne.vers}
                    personne={ligne.personne}
                  />
                ))}
              </ListeDossiers>
            </section>
          ))
      )}
    </PageIndicateur>
  )
}

/**
 * La liste des dossiers qui composent un chiffre du tableau de bord (étape 3.3 ; nouvelle
 * interface, étape H.15, maquette t02). L'adresse porte l'indicateur et la période
 * (`#/tableau-de-bord/effort-appels?periode=12s`) ; le fil ramène au tableau de bord, sur le
 * même onglet et la même période. Chaque liste redit le chiffre de sa tuile.
 */
export default function DossiersIndicateur() {
  const { cle: texteCle } = useParams()
  const cle = lireCleIndicateur(texteCle)
  const [parametres, setParametres] = useSearchParams()
  const periode = lirePeriode(parametres.get('periode'))

  function changerPeriode(suivante: ClePeriodeTableau) {
    setParametres({ periode: suivante }, { replace: true })
  }

  if (cle === null) {
    return (
      <Page
        titre="Indicateur inconnu"
        retour={{ vers: '/tableau-de-bord', libelle: 'Tableau de bord' }}
      >
        <Message genre="erreur">Cet indicateur n'existe pas. Revenez au tableau de bord.</Message>
      </Page>
    )
  }
  const effort = EFFORT[cle]
  if (effort !== undefined) {
    return <ListeEffort key={cle} cle={effort} periode={periode} onPeriode={changerPeriode} />
  }
  if (estListeSources(cle)) {
    return <ListeSources key={cle} cle={cle} periode={periode} onPeriode={changerPeriode} />
  }
  if (estListeParcours(cle)) return <ListeParcours key={cle} cle={cle} periode={periode} />
  return <ListePilotage key={cle} cle={cle} periode={periode} onPeriode={changerPeriode} />
}
