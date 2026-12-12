import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Carte from '../components/Carte'
import EtatChargement from '../components/EtatChargement'
import Message from '../components/Message'
import Page from '../components/Page'
import { lireObjectifs, type Objectif } from '../features/objectifs/objectifs'
import CompteurEffort from '../features/tableau-de-bord/CompteurEffort'
import {
  finDeLaSemaine,
  lireEffort,
  objectifDeLAnnee,
  objectifsEffort,
  semaineCourante,
  type ObjectifsEffort,
  type SemaineEffort,
} from '../features/tableau-de-bord/effort'
import HistoriqueEffort from '../features/tableau-de-bord/HistoriqueEffort'
import RepartitionTemps from '../features/tableau-de-bord/RepartitionTemps'
import {
  bornesPeriode,
  lireDossiers,
  lirePeriode,
  type ClePeriode,
  type Dossier,
} from '../features/tableau-de-bord/pilotage'
import { calculerRevenu } from '../features/tableau-de-bord/revenu'
import { calculerTransformation } from '../features/tableau-de-bord/transformation'
import { lireHygiene, type Hygiene } from '../features/tableau-de-bord/hygiene'
import { lireSources, type DonneesSources } from '../features/tableau-de-bord/sources'
import VoletHygiene from '../features/tableau-de-bord/VoletHygiene'
import VoletRevenu from '../features/tableau-de-bord/VoletRevenu'
import VoletSources from '../features/tableau-de-bord/VoletSources'
import LienBouton from '../components/LienBouton'
import VoletTransformation from '../features/tableau-de-bord/VoletTransformation'
import { CLASSES_LIEN } from '../features/contacts/coordonnees'
import { dateDuJour, formaterDateCourte, numeroSemaine } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

/** Une lecture secondaire (Sources, Hygiène) : elle peut échouer sans masquer le reste. */
type LectureVolet<D> =
  { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; donnees: D }

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      semaines: SemaineEffort[]
      objectifs: ObjectifsEffort
      /** L'objectif de l'année en cours, s'il est enregistré. */
      objectif: Objectif | null
      /** Les dossiers des volets Transformation et Revenu ; `null` s'ils n'ont pu être lus. */
      dossiers: Dossier[] | null
      erreurDossiers: string | null
    }

/**
 * Le tableau de bord (étape 3.2), lu le vendredi. Premier volet, l'Effort : « est-ce que je
 * travaille assez ? ». La semaine en cours face à l'objectif hebdomadaire, la régularité sur
 * douze semaines, et la répartition du temps par type d'activité. Tout est calculé par la base
 * à partir du journal et des fiches (fonction `effort_hebdomadaire`) : rien à saisir de plus.
 * Deuxième et troisième volets (étape 3.3) : la Transformation, sur une période choisie (gardée
 * dans l'adresse), et le Revenu. Chaque chiffre mène à la liste des dossiers qui le composent.
 * Quatrième et cinquième volets (étape 3.4) : les Sources, sur la même période, et l'Hygiène.
 * En tête, l'entrée de la revue du vendredi.
 */
export default function TableauDeBord() {
  const aujourdhui = dateDuJour()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [parametres, setParametres] = useSearchParams()
  const clePeriode = lirePeriode(parametres.get('periode'))
  const [sources, setSources] = useState<LectureVolet<DonneesSources>>({ phase: 'chargement' })
  const [hygiene, setHygiene] = useState<LectureVolet<Hygiene>>({ phase: 'chargement' })

  function changerPeriode(cle: ClePeriode) {
    setParametres({ periode: cle }, { replace: true })
  }

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      lireEffort(client),
      lireObjectifs(client),
      lireDossiers(client, aujourdhui),
    ]).then(([effort, objectifs, dossiers]) => {
      if (!actif) return
      if (!effort.ok) {
        setLecture({ phase: 'erreur', message: effort.erreur.message })
        return
      }
      // Sans objectifs lisibles, l'effort s'affiche quand même, sans comparaison.
      const objectif = objectifs.ok ? objectifDeLAnnee(objectifs.donnees, aujourdhui) : null
      setLecture({
        phase: 'pret',
        semaines: effort.donnees,
        objectifs: objectifsEffort(objectif),
        objectif,
        dossiers: dossiers.ok ? dossiers.donnees : null,
        erreurDossiers: dossiers.ok ? null : dossiers.erreur.message,
      })
    })
    return () => {
      actif = false
    }
  }, [aujourdhui])

  useEffect(() => {
    let actif = true
    void lireHygiene(exigerSupabase(), aujourdhui).then((resultat) => {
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
  const bornesSources = bornesPeriode(clePeriode, aujourdhui)
  useEffect(() => {
    let actif = true
    void lireSources(exigerSupabase(), bornesSources, aujourdhui).then((resultat) => {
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
    // La période se résume à ses bornes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bornesSources.debut, bornesSources.fin, aujourdhui])

  const courante = lecture.phase === 'pret' ? semaineCourante(lecture.semaines) : null
  const periode = bornesPeriode(clePeriode, aujourdhui)
  const dossiers = lecture.phase === 'pret' ? lecture.dossiers : null
  const objectif = lecture.phase === 'pret' ? lecture.objectif : null
  const transformation = useMemo(
    () => (dossiers === null ? null : calculerTransformation(dossiers, periode)),
    // La période se résume à ses bornes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dossiers, periode.debut, periode.fin],
  )
  const revenu = useMemo(
    () => (dossiers === null ? null : calculerRevenu(dossiers, aujourdhui, objectif)),
    [dossiers, aujourdhui, objectif],
  )

  return (
    <Page titre="Tableau de bord" retour={{ vers: '/plus', libelle: 'Plus' }}>
      {lecture.phase === 'erreur' ? (
        <Message genre="erreur">Le tableau de bord n'a pas pu être lu. {lecture.message}</Message>
      ) : lecture.phase === 'chargement' || courante === null ? (
        <EtatChargement />
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-2xl bg-accent-doux p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-accent-fort">Revue du vendredi</h2>
              <p className="text-sm text-accent-fort">
                Vingt minutes, en cinq étapes : chiffres, pipelines, retards, hygiène, plan de
                prospection.
              </p>
            </div>
            <LienBouton icone="calendrier" vers="/plus/revue" variante="principal">
              Commencer la revue
            </LienBouton>
          </div>

          <section aria-labelledby="effort-titre" className="flex flex-col gap-4">
            <div>
              <h2 id="effort-titre" className="text-xl font-semibold tracking-tight text-encre">
                Effort
              </h2>
              <p className="text-sm text-encre-douce">Est-ce que je travaille assez ?</p>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-base font-semibold text-encre">Cette semaine</h3>
                <p className="text-sm text-encre-douce">
                  Semaine {numeroSemaine(courante.semaine)}, du{' '}
                  {formaterDateCourte(courante.semaine, aujourdhui)} au{' '}
                  {formaterDateCourte(finDeLaSemaine(courante.semaine), aujourdhui)}
                </p>
              </div>
              <CompteurEffort semaine={courante} objectifs={lecture.objectifs} />
              {lecture.objectif === null && (
                <p className="text-sm text-encre-douce">
                  Aucun objectif pour {aujourdhui.slice(0, 4)} : les nombres s'affichent sans
                  comparaison.{' '}
                  <Link to="/plus/objectifs" className={CLASSES_LIEN}>
                    Fixer mes objectifs
                  </Link>
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="text-base font-semibold text-encre">Les 12 dernières semaines</h3>
              <HistoriqueEffort
                semaines={lecture.semaines}
                objectifs={lecture.objectifs}
                aujourdhui={aujourdhui}
              />
            </div>

            <Carte titre="Répartition du temps">
              <RepartitionTemps semaines={lecture.semaines} />
            </Carte>

            <p className="text-xs text-encre-douce">
              Tout vient du journal : rien n'est à saisir en plus. Un appel compte comme appel de
              prospection quand la personne n'avait pas encore de projet ce jour-là (ni vente ni
              achat en cours) et qu'il n'est pas consigné depuis un projet ; une fois le projet
              ouvert, l'appeler devient du suivi. Une semaine va du lundi au dimanche.
            </p>
          </section>

          {lecture.erreurDossiers !== null && (
            <Message genre="erreur">
              Les volets Transformation et Revenu n'ont pas pu être lus. {lecture.erreurDossiers}
            </Message>
          )}
          {transformation !== null && (
            <VoletTransformation
              transformation={transformation}
              periode={periode}
              onPeriode={changerPeriode}
            />
          )}
          {revenu !== null && (
            <VoletRevenu revenu={revenu} periode={clePeriode} aujourdhui={aujourdhui} />
          )}
          {sources.phase === 'erreur' ? (
            <Message genre="erreur">Le volet Sources n'a pas pu être lu. {sources.message}</Message>
          ) : sources.phase === 'pret' ? (
            <VoletSources donnees={sources.donnees} periode={periode} aujourdhui={aujourdhui} />
          ) : (
            <EtatChargement />
          )}
          {hygiene.phase === 'erreur' ? (
            <Message genre="erreur">Le volet Hygiène n'a pas pu être lu. {hygiene.message}</Message>
          ) : hygiene.phase === 'pret' ? (
            <VoletHygiene compteurs={hygiene.donnees.compteurs} />
          ) : (
            <EtatChargement />
          )}
        </>
      )}
    </Page>
  )
}
