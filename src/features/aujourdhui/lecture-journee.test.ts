import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { lireJournee } from './lecture-journee'
import { LIMITES } from './journee'

/**
 * Le faux client renvoie la même ligne à toutes les lectures : elle porte donc aussi les
 * dates que les alertes classent par urgence.
 */
const DATES = {
  premiere_echeance: '2026-11-10',
  sans_nouvelles_depuis: '2026-11-01',
  calme_depuis: '2026-11-01',
  // Une échéance professionnelle lointaine et l'objectif de formation atteint : pas d'alerte.
  fin_le: '2027-06-30',
  suivie_le: '2026-03-01',
  heures: 14,
}

describe('lireJournee', () => {
  it('lit chaque bloc avec une limite, et dit qu’une journée vide est vide', async () => {
    const { client, appels } = fauxClient({ data: [], error: null, count: 0 })
    const journee = await lireJournee(client, '2026-11-17')
    expect(journee.agenda).toEqual({ ok: true, donnees: { lignes: [], total: 0 } })
    expect(journee.relances).toEqual({ ok: true, donnees: { lignes: [], total: 0 } })
    expect(journee.taches).toEqual({ ok: true, donnees: { lignes: [], total: 0 } })
    // Sans aucun export ni aucune fiche, la base ne sert pas encore : rien à rappeler.
    expect(journee.alertes).toEqual({ ok: true, donnees: [] })
    expect(journee.dernierExport).toEqual({ jours: null })
    expect(journee.nouveautes).toEqual({ ok: true, donnees: { lignes: [], total: 0 } })
    // Les biens à proposer (étape 2.7), calculés par la base.
    expect(journee.rapprochements).toEqual({ ok: true, donnees: { groupes: [], total: 0 } })
    expect(appels).toContainEqual([
      'rpc',
      'rapprochements_nouveaux',
      { p_aujourdhui: '2026-11-17', p_limite: LIMITES.rapprochements },
    ])
    // Aucune lecture sans borne : chaque liste demande une plage de lignes.
    const plages = appels.filter(([nom]) => nom === 'range')
    expect(plages.length).toBeGreaterThanOrEqual(7)
    for (const [, debut, fin] of plages) {
      expect(debut).toBe(0)
      expect(Number(fin)).toBeLessThan(LIMITES.alertesReportees)
    }
    expect(appels).toContainEqual([
      'rpc',
      'projets_sans_activite',
      { p_aujourdhui: '2026-11-17', p_jours: 15, p_limite: LIMITES.projetsSansActivite },
    ])
    // Les alertes des mandats (étape 2.2) : échéances à 30 et 15 jours, vendeurs sans nouvelles.
    expect(appels).toContainEqual([
      'rpc',
      'mandats_a_echeance',
      { p_aujourdhui: '2026-11-17', p_limite: LIMITES.mandatsEcheance },
    ])
    expect(appels).toContainEqual([
      'rpc',
      'mandats_sans_nouvelles',
      { p_aujourdhui: '2026-11-17', p_jours: 15, p_limite: LIMITES.vendeursSansNouvelles },
    ])
    // Les échéances des ventes (étape 2.4) : à 7 jours ou moins, ou dépassées.
    expect(appels).toContainEqual([
      'rpc',
      'transactions_echeances_proches',
      { p_aujourdhui: '2026-11-17', p_jours: 7, p_limite: LIMITES.echeancesVentes },
    ])
    // Les mises en vente en retard et les alertes reportées (étape 2.10).
    expect(appels).toContainEqual([
      'rpc',
      'mandats_checklist_en_retard',
      { p_aujourdhui: '2026-11-17', p_limite: LIMITES.checklistsEnRetard },
    ])
    expect(appels).toContainEqual(['from', 'alertes_reportees'])
    expect(appels).toContainEqual(['gte', 'jusqu_au', '2026-11-18'])
    // Les obligations personnelles (étape 4.5) : échéances à 60 jours, formations de l'année.
    expect(appels).toContainEqual(['from', 'echeances_pro'])
    expect(appels).toContainEqual(['lte', 'fin_le', '2027-01-16'])
    expect(appels).toContainEqual(['from', 'formations'])
    expect(appels).toContainEqual(['gte', 'suivie_le', '2026-01-01'])
  })

  it('lit les rappels de pige dus ce jour ou en retard', async () => {
    const annonce = {
      ...DATES,
      id: 'a1',
      reponse: 'a_rappeler',
      rappel_le: '2026-11-17',
      contact_id: 'c1',
      adresse: '2 Rue Fictive',
    }
    const { client, appels } = fauxClient({ data: [annonce], error: null, count: 1 })
    const journee = await lireJournee(client, '2026-11-17')
    expect(journee.rappelsPige.ok && journee.rappelsPige.donnees.map((r) => r.annonce.id)).toEqual([
      'a1',
    ])
    expect(appels).toContainEqual(['from', 'annonces_pige'])
    expect(appels).toContainEqual(['lte', 'rappel_le', '2026-11-17'])
  })

  it('ne rappelle pas d’exporter quand le dernier export est récent', async () => {
    const { client } = fauxClient({
      data: [{ ...DATES, dernier_export_le: '2026-11-15T09:00:00Z' }],
      error: null,
      count: 0,
    })
    const journee = await lireJournee(client, '2026-11-17')
    expect(journee.alertes.ok && journee.alertes.donnees.map((g) => g.cle)).not.toContain(
      'export_a_faire',
    )
    // La ligne calme du pied de page, elle, le dit toujours.
    expect(journee.dernierExport).toEqual({ jours: 2 })
  })

  it('signale une sauvegarde automatique qui ne se fait plus', async () => {
    const { client } = fauxClient({
      data: [
        {
          ...DATES,
          dernier_export_le: '2026-11-15T09:00:00Z',
          derniere_sauvegarde_le: '2026-11-02T03:00:00Z',
        },
      ],
      error: null,
      count: 0,
    })
    const journee = await lireJournee(client, '2026-11-17')
    const groupe = journee.alertes.ok
      ? journee.alertes.donnees.find((g) => g.cle === 'export_a_faire')
      : undefined
    expect(groupe?.alertes).toEqual([
      { genre: 'sauvegarde_en_retard', cle: 'sauvegarde', jours: 15 },
    ])
  })

  it('rappelle d’exporter quand le dernier export a 7 jours', async () => {
    const { client } = fauxClient({
      data: [{ ...DATES, dernier_export_le: '2026-11-10T09:00:00Z' }],
      error: null,
      count: 0,
    })
    const journee = await lireJournee(client, '2026-11-17')
    const groupe = journee.alertes.ok
      ? journee.alertes.donnees.find((g) => g.cle === 'export_a_faire')
      : undefined
    expect(groupe?.alertes).toEqual([{ genre: 'export_a_faire', cle: 'export', jours: 7 }])
  })

  it('rappelle d’exporter, sans export, une fois la base utilisée depuis 7 jours', async () => {
    const { client, appels } = fauxClient({
      data: [{ ...DATES, created_at: '2026-11-09T09:00:00Z' }],
      error: null,
      count: 0,
    })
    const journee = await lireJournee(client, '2026-11-17')
    const groupe = journee.alertes.ok
      ? journee.alertes.donnees.find((g) => g.cle === 'export_a_faire')
      : undefined
    expect(groupe?.alertes).toEqual([{ genre: 'export_a_faire', cle: 'export', jours: null }])
    // La première fiche créée, archivées comprises.
    expect(appels).toContainEqual(['order', 'created_at', { ascending: true }])
  })

  it('ne rappelle pas d’exporter une base utilisée depuis moins de 7 jours', async () => {
    const { client } = fauxClient({
      data: [{ ...DATES, created_at: '2026-11-12T09:00:00Z' }],
      error: null,
      count: 0,
    })
    const journee = await lireJournee(client, '2026-11-17')
    expect(journee.alertes.ok && journee.alertes.donnees.map((g) => g.cle)).not.toContain(
      'export_a_faire',
    )
    expect(journee.dernierExport).toEqual({ jours: null })
  })

  it('compte les tâches faites depuis minuit, heure de Paris, sans lire de ligne', async () => {
    const { client, appels } = fauxClient({ data: [], error: null, count: 3 })
    const journee = await lireJournee(client, '2026-11-17')
    expect(journee.faitesDuJour).toEqual({ ok: true, donnees: 3 })
    expect(appels).toContainEqual(['select', 'id', { count: 'exact', head: true }])
    expect(appels).toContainEqual(['eq', 'etat', 'faite'])
    expect(appels).toContainEqual(['gte', 'cloturee_le', '2026-11-16T23:00:00.000Z'])
  })

  it('reprend le nom affiché des réglages déjà lus pour les sauvegardes', async () => {
    const { client } = fauxClient({
      data: [{ ...DATES, nom_affiche: 'Camille', dernier_export_le: '2026-11-15T09:00:00Z' }],
      error: null,
      count: 0,
    })
    const journee = await lireJournee(client, '2026-11-17')
    expect(journee.nomAffiche).toBe('Camille')
  })

  it('montre l’erreur dans chaque bloc quand la base ne répond pas', async () => {
    const { client } = fauxClient('panne')
    const journee = await lireJournee(client, '2026-11-17')
    expect(journee.agenda.ok).toBe(false)
    expect(journee.alertes.ok).toBe(false)
    expect(journee.nouveautes.ok).toBe(false)
    expect(journee.rapprochements.ok).toBe(false)
    expect(journee.faitesDuJour.ok).toBe(false)
    expect(journee.nomAffiche).toBe('')
    expect(journee.dernierExport).toBeNull()
  })
})
