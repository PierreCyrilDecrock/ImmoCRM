import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { formaterPrix } from '../../lib/nombres'
import {
  LIBELLES_CHAMPS,
  listerHistoriqueContact,
  resumeChangement,
  texteValeur,
} from './historique'

describe('texteValeur', () => {
  it('écrit les valeurs comme à l’écran', () => {
    expect(texteValeur('temperature', 'tiede')).toBe('tiède')
    expect(texteValeur('roles', ['vendeur', 'acquereur'])).toBe('vendeur, acquéreur')
    expect(texteValeur('client_existant', false)).toBe('non')
    expect(texteValeur('prochaine_action_le', '2026-12-31')).toBe('31 décembre 2026')
  })

  it('dit « vide » plutôt que rien', () => {
    expect(texteValeur('source', null)).toBe('vide')
    expect(texteValeur('etiquettes', [])).toBe('vide')
    expect(texteValeur('source', { source: null, source_detail: '' })).toBe('vide')
  })

  it('réunit un groupe, la colonne principale d’abord', () => {
    expect(
      texteValeur('accord_appel', {
        accord_appel_date: '2026-12-01',
        accord_appel_preuve: 'Formulaire fictif',
        accord_appel: 'oui',
      }),
    ).toBe('oui, 1 décembre 2026, Formulaire fictif')
  })

  it('ne montre pas l’identifiant d’une autre fiche', () => {
    expect(texteValeur('recommande_par_id', '00000000-0000-4000-8000-000000000001')).toBe(
      'renseigné',
    )
  })
})

describe('texteValeur, pour les projets', () => {
  it('écrit une perte : état, motif, puis étape atteinte', () => {
    expect(
      texteValeur('sortie', {
        etat: 'perdu',
        etape: 'suivi',
        motif_perte: 'abandon',
        recontacter_le: null,
        motif_perte_detail: 'Détail fictif',
      }),
    ).toBe('perdu, projet abandonné, Détail fictif, étape suivi')
  })

  it('écrit une offre acceptée sans l’identifiant du bien', () => {
    expect(
      texteValeur('sortie', {
        etat: 'gagne',
        etape: 'visites',
        offre_le: '2026-12-31',
        offre_bien_id: '00000000-0000-4000-8000-000000000001',
      }),
    ).toBe('gagné, offre du 31 décembre 2026, étape visites')
  })

  it('écrit les montants, les dates et les listes', () => {
    expect(texteValeur('budget', { budget_max: 280000, budget_min: 200000 })).toBe(
      `au moins ${formaterPrix(200000)}, au plus ${formaterPrix(280000)}`,
    )
    expect(
      texteValeur('estimation', {
        estimation_le: '2026-12-31',
        estimation_basse: 280000,
        estimation_haute: 300000,
      }),
    ).toBe(`${formaterPrix(280000)}, ${formaterPrix(300000)}, le 31 décembre 2026`)
    expect(texteValeur('echeance_souhaitee', '2027-06-30')).toBe('30 juin 2027')
    expect(texteValeur('types_biens', ['maison', 'commerce'])).toBe('maison, commerce ou local')
    expect(texteValeur('urgence', 'moins_3_mois')).toBe('moins de 3 mois')
    expect(texteValeur('financement', 'pret')).toBe('prêt')
    expect(texteValeur('surface_min', 80)).toBe('80 m²')
    expect(texteValeur('pieces_min', 4)).toBe('4')
  })

  it('écrit un choix de la liste avec sa précision', () => {
    expect(
      texteValeur('motif_vente', { motif_vente_choix: 'achat_autre_bien', motif_vente: 'Nantes' }),
    ).toBe('Achat d’un autre bien · Nantes')
    expect(texteValeur('motif_vente', { motif_vente_choix: null, motif_vente: '' })).toBe('vide')
    expect(texteValeur('motif_vente', 'Ancien texte')).toBe('Ancien texte')
    expect(
      texteValeur('reaction', {
        reaction: 'refuse',
        raison_refus: '',
        raison_refus_choix: ['bruit', 'travaux'],
      }),
    ).toBe('refusé, Travaux à prévoir, Bruit')
    expect(texteValeur('prix', 285000)).toMatch(/285.000/)
  })

  it('écrit une réaction et sa raison', () => {
    expect(texteValeur('reaction', { reaction: 'refuse', raison_refus: 'Trop petit' })).toBe(
      'refusé, Trop petit',
    )
  })
})

describe('resumeChangement', () => {
  const ligne = {
    objet: 'contacts',
    jour: '2026-12-31',
    champ: 'temperature',
    nouvelle: 'chaud',
    origine: 'echange',
  }

  it('donne le jour, l’avant et l’après, et l’origine', () => {
    expect(resumeChangement({ ...ligne, ancienne: 'froid' })).toBe(
      '31 décembre 2026 — température : froid → chaud — lors d’un échange',
    )
  })

  it('écrit seule la valeur de départ', () => {
    expect(resumeChangement({ ...ligne, ancienne: null, origine: 'fiche' })).toBe(
      '31 décembre 2026 — température : chaud',
    )
  })
})

describe('resumeChangement, pour les projets', () => {
  it('dit de quel dossier il s’agit', () => {
    const ligne = { jour: '2026-12-31', origine: 'fiche' }
    expect(
      resumeChangement({
        ...ligne,
        objet: 'projets_vendeurs',
        champ: 'etape',
        ancienne: 'decouverte',
        nouvelle: 'estimation',
      }),
    ).toBe('31 décembre 2026 — projet de vente, étape : découverte → estimation')
    expect(
      resumeChangement({
        ...ligne,
        objet: 'projets_acquereurs',
        champ: 'archived_at',
        ancienne: null,
        nouvelle: '2026-12-31T10:00:00+00:00',
      }),
    ).toBe('31 décembre 2026 — projet d’achat, archivé : 31 décembre 2026')
  })
})

describe('resumeChangement, pour les tâches, les alertes et la pige', () => {
  const ligne = { jour: '2026-12-31', origine: 'fiche' }

  it('écrit un report et une clôture de tâche', () => {
    expect(
      resumeChangement({
        ...ligne,
        objet: 'taches',
        champ: 'echeance',
        ancienne: '2026-12-31',
        nouvelle: '2027-01-04',
      }),
    ).toBe('31 décembre 2026 — tâche, échéance : 31 décembre 2026 → 4 janvier 2027')
    expect(
      resumeChangement({
        ...ligne,
        objet: 'taches',
        champ: 'etat',
        ancienne: { etat: 'a_faire', cloturee_le: null },
        nouvelle: { etat: 'faite', cloturee_le: '2026-12-31T10:00:00+00:00' },
      }),
    ).toBe('31 décembre 2026 — tâche, état : à faire → faite, le 31 décembre 2026')
  })

  it('écrit une alerte sans sa clé', () => {
    expect(
      resumeChangement({
        ...ligne,
        objet: 'alertes_reportees',
        champ: 'report',
        ancienne: null,
        nouvelle: { cle: 'contact-x', jusqu_au: '2027-01-04', motif: 'reportee' },
      }),
    ).toBe('31 décembre 2026 — alerte, report : reportée, jusqu’au 4 janvier 2027')
  })

  it('écrit la réponse d’un appel de pige', () => {
    expect(
      resumeChangement({
        ...ligne,
        objet: 'annonces_pige',
        champ: 'appel',
        ancienne: { appels: 0, reponse: '', rappel_le: null },
        nouvelle: { appels: 1, reponse: 'a_rappeler', rappel_le: '2027-01-04' },
      }),
    ).toBe(
      '31 décembre 2026 — annonce de pige, appel : 0 appel → 1 appel, à rappeler, rappel le 4 janvier 2027',
    )
  })
})

/** Les champs suivis, lus dans les migrations de l'historique. */
const MIGRATIONS = [
  '0060_historique_contacts',
  '0061_historique_biens_projets',
  '0062_historique_mandats_ventes',
]
const SQL_HISTORIQUE = MIGRATIONS.map((nom) =>
  readFileSync(new URL(`../../../supabase/migrations/${nom}.sql`, import.meta.url), 'utf8'),
).join('\n')

describe('les champs suivis', () => {
  it('ont tous un nom en clair', () => {
    const champs = [...SQL_HISTORIQUE.matchAll(/^\s+'(?:valeur|evenement):(\w+)/gm)].map(
      (m) => m[1],
    )
    expect(champs.length).toBeGreaterThan(70)
    expect(champs.filter((champ) => LIBELLES_CHAMPS[champ ?? ''] === undefined)).toEqual([])
  })
})

describe('listerHistoriqueContact', () => {
  it('lit les lignes rattachées à la personne', async () => {
    const { client, appels } = fauxClient({ data: [], error: null })
    const resultat = await listerHistoriqueContact(client, 'c1')
    expect(resultat).toEqual({ ok: true, donnees: [] })
    expect(appels).toContainEqual(['from', 'historique'])
    expect(appels).toContainEqual(['eq', 'contact_id', 'c1'])
  })
})
