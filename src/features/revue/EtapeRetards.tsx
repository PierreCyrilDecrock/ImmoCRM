import { useCallback, useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterJourCourt } from '../../lib/dates'
import { listerPage } from '../../lib/donnees'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { prochainLundi } from '../taches/echeances'
import ListeTaches from '../taches/ListeTaches'
import {
  completerTaches,
  conditionsVue,
  reporterTache,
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
 * de la page Tâches. « Tout reporter à lundi » repousse d'un geste celles qui restent.
 */
export default function EtapeRetards({ aujourdhui }: Props) {
  const { notifier } = useNotifications()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [report, setReport] = useState(false)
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

  async function toutReporter(taches: readonly TacheAffichee[]) {
    setReport(true)
    const client = exigerSupabase()
    let echecs = 0
    for (const { tache } of taches) {
      const resultat = await reporterTache(client, tache.id, lundi)
      if (!resultat.ok) echecs += 1
    }
    setReport(false)
    const reussies = taches.length - echecs
    if (echecs > 0) {
      notifier(
        'erreur',
        `${accorder(echecs, 'tâche n’a', 'tâches n’ont')} pas pu être reportée${echecs > 1 ? 's' : ''}.`,
      )
    }
    if (reussies > 0) {
      notifier(
        'succes',
        `${accorder(reussies, 'tâche reportée', 'tâches reportées')} au ${formaterJourCourt(lundi, aujourdhui)}.`,
      )
    }
    relire()
  }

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
          icone="horloge"
          disabled={report}
          onClick={() => void toutReporter(lecture.taches)}
        >
          {report ? 'Report…' : `Tout reporter à lundi`}
        </Bouton>
      </div>
      <div className="rounded-2xl bg-surface px-3 ring-1 ring-bord md:px-4">
        <ListeTaches taches={lecture.taches} aujourdhui={aujourdhui} onChangement={relire} />
      </div>
    </div>
  )
}
