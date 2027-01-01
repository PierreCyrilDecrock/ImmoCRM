import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import Onglets from '../components/Onglets'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import { lireHistorique } from '../features/historique/lecture'
import { lireObjectifs, type Objectif } from '../features/objectifs/objectifs'
import {
  ONGLETS_TABLEAU,
  type OngletTableau,
} from '../features/tableau-de-bord/dossiers-indicateur'
import {
  lireEffort,
  objectifDeLAnnee,
  objectifsEffort,
  semainesDeLaPeriode,
  SEMAINES_HISTORIQUE,
  type SemaineEffort,
} from '../features/tableau-de-bord/effort'
import { courbesHygiene } from '../features/tableau-de-bord/courbes-hygiene'
import { useLectureGardee, type Lecture } from '../features/tableau-de-bord/lecture-gardee'
import { lireParcours } from '../features/tableau-de-bord/lecture-parcours'
import { decalerMois, moisDe } from '../features/tableau-de-bord/mois'
import {
  CHAMPS_OBJECTIF,
  objectifsDesSemaines,
  type ObjectifSemaine,
} from '../features/tableau-de-bord/objectifs-en-vigueur'
import type { Cote } from '../features/tableau-de-bord/parcours-projets'
import ParcoursProjets from '../features/tableau-de-bord/ParcoursProjets'
import { lireReleveRevenu, previsionsPassees } from '../features/tableau-de-bord/previsions'
import PrevisionsRevenu from '../features/tableau-de-bord/PrevisionsRevenu'
import SuiviHygiene from '../features/tableau-de-bord/SuiviHygiene'
import { lirePhotos } from '../features/photos-chiffres/lecture-photos'
import { lireHygiene, totalHygiene, type Hygiene } from '../features/tableau-de-bord/hygiene'
import OngletEffort from '../features/tableau-de-bord/OngletEffort'
import OngletHygiene from '../features/tableau-de-bord/OngletHygiene'
import OngletRevenu from '../features/tableau-de-bord/OngletRevenu'
import OngletSources from '../features/tableau-de-bord/OngletSources'
import OngletTransformation from '../features/tableau-de-bord/OngletTransformation'
import {
  bornesPeriode,
  lireDossiers,
  lirePeriode,
  PERIODES,
  type Dossier,
} from '../features/tableau-de-bord/pilotage'
import { calculerRevenu } from '../features/tableau-de-bord/revenu'
import { lireSources, type DonneesSources } from '../features/tableau-de-bord/sources'
import { calculerTransformation } from '../features/tableau-de-bord/transformation'
import { dateDuJour } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Effort = {
  semaines: SemaineEffort[]
  /** L'objectif en vigueur chaque semaine, dans l'ordre de `semaines`. */
  objectifs: ObjectifSemaine[]
  revisionsIllisibles: boolean
  /** L'objectif de l'année en cours, s'il est enregistré. */
  objectif: Objectif | null
}

/** Ce qu'affiche un onglet selon l'état de sa lecture. */
function selonLecture<D>(lecture: Lecture<D>, quoi: string, rendu: (donnees: D) => ReactNode) {
  if (lecture.phase === 'chargement') return <EtatChargement />
  if (lecture.phase === 'erreur') {
    return (
      <Message genre="erreur">
        {quoi} n’a pas pu être lu. {lecture.message}
      </Message>
    )
  }
  return rendu(lecture.donnees)
}

/**
 * Le tableau de bord (étape 3.2 ; nouvelle interface, étape H.15, maquettes t01 et t01b). En
 * tête, la période (Semaine, 12 semaines, Année, gardée dans l'adresse : `?periode=12s`) et
 * l'entrée de la revue du vendredi ; puis cinq onglets (`?onglet=`) au même gabarit : une
 * question, quatre tuiles qui ouvrent chacune leurs dossiers, un graphique, une liste. Effort
 * (`effort_hebdomadaire`), Transformation et Revenu (`pilotage_dossiers`), Sources et Hygiène :
 * mêmes lectures et mêmes calculs qu'avant ; changer d'onglet ne relit rien.
 */
export default function TableauDeBord() {
  const aujourdhui = dateDuJour()
  const [parametres, setParametres] = useSearchParams()
  const clePeriode = lirePeriode(parametres.get('periode'))
  const periode = bornesPeriode(clePeriode, aujourdhui)
  const cote: Cote = parametres.get('cote') === 'acquereurs' ? 'acquereurs' : 'vendeurs'
  const onglet = parametres.get('onglet')
  const [effort, setEffort] = useState<Lecture<Effort>>({ phase: 'chargement' })
  const [dossiers, setDossiers] = useState<Lecture<Dossier[]>>({ phase: 'chargement' })
  const [sources, setSources] = useState<Lecture<DonneesSources>>({ phase: 'chargement' })
  const [hygiene, setHygiene] = useState<Lecture<Hygiene>>({ phase: 'chargement' })

  // Ce qui vient de l'historique se lit à l'ouverture de son onglet, une seule fois.
  const lireCote = useCallback(
    (quoi: Cote) => lireParcours(exigerSupabase(), quoi, aujourdhui),
    [aujourdhui],
  )
  const parcours = useLectureGardee(onglet === 'transformation' ? cote : null, lireCote)
  const lireReleves = useCallback(
    (genre: 'revenu' | 'hygiene') =>
      lirePhotos(exigerSupabase(), genre, `${decalerMois(moisDe(aujourdhui), -16)}-01`),
    [aujourdhui],
  )
  const releves = useLectureGardee(
    onglet === 'revenu' || onglet === 'hygiene' ? onglet : null,
    lireReleves,
  )

  function changerAdresse(parametre: 'periode' | 'cote', valeur: string) {
    setParametres(
      (actuels) => {
        const suivants = new URLSearchParams(actuels)
        suivants.set(parametre, valeur)
        return suivants
      },
      { replace: true },
    )
  }

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    // Assez de semaines pour l'année entière : changer de période ne relit pas la base.
    const semaines = Math.max(SEMAINES_HISTORIQUE, semainesDeLaPeriode('annee', aujourdhui).nombre)
    void Promise.all([
      lireEffort(client, semaines),
      lireObjectifs(client).then(async (objectifs) => ({
        objectifs,
        revisions: await lireHistorique(client, {
          objet: 'objectifs',
          ids: objectifs.ok ? objectifs.donnees.map(({ id }) => id) : [],
          champs: CHAMPS_OBJECTIF,
        }),
      })),
      lireDossiers(client, aujourdhui),
    ]).then(([lus, { objectifs, revisions }, pilotage]) => {
      if (!actif) return
      // Sans objectifs lisibles, l'effort s'affiche quand même, sans comparaison.
      const objectif = objectifs.ok ? objectifDeLAnnee(objectifs.donnees, aujourdhui) : null
      setEffort(
        lus.ok
          ? {
              phase: 'pret',
              donnees: {
                semaines: lus.donnees,
                objectifs: revisions.ok
                  ? objectifsDesSemaines(
                      lus.donnees.map(({ semaine }) => semaine),
                      objectifs.ok ? objectifs.donnees : [],
                      revisions.donnees,
                      aujourdhui,
                    )
                  : lus.donnees.map(() => ({
                      objectifs: objectifsEffort(objectif),
                      suppose: false,
                    })),
                revisionsIllisibles: !revisions.ok,
                objectif,
              },
            }
          : { phase: 'erreur', message: lus.erreur.message },
      )
      setDossiers(
        pilotage.ok
          ? { phase: 'pret', donnees: pilotage.donnees }
          : { phase: 'erreur', message: pilotage.erreur.message },
      )
    })
    void lireHygiene(client, aujourdhui).then((resultat) => {
      if (!actif) return
      setHygiene(
        resultat.ok
          ? { phase: 'pret', donnees: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [aujourdhui])

  // Les sources se relisent à chaque changement de période (quatre petites lectures).
  useEffect(() => {
    let actif = true
    const bornes = bornesPeriode(clePeriode, aujourdhui)
    void lireSources(exigerSupabase(), bornes, aujourdhui).then((resultat) => {
      if (!actif) return
      setSources(
        resultat.ok
          ? { phase: 'pret', donnees: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [clePeriode, aujourdhui])

  const objectif = effort.phase === 'pret' ? effort.donnees.objectif : null
  const lus = dossiers.phase === 'pret' ? dossiers.donnees : null
  const transformation = useMemo(
    () =>
      lus === null ? null : calculerTransformation(lus, bornesPeriode(clePeriode, aujourdhui)),
    [lus, clePeriode, aujourdhui],
  )
  const revenu = useMemo(
    () => (lus === null ? null : calculerRevenu(lus, aujourdhui, objectif)),
    [lus, aujourdhui, objectif],
  )
  const previsions = useMemo(
    () =>
      releves.lecture.phase !== 'pret' || lus === null
        ? releves.lecture.phase === 'pret'
          ? ({ phase: 'chargement' } as const)
          : releves.lecture
        : ({
            phase: 'pret',
            donnees: previsionsPassees(
              releves.lecture.donnees.map(lireReleveRevenu).filter((releve) => releve !== null),
              lus,
              aujourdhui,
            ),
          } as const),
    [releves.lecture, lus, aujourdhui],
  )
  const courbes = useMemo(
    () =>
      releves.lecture.phase !== 'pret'
        ? releves.lecture
        : ({
            phase: 'pret',
            donnees: courbesHygiene(releves.lecture.donnees, aujourdhui),
          } as const),
    [releves.lecture, aujourdhui],
  )
  const totalH = hygiene.phase === 'pret' ? totalHygiene(hygiene.donnees.compteurs) : null

  return (
    <Page
      titre="Tableau de bord"
      large
      enTete={
        <EnTetePage
          titre="Tableau de bord"
          autresActions={
            <Onglets
              libelle="Période"
              options={PERIODES.map((p) => ({
                valeur: p.cle,
                libelle: p.court,
                precision: p.long,
              }))}
              valeur={clePeriode}
              onChange={(cle) => changerAdresse('periode', cle)}
            />
          }
          action={
            <LienBouton icone="calendrier" vers="/revue" variante="principal">
              Revue du vendredi
            </LienBouton>
          }
        />
      }
    >
      <OngletsPage<OngletTableau>
        libelle="Rubriques du tableau de bord"
        id="tableau-onglet"
        defaut="effort"
        options={ONGLETS_TABLEAU.map((o) =>
          o.valeur === 'hygiene'
            ? { ...o, compteur: totalH, retard: totalH !== null && totalH > 0 }
            : o,
        )}
      >
        {(onglet) => {
          switch (onglet) {
            case 'effort':
              return selonLecture(effort, 'L’effort', (d) => (
                <OngletEffort
                  semaines={d.semaines}
                  objectifs={d.objectifs}
                  revisionsIllisibles={d.revisionsIllisibles}
                  avecObjectif={d.objectif !== null}
                  periode={clePeriode}
                  aujourdhui={aujourdhui}
                />
              ))
            case 'transformation':
              return selonLecture(dossiers, 'L’onglet Transformation', () =>
                transformation === null ? null : (
                  <OngletTransformation
                    transformation={transformation}
                    periode={periode}
                    suite={
                      <ParcoursProjets
                        lecture={parcours.lecture}
                        reessayer={parcours.reessayer}
                        cote={cote}
                        onCote={(choix) => changerAdresse('cote', choix)}
                        periode={clePeriode}
                        aujourdhui={aujourdhui}
                      />
                    }
                  />
                ),
              )
            case 'revenu':
              return selonLecture(dossiers, 'L’onglet Revenu', () =>
                revenu === null ? null : (
                  <OngletRevenu
                    revenu={revenu}
                    periode={clePeriode}
                    aujourdhui={aujourdhui}
                    suite={
                      <PrevisionsRevenu
                        lecture={previsions}
                        reessayer={releves.reessayer}
                        periode={clePeriode}
                      />
                    }
                  />
                ),
              )
            case 'sources':
              return selonLecture(sources, 'L’onglet Sources', (d) => (
                <OngletSources donnees={d} periode={periode} aujourdhui={aujourdhui} />
              ))
            case 'hygiene':
              return selonLecture(hygiene, 'L’onglet Hygiène', (d) => (
                <OngletHygiene
                  hygiene={d}
                  aujourdhui={aujourdhui}
                  suite={
                    <SuiviHygiene
                      lecture={courbes}
                      reessayer={releves.reessayer}
                      compteurs={d.compteurs}
                      aujourdhui={aujourdhui}
                    />
                  }
                />
              ))
          }
        }}
      </OngletsPage>
    </Page>
  )
}
