import { describe, expect, it } from 'vitest'
import {
  estOngletPipeline,
  etatDeLOnglet,
  FILTRES_PROJETS_VIDES,
  filtrerProjets,
  memoireProjets,
  nombreFiltres,
  ongletProjets,
  sansAction,
} from './onglet-projets'

describe('ongletProjets', () => {
  it('reconnaît les cinq onglets', () => {
    expect(ongletProjets('vendeurs')).toBe('vendeurs')
    expect(ongletProjets('acquereurs')).toBe('acquereurs')
    expect(ongletProjets('a_recontacter')).toBe('a_recontacter')
    expect(ongletProjets('perdus')).toBe('perdus')
    expect(ongletProjets('gagnes')).toBe('gagnes')
  })

  it('ignore le reste, dont l’ancien onglet Transactions', () => {
    expect(ongletProjets('transactions')).toBeNull()
    expect(ongletProjets(null)).toBeNull()
    expect(ongletProjets(undefined)).toBeNull()
    expect(ongletProjets(3)).toBeNull()
  })

  it('sépare les pipelines des listes et dit l’état de chaque liste', () => {
    expect(estOngletPipeline('vendeurs')).toBe(true)
    expect(estOngletPipeline('acquereurs')).toBe(true)
    expect(estOngletPipeline('perdus')).toBe(false)
    expect(etatDeLOnglet('a_recontacter')).toBe('a_recontacter')
    expect(etatDeLOnglet('perdus')).toBe('perdu')
    expect(etatDeLOnglet('gagnes')).toBe('gagne')
  })
})

const contact = { temperature: 'chaud', source: 'pige', prochaine_action_le: null }
const tache = { echeance: '2026-12-15' }

describe('sansAction', () => {
  it('reconnaît un projet sans tâche dont le contact n’a rien de prévu', () => {
    expect(sansAction({ projet: { etat: 'actif' }, contact, prochaine: null })).toBe(true)
  })

  it('ne compte ni une tâche du projet, ni une action du contact, ni un projet gagné', () => {
    expect(sansAction({ projet: { etat: 'actif' }, contact, prochaine: tache })).toBe(false)
    expect(
      sansAction({
        projet: { etat: 'actif' },
        contact: { ...contact, prochaine_action_le: '2026-12-20' },
        prochaine: null,
      }),
    ).toBe(false)
    expect(sansAction({ projet: { etat: 'gagne' }, contact, prochaine: null })).toBe(false)
  })
})

describe('filtrerProjets', () => {
  const projets = [
    { id: 'a', projet: { etat: 'actif' }, contact, prochaine: null },
    {
      id: 'b',
      projet: { etat: 'actif' },
      contact: { temperature: 'froid', source: 'pige', prochaine_action_le: null },
      prochaine: tache,
    },
    {
      id: 'c',
      projet: { etat: 'actif' },
      contact: { temperature: 'chaud', source: 'boitage', prochaine_action_le: null },
      prochaine: tache,
    },
    { id: 'd', projet: { etat: 'actif' }, contact: null, prochaine: null },
  ]
  const ids = (liste: readonly { id: string }[]) => liste.map((p) => p.id)

  it('garde tout sans filtre', () => {
    expect(ids(filtrerProjets(projets, FILTRES_PROJETS_VIDES))).toEqual(['a', 'b', 'c', 'd'])
    expect(nombreFiltres(FILTRES_PROJETS_VIDES)).toBe(0)
  })

  it('filtre sur la température et la source du contact', () => {
    expect(
      ids(filtrerProjets(projets, { ...FILTRES_PROJETS_VIDES, temperature: 'chaud' })),
    ).toEqual(['a', 'c'])
    expect(ids(filtrerProjets(projets, { ...FILTRES_PROJETS_VIDES, source: 'pige' }))).toEqual([
      'a',
      'b',
    ])
  })

  it('« Sans action seulement » ne garde que les cartes « ! »', () => {
    const filtres = { ...FILTRES_PROJETS_VIDES, sansAction: true }
    expect(ids(filtrerProjets(projets, filtres))).toEqual(['a', 'd'])
    expect(nombreFiltres({ ...filtres, temperature: 'chaud' })).toBe(2)
  })
})

describe('memoireProjets', () => {
  const temperatures = ['chaud', 'tiede', 'froid', 'veille']
  const sources = ['pige', 'boitage']

  it('reprend l’onglet, la vue et les filtres gardés', () => {
    expect(
      memoireProjets(
        {
          onglet: 'perdus',
          vue: 'liste',
          filtres: { temperature: 'chaud', source: 'pige', sansAction: true },
        },
        temperatures,
        sources,
      ),
    ).toEqual({
      onglet: 'perdus',
      vue: 'liste',
      filtres: { temperature: 'chaud', source: 'pige', sansAction: true },
    })
  })

  it('remet les valeurs par défaut sur ce qui est illisible (mémoire d’avant H.12)', () => {
    expect(
      memoireProjets(
        { onglet: 'acquereurs', vues: { vendeurs: 'perdu' }, filtres: { source: 'inconnue' } },
        temperatures,
        sources,
      ),
    ).toEqual({ onglet: 'acquereurs', vue: 'colonnes', filtres: FILTRES_PROJETS_VIDES })
    expect(memoireProjets({}, temperatures, sources).onglet).toBe('vendeurs')
  })
})
