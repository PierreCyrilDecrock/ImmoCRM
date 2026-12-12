import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Carte from '../components/Carte'
import EtatChargement from '../components/EtatChargement'
import Message from '../components/Message'
import Page from '../components/Page'
import { lireObjectifs } from '../features/objectifs/objectifs'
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
import { CLASSES_LIEN } from '../features/contacts/coordonnees'
import { dateDuJour, formaterDateCourte, numeroSemaine } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      semaines: SemaineEffort[]
      objectifs: ObjectifsEffort
      /** Un objectif est enregistré pour l'année en cours. */
      objectifFixe: boolean
    }

/**
 * Le tableau de bord (étape 3.2), lu le vendredi. Premier volet, l'Effort : « est-ce que je
 * travaille assez ? ». La semaine en cours face à l'objectif hebdomadaire, la régularité sur
 * douze semaines, et la répartition du temps par type d'activité. Tout est calculé par la base
 * à partir du journal et des fiches (fonction `effort_hebdomadaire`) : rien à saisir de plus.
 * Les volets Transformation et Revenu viendront à l'étape 3.3.
 */
export default function TableauDeBord() {
  const aujourdhui = dateDuJour()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireEffort(client), lireObjectifs(client)]).then(([effort, objectifs]) => {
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
        objectifFixe: objectif !== null,
      })
    })
    return () => {
      actif = false
    }
  }, [aujourdhui])

  const courante = lecture.phase === 'pret' ? semaineCourante(lecture.semaines) : null

  return (
    <Page titre="Tableau de bord" retour={{ vers: '/plus', libelle: 'Plus' }}>
      {lecture.phase === 'erreur' ? (
        <Message genre="erreur">Le tableau de bord n'a pas pu être lu. {lecture.message}</Message>
      ) : lecture.phase === 'chargement' || courante === null ? (
        <EtatChargement />
      ) : (
        <>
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
              {!lecture.objectifFixe && (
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
        </>
      )}
    </Page>
  )
}
