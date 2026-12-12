import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { calculerChaine } from './calcul'
import {
  anneesProposees,
  brouillonObjectif,
  enregistrerObjectif,
  lireDonneesReelles,
  nombreChampsModifies,
  objectifPrecedent,
  parametresDuBrouillon,
  phraseModifications,
  verifierObjectif,
  type Brouillon,
  type Objectif,
} from './objectifs'

function objectif(valeurs: Partial<Objectif>): Objectif {
  return {
    id: 'o1',
    user_id: 'u1',
    created_at: '2026-01-02T08:00:00Z',
    updated_at: '2026-01-02T08:00:00Z',
    annee: 2026,
    honoraires_vises: 60_000,
    honoraire_moyen: 6_000,
    taux_contacts_estimations: 10,
    taux_estimations_mandats: 40,
    taux_mandats_ventes: 50,
    effort_appels: 50,
    effort_portes: 100,
    effort_contacts: null,
    effort_estimations: 2,
    ...valeurs,
  }
}

const SAISIE: Brouillon = {
  honorairesVises: '60 000',
  honoraireMoyen: '6000',
  contactsEstimations: '10',
  estimationsMandats: '40',
  mandatsVentes: '50',
  effortAppels: '50',
  effortPortes: '',
  effortContacts: '',
  effortEstimations: '',
}

describe('brouillonObjectif', () => {
  it('reprend l’objectif enregistré', () => {
    expect(brouillonObjectif(objectif({ taux_mandats_ventes: 12.5 }), null)).toEqual({
      honorairesVises: '60 000',
      honoraireMoyen: '6 000',
      contactsEstimations: '10',
      estimationsMandats: '40',
      mandatsVentes: '12,5',
      effortAppels: '50',
      effortPortes: '100',
      effortContacts: '',
      effortEstimations: '2',
    })
  })

  it('part des taux de départ, montants vides, pour une première année', () => {
    expect(brouillonObjectif(null, null)).toEqual({
      honorairesVises: '',
      honoraireMoyen: '',
      contactsEstimations: '10',
      estimationsMandats: '40',
      mandatsVentes: '50',
      effortAppels: '',
      effortPortes: '',
      effortContacts: '',
      effortEstimations: '',
    })
  })

  it('reprend les taux et l’effort de l’année précédente, sans l’objectif', () => {
    const brouillon = brouillonObjectif(null, objectif({ taux_contacts_estimations: 8 }))
    expect(brouillon.honorairesVises).toBe('')
    expect(brouillon.honoraireMoyen).toBe('6 000')
    expect(brouillon.contactsEstimations).toBe('8')
    expect(brouillon.effortAppels).toBe('50')
  })
})

describe('parametresDuBrouillon', () => {
  it('lit les montants à la française et les taux à virgule', () => {
    expect(parametresDuBrouillon({ ...SAISIE, mandatsVentes: '12,5 %' })).toEqual({
      honorairesVises: 60_000,
      honoraireMoyen: 6_000,
      taux: { contactsEstimations: 10, estimationsMandats: 40, mandatsVentes: 12.5 },
    })
  })

  it('suit chaque frappe : un taux modifié change toute la chaîne', () => {
    const avant = calculerChaine(parametresDuBrouillon(SAISIE) ?? SANS_CALCUL)
    const apres = calculerChaine(
      parametresDuBrouillon({ ...SAISIE, estimationsMandats: '20' }) ?? SANS_CALCUL,
    )
    expect(avant?.contacts.an).toBe(500)
    expect(apres?.estimations.an).toBe(100)
    expect(apres?.contacts.an).toBe(1000)
  })

  it('attend que tout se lise', () => {
    expect(parametresDuBrouillon({ ...SAISIE, honorairesVises: '' })).toBeNull()
    expect(parametresDuBrouillon({ ...SAISIE, mandatsVentes: '0' })).toBeNull()
    expect(parametresDuBrouillon({ ...SAISIE, mandatsVentes: '150' })).toBeNull()
    expect(parametresDuBrouillon({ ...SAISIE, honoraireMoyen: 'six mille' })).toBeNull()
  })
})

const SANS_CALCUL = {
  honorairesVises: 0,
  honoraireMoyen: 0,
  taux: { contactsEstimations: 0, estimationsMandats: 0, mandatsVentes: 0 },
}

describe('verifierObjectif', () => {
  it('prépare les valeurs à enregistrer ; un effort vide reste vide', () => {
    expect(verifierObjectif(2027, SAISIE)).toEqual({
      ok: true,
      valeurs: {
        annee: 2027,
        honoraires_vises: 60_000,
        honoraire_moyen: 6_000,
        taux_contacts_estimations: 10,
        taux_estimations_mandats: 40,
        taux_mandats_ventes: 50,
        effort_appels: 50,
        effort_portes: null,
        effort_contacts: null,
        effort_estimations: null,
      },
    })
  })

  it('explique chaque champ à corriger, en français', () => {
    const verification = verifierObjectif(2027, {
      ...SAISIE,
      honorairesVises: '',
      honoraireMoyen: '6 000,50',
      contactsEstimations: '0',
      estimationsMandats: '40,25',
      mandatsVentes: '',
      effortPortes: '2000',
      effortContacts: '3,5',
    })
    expect(verification).toEqual({
      ok: false,
      erreurs: {
        honorairesVises: 'Indiquez vos honoraires visés sur l’année.',
        honoraireMoyen: 'Indiquez un montant en euros, sans centimes (6 000, par exemple).',
        contactsEstimations: 'Indiquez un pourcentage entre 0,1 et 100, une décimale au plus.',
        estimationsMandats: 'Indiquez un pourcentage entre 0,1 et 100, une décimale au plus.',
        mandatsVentes: 'Indiquez un taux.',
        effortPortes: 'Indiquez un nombre entier, de 0 à 1 000.',
        effortContacts: 'Indiquez un nombre entier, de 0 à 1 000.',
      },
    })
  })
})

describe('modifications', () => {
  it('compte les champs changés, sans tenir compte des espaces', () => {
    expect(nombreChampsModifies(SAISIE, { ...SAISIE, honorairesVises: '60000' })).toBe(0)
    expect(
      nombreChampsModifies(
        { ...SAISIE, mandatsVentes: '12.5' },
        { ...SAISIE, mandatsVentes: '12,5' },
      ),
    ).toBe(0)
    expect(nombreChampsModifies({ ...SAISIE, mandatsVentes: '45', effortAppels: '' }, SAISIE)).toBe(
      2,
    )
  })

  it('le dit en une phrase', () => {
    expect(phraseModifications(0)).toBeNull()
    expect(phraseModifications(1)).toBe('1 champ modifié')
    expect(phraseModifications(3)).toBe('3 champs modifiés')
  })
})

describe('années', () => {
  it('propose l’année en cours, la suivante et celles enregistrées', () => {
    expect(anneesProposees(2026, [])).toEqual([2026, 2027])
    expect(anneesProposees(2026, [objectif({ annee: 2025 }), objectif({ annee: 2026 })])).toEqual([
      2025, 2026, 2027,
    ])
  })

  it('trouve l’objectif précédent le plus proche', () => {
    const liste = [objectif({ annee: 2024, id: 'a' }), objectif({ annee: 2026, id: 'b' })]
    expect(objectifPrecedent(2027, liste)?.id).toBe('b')
    expect(objectifPrecedent(2025, liste)?.id).toBe('a')
    expect(objectifPrecedent(2024, liste)).toBeNull()
  })
})

describe('accès aux données', () => {
  it('enregistre une ligne par compte et par année', async () => {
    const { client, appels } = fauxClient({ data: objectif({}), error: null })
    const verification = verifierObjectif(2026, SAISIE)
    if (!verification.ok) throw new Error('saisie refusée')
    const resultat = await enregistrerObjectif(client, verification.valeurs)
    expect(resultat.ok).toBe(true)
    expect(appels).toContainEqual(['from', 'objectifs'])
    expect(appels).toContainEqual(['upsert', verification.valeurs, { onConflict: 'user_id,annee' }])
  })

  it('lit les données réelles de la période', async () => {
    const { client, appels } = fauxClient({
      data: [
        {
          premiere_donnee: '2026-01-10',
          debut: '2026-01-10',
          fin: '2026-12-11',
          contacts: 420,
          estimations: 38,
          mandats: 15,
          ventes: 8,
        },
      ],
      error: null,
    })
    expect(await lireDonneesReelles(client)).toEqual({
      ok: true,
      donnees: {
        premiereDonnee: '2026-01-10',
        debut: '2026-01-10',
        fin: '2026-12-11',
        contacts: 420,
        estimations: 38,
        mandats: 15,
        ventes: 8,
      },
    })
    expect(appels[0]).toEqual(['rpc', 'objectifs_donnees_reelles', {}])
  })

  it('sans aucune fiche, il n’y a pas de première donnée', async () => {
    const { client } = fauxClient({
      data: [
        {
          premiere_donnee: null,
          debut: null,
          fin: '2026-12-11',
          contacts: 0,
          estimations: 0,
          mandats: 0,
          ventes: 0,
        },
      ],
      error: null,
    })
    const resultat = await lireDonneesReelles(client)
    expect(resultat.ok && resultat.donnees.premiereDonnee).toBeNull()
  })

  it('transmet l’erreur en français', async () => {
    const { client } = fauxClient('panne')
    const resultat = await lireDonneesReelles(client)
    expect(resultat.ok === false && resultat.erreur.genre).toBe('reseau')
  })
})
