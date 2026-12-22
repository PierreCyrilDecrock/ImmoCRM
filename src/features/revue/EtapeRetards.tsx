import { useCallback, useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Message from '../../components/Message'
import { listerPage } from '../../lib/donnees'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { TOUTES, useActionsTache } from '../taches/actions-tache'
import { prochainLundi } from '../taches/echeances'
import ListeTaches from '../taches/ListeTaches'
import {
  completerTaches,
  conditionsVue,
  TAILLE_PAGE_TACHES,
  type TacheAffichee,
} from '../taches/taches'

type Props = { aujourdhui: string }

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; taches: TacheAffichee[]; total: number }

/**
 * Étape 3 de la revue : les tâches en retard, à traiter ou reporter. Chacune se coche (boucle
 * de relance si elle est liée à un contact), se reporte ou s'ouvre, avec les gestes habituels
 * de la page Tâches. « Tout reporter à lundi » repousse d'un geste celles qui restent, avec
 * « Annuler » dans la confirmation (même geste que Tâches et agenda).
 */
export default function EtapeRetards({ aujourdhui }: Props) {
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const lundi = prochainLundi(aujourdhui)

  const relire = useCallback(() => {
    const client = exigerSupabase()
    void listerPage(client, 'taches', {
      filtres: conditionsVue('en_retard', aujourdhui),
      tri: [{ colonne: 'echeance' }, { colonne: 'priorite' }, { colonne: 'id' }],
      debut: 0,
      taille: TAILLE_PAGE_TACHES,
      compter: true,
    }).then(async (page) => {
      if (!page.ok) {
        setLecture({ phase: 'erreur', message: page.erreur.message })
        return
      }
      const taches = await completerTaches(client, page.donnees.lignes)
      setLecture(
        taches.ok
          ? { phase: 'pret', taches: taches.donnees, total: page.donnees.total ?? 0 }
          : { phase: 'erreur', message: taches.erreur.message },
      )
    })
  }, [aujourdhui])

  useEffect(relire, [relire])

  const actions = useActionsTache(relire)
  const report = actions.occupee === TOUTES

  if (lecture.phase === 'chargement') return <EtatChargement />
  if (lecture.phase === 'erreur') {
    return <Message genre="erreur">Les tâches n’ont pas pu être lues. {lecture.message}</Message>
  }
  if (lecture.taches.length === 0) {
    return (
      <EtatVide icone="succes" titre="Aucune tâche en retard">
        Rien ne traîne : passez à l’étape suivante.
      </EtatVide>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-encre-douce">
          {accorder(lecture.total, 'tâche en retard', 'tâches en retard')}, la plus ancienne
          d’abord.
          {lecture.total > lecture.taches.length &&
            ` Les ${lecture.taches.length} premières sont affichées.`}
        </p>
        <Bouton
          variante="secondaire"
          icone="reporter"
          disabled={report}
          onClick={() =>
            void actions.reporterToutes(
              lecture.taches.map(({ tache }) => tache),
              lundi,
              aujourdhui,
            )
          }
        >
          {report ? 'Report…' : `Tout reporter à lundi`}
        </Bouton>
      </div>
      <div className="overflow-hidden rounded-2xl bg-surface ring-1 ring-bord">
        <ListeTaches taches={lecture.taches} aujourdhui={aujourdhui} onChangement={relire} />
      </div>
    </div>
  )
}
