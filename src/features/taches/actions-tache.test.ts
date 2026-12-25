import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ContexteNotifications,
  type ActionNotification,
  type GenreNotification,
} from '../../components/notifications-contexte'
import { fauxClientTables } from '../../lib/faux-client'
import { useActionsTache } from './actions-tache'
import { tacheEssai } from './tache-essai'

const essai = vi.hoisted(() => ({
  client: null as unknown,
  departAnnule: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({ exigerSupabase: () => essai.client }))
// Les animations ont besoin d'une page : seuls le début et l'annulation d'un départ comptent ici.
vi.mock('./departs', () => {
  const depart = () => ({ finie: Promise.resolve(), annuler: essai.departAnnule })
  return { departCochee: depart, departReportee: depart, annoncerRetour: vi.fn() }
})

const AUJOURDHUI = '2026-11-17'
const panne = { data: null, error: { message: 'refus simulé' }, status: 500 }
const reussite = (data: unknown) => ({ data, error: null })

type Annonce = { genre: GenreNotification; texte: string; action: ActionNotification | undefined }

/** Appelle le crochet le temps d'un rendu et rend ses gestes, avec ce qu'ils annoncent. */
function preparer(reponses: Parameters<typeof fauxClientTables>[0]) {
  const faux = fauxClientTables(reponses)
  essai.client = faux.client
  const annonces: Annonce[] = []
  const onChangement = vi.fn()
  let gestes: ReturnType<typeof useActionsTache> | undefined
  function Sonde() {
    gestes = useActionsTache(onChangement)
    return null
  }
  const notifications = {
    notifier: (genre: GenreNotification, texte: string, action?: ActionNotification) => {
      annonces.push({ genre, texte, action })
    },
  }
  renderToString(
    createElement(ContexteNotifications.Provider, { value: notifications }, createElement(Sonde)),
  )
  if (gestes === undefined) throw new Error('crochet non appelé')
  return { gestes, annonces, onChangement, demandes: faux.demandes }
}

/** Les paramètres de chaque appel d'une fonction de la base. */
function parametres(demandes: { cible: string; appels: unknown[][] }[], fonction: string) {
  return demandes.filter((d) => d.cible === fonction).map((d) => d.appels[0]?.[2])
}

/** Les valeurs écrites par chaque modification d'une tâche. */
function ecritures(demandes: { cible: string; appels: unknown[][] }[]) {
  return demandes
    .filter((d) => d.cible === 'taches')
    .map((d) => d.appels.find((appel) => appel[0] === 'update')?.[1])
}

const serie = tacheEssai({
  id: 't1',
  echeance: AUJOURDHUI,
  recurrence: 'semaine',
  recurrence_ancre: AUJOURDHUI,
  recurrence_rang: 0,
})

beforeEach(() => essai.departAnnule.mockClear())

describe('cocher et annuler une tâche', () => {
  it('clôt la tâche, annonce la prochaine fois et relit la liste', async () => {
    const suivante = tacheEssai({ id: 't2', echeance: '2026-11-24' })
    const { gestes, annonces, onChangement, demandes } = preparer({
      cloturer_tache: reussite([suivante]),
    })
    expect(await gestes.cocher(serie, AUJOURDHUI)).toBe(true)
    expect(parametres(demandes, 'cloturer_tache')).toEqual([
      { p_id: 't1', p_etat: 'faite', p_suivante_echeance: '2026-11-24', p_suivante_rang: 1 },
    ])
    expect(annonces[0]?.texte).toContain('Tâche faite. Prochaine fois')
    expect(onChangement).toHaveBeenCalledOnce()
  })

  it('« Annuler » retire l’occurrence créée sans en créer d’autre, puis rouvre la tâche', async () => {
    const suivante = tacheEssai({
      id: 't2',
      echeance: '2026-11-24',
      recurrence: 'semaine',
      recurrence_ancre: AUJOURDHUI,
      recurrence_rang: 1,
    })
    const { gestes, annonces, demandes } = preparer({
      cloturer_tache: [reussite([suivante]), reussite([])],
      taches: reussite(serie),
    })
    await gestes.cocher(serie, AUJOURDHUI)
    annonces[0]?.action?.onAction()
    await vi.waitFor(() => expect(annonces).toHaveLength(2))
    expect(parametres(demandes, 'cloturer_tache')[1]).toEqual({ p_id: 't2', p_etat: 'annulee' })
    expect(ecritures(demandes)).toEqual([{ etat: 'a_faire', cloturee_le: null }])
    expect(annonces[1]?.texte).toBe('Tâche remise dans les tâches à faire')
  })

  it('en cas d’échec, le dit, remet la ligne et ne relit pas la liste', async () => {
    const { gestes, annonces, onChangement } = preparer({ cloturer_tache: panne })
    expect(await gestes.cocher(serie, AUJOURDHUI)).toBe(false)
    expect(annonces).toEqual([
      expect.objectContaining({ genre: 'erreur', texte: expect.stringContaining('a échoué') }),
    ])
    expect(essai.departAnnule).toHaveBeenCalledOnce()
    expect(onChangement).not.toHaveBeenCalled()
  })

  it('annuler toute la série ne crée pas d’occurrence suivante', async () => {
    const { gestes, demandes } = preparer({ cloturer_tache: reussite([]) })
    await gestes.annuler(serie, AUJOURDHUI, true)
    expect(parametres(demandes, 'cloturer_tache')).toEqual([{ p_id: 't1', p_etat: 'annulee' }])
  })

  it('rouvre une tâche', async () => {
    const { gestes, demandes, onChangement } = preparer({ taches: reussite(serie) })
    expect(await gestes.rouvrir(serie)).toBe(true)
    expect(ecritures(demandes)).toEqual([{ etat: 'a_faire', cloturee_le: null }])
    expect(onChangement).toHaveBeenCalledOnce()
  })
})

describe('reporter', () => {
  it('change la date et « Annuler » rend l’ancienne', async () => {
    const { gestes, annonces, demandes } = preparer({ taches: reussite(serie) })
    expect(await gestes.reporter(serie, '2026-11-20', AUJOURDHUI)).toBe(true)
    annonces[0]?.action?.onAction()
    await vi.waitFor(() => expect(annonces).toHaveLength(2))
    expect(ecritures(demandes)).toEqual([{ echeance: '2026-11-20' }, { echeance: AUJOURDHUI }])
  })

  it('dit qu’un report a échoué', async () => {
    const { gestes, annonces, onChangement } = preparer({ taches: panne })
    expect(await gestes.reporter(serie, '2026-11-20', AUJOURDHUI)).toBe(false)
    expect(annonces[0]?.texte).toContain('Le report a échoué.')
    expect(onChangement).not.toHaveBeenCalled()
  })

  it('en report groupé, compte les échecs et « Annuler » ne touche que les tâches reportées', async () => {
    const autre = tacheEssai({ id: 't9', echeance: '2026-11-10' })
    // La base ne rend qu'une des deux lignes : l'autre n'a pas été reportée.
    const { gestes, annonces, demandes, onChangement } = preparer({
      taches: [reussite([serie]), reussite([serie])],
    })
    expect(await gestes.reporterToutes([serie, autre], '2026-11-23', AUJOURDHUI)).toBe(true)
    expect(annonces.map((a) => a.genre)).toEqual(['erreur', 'succes'])
    expect(annonces[0]?.texte).toContain('1 tâche')
    expect(annonces[1]?.texte).toContain('1 tâche reportée')
    expect(onChangement).toHaveBeenCalledOnce()

    annonces[1]?.action?.onAction()
    await vi.waitFor(() => expect(annonces).toHaveLength(3))
    // Une demande pour le report, une pour l'annulation : pas une par tâche.
    expect(ecritures(demandes)).toEqual([{ echeance: '2026-11-23' }, { echeance: AUJOURDHUI }])
  })

  it('ne fait rien sans tâche à reporter', async () => {
    const { gestes, demandes, onChangement } = preparer({})
    expect(await gestes.reporterToutes([], '2026-11-23', AUJOURDHUI)).toBe(false)
    expect(demandes).toEqual([])
    expect(onChangement).not.toHaveBeenCalled()
  })
})
