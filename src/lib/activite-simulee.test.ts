import { describe, expect, it } from 'vitest'
import {
  exigencesEtapeAcquereur,
  type EtapeAcquereur,
} from '../features/acquereurs/pipeline-acquereur'
import { exigencesEtape, type EtapeVendeur } from '../features/projets/pipeline-vendeur'
import {
  enregistrerActiviteSimulee,
  ETIQUETTE_ACTIVITE_SIMULEE,
  JEU_ACTIVITE_SIMULEE,
  NOMBRE_BIENS_SIMULES,
  NOMBRE_CONTACTS_SIMULES,
  planActiviteSimulee,
} from './activite-simulee'
import { dateDuJour } from './dates'
import { insererDonneesFictives } from './donnees-fictives'
import { fauxClient } from './faux-client'

const maintenant = new Date('2026-12-09T08:00:00+01:00')
const aujourdhui = dateDuJour(maintenant)
const plan = planActiviteSimulee(maintenant)

const vide = (valeur: unknown) =>
  valeur === undefined ||
  valeur === null ||
  valeur === '' ||
  (Array.isArray(valeur) && valeur.length === 0)

describe('activité simulée : les fiches', () => {
  it('compte 48 contacts et 20 biens, tous clairement fictifs', () => {
    expect(plan.contacts).toHaveLength(NOMBRE_CONTACTS_SIMULES)
    expect(NOMBRE_CONTACTS_SIMULES).toBe(48)
    expect(plan.biens).toHaveLength(NOMBRE_BIENS_SIMULES)
    expect(NOMBRE_BIENS_SIMULES).toBe(20)
    for (const contact of plan.contacts) {
      expect(contact.telephones?.[0]).toMatch(/^\+3363998\d{4}$/)
      expect(contact.courriels?.[0]).toMatch(/@exemple\.invalid$/)
      expect(contact.ville).toBe('Villefictive')
      expect(contact.code_postal).toBe('00000')
      expect(contact.etiquettes).toEqual(
        expect.arrayContaining(['fictif', ETIQUETTE_ACTIVITE_SIMULEE]),
      )
    }
    for (const bien of plan.biens) {
      expect(bien.ville).toBe('Villefictive')
      expect(bien.code_postal).toBe('00000')
    }
  })

  it('donne à chacun un nom, un téléphone, un courriel et (pour les biens) une adresse uniques', () => {
    const unique = (valeurs: unknown[]) => new Set(valeurs).size === valeurs.length
    expect(unique(plan.contacts.map((contact) => `${contact.prenom} ${contact.nom}`))).toBe(true)
    expect(unique(plan.contacts.map((contact) => contact.telephones?.[0]))).toBe(true)
    expect(unique(plan.contacts.map((contact) => contact.courriels?.[0]))).toBe(true)
    expect(unique(plan.biens.map((bien) => bien.adresse))).toBe(true)
  })

  it('donne toujours le même plan pour un même jour', () => {
    expect(planActiviteSimulee(maintenant)).toEqual(plan)
  })

  it('rattache chaque propriétaire et chaque mandat à un bien du lot', () => {
    for (const { bien, contact } of plan.proprietaires) {
      expect(plan.biens[bien]).toBeDefined()
      expect(plan.contacts[contact]).toBeDefined()
    }
    for (const { bien } of plan.mandats) expect(plan.biens[bien]).toBeDefined()
  })

  it('donne un mandat à chaque projet gagné, au prix du bien, et des baisses de prix', () => {
    const gagnes = plan.projetsVendeurs.filter(({ valeurs }) => valeurs.etat === 'gagne')
    expect(plan.mandats.map(({ bien }) => bien).sort()).toEqual(
      gagnes.map(({ bien }) => bien).sort(),
    )
    for (const { bien, valeurs, baisses } of plan.mandats) {
      const projet = gagnes.find((gagne) => gagne.bien === bien)
      expect(valeurs.type).toBe(projet?.valeurs.mandat_type)
      expect(valeurs.date_signature).toBe(projet?.valeurs.mandat_le)
      expect(valeurs.date_fin !== undefined && valeurs.date_fin !== null).toBe(true)
      // Le mandat part du prix du bien ; chaque avenant le baisse.
      expect(valeurs.prix_vente).toBe(plan.biens[bien]?.prix)
      let precedent = valeurs.prix_vente
      for (const baisse of baisses) {
        expect(baisse.prix < precedent).toBe(true)
        precedent = baisse.prix
      }
    }
    expect(plan.mandats.some(({ baisses }) => baisses.length > 0)).toBe(true)
  })
})

describe('activité simulée : les pipelines', () => {
  it('a des projets vendeurs à chaque étape et dans chaque état', () => {
    const etapes = new Set(plan.projetsVendeurs.map(({ valeurs }) => valeurs.etape))
    expect([...etapes].sort()).toEqual(
      ['decouverte', 'estimation', 'mandat_signe', 'premier_contact', 'suivi'].sort(),
    )
    const etats = new Set(plan.projetsVendeurs.map(({ valeurs }) => valeurs.etat ?? 'actif'))
    expect([...etats].sort()).toEqual(['a_recontacter', 'actif', 'gagne', 'perdu'])
  })

  it('remplit, pour chaque projet vendeur, ce que demande son étape', () => {
    for (const { valeurs } of plan.projetsVendeurs) {
      for (const info of exigencesEtape(valeurs.etape as EtapeVendeur)) {
        if (info === 'source') continue
        const cle = info === 'motif_vente' ? 'motif_vente_choix' : info
        expect(vide(valeurs[cle]), `${valeurs.etape} : ${info}`).toBe(false)
      }
      expect((valeurs.etat ?? 'actif') === 'gagne').toBe(valeurs.etape === 'mandat_signe')
    }
  })

  it('n’a jamais deux projets en cours sur un même bien', () => {
    const enCours = plan.projetsVendeurs
      .filter(({ valeurs }) => ['actif', 'a_recontacter'].includes(valeurs.etat ?? 'actif'))
      .map(({ bien }) => bien)
    expect(new Set(enCours).size).toBe(enCours.length)
  })

  it('remplit, pour chaque projet acquéreur, ce que demande son étape', () => {
    for (const projet of plan.projetsAcquereurs) {
      const etape = (projet.suite === null ? projet.valeurs.etape : 'visites') as EtapeAcquereur
      for (const info of exigencesEtapeAcquereur(etape)) {
        if (info === 'biens_proposes') {
          expect(projet.proposes.length).toBeGreaterThan(0)
          continue
        }
        expect(vide(projet.valeurs[info]), `${etape} : ${info}`).toBe(false)
      }
      expect(projet.co).not.toBe(projet.contact)
    }
    const contacts = plan.projetsAcquereurs.map(({ contact }) => contact)
    expect(new Set(contacts).size).toBe(contacts.length)
  })

  it('consigne une visite pour l’offre acceptée, sur le bien de l’offre', () => {
    const gagne = plan.projetsAcquereurs.filter(({ suite }) => suite?.offre)
    expect(gagne).toHaveLength(1)
    for (const { contact, suite } of gagne) {
      const visites = plan.activites.filter(
        (activite) => activite.projetAcquereur === contact && activite.valeurs.type === 'visite',
      )
      expect(visites.length).toBeGreaterThan(0)
      expect(visites.some((visite) => visite.bien === suite?.offre?.bien)).toBe(true)
    }
  })
})

describe('activité simulée : le journal et les tâches', () => {
  it('ne date aucune activité dans le futur, et respecte les règles du journal', () => {
    expect(plan.activites.length).toBeGreaterThan(150)
    for (const { valeurs } of plan.activites) {
      expect(valeurs.date_activite !== undefined && valeurs.date_activite <= aujourdhui).toBe(true)
      if (valeurs.resultat !== undefined && valeurs.resultat !== null) {
        expect(valeurs.type).toBe('appel')
      }
      if (valeurs.type !== 'visite') expect(valeurs.visite_interet ?? null).toBeNull()
      expect(valeurs.heure).toMatch(/^\d{2}:\d{2}$/)
    }
  })

  it('ne lie une activité ou une tâche qu’à un seul projet', () => {
    for (const ligne of [...plan.activites, ...plan.taches]) {
      expect(ligne.projetVendeur === null || ligne.projetAcquereur === null).toBe(true)
    }
  })

  it('respecte les règles des tâches : clôture, durée, récurrence', () => {
    for (const { valeurs } of plan.taches) {
      const etat = valeurs.etat ?? 'a_faire'
      expect(etat === 'a_faire').toBe(
        valeurs.cloturee_le === undefined || valeurs.cloturee_le === null,
      )
      if (valeurs.duree !== undefined && valeurs.duree !== null) expect(valeurs.heure).toBeTruthy()
      expect(vide(valeurs.recurrence)).toBe(vide(valeurs.recurrence_ancre))
    }
  })

  it('prévoit une journée remplie : du retard, des tâches du jour et un agenda', () => {
    const aFaire = plan.taches.filter(({ valeurs }) => (valeurs.etat ?? 'a_faire') === 'a_faire')
    const enRetard = aFaire.filter(
      ({ contact, valeurs }) => contact !== null && valeurs.echeance < aujourdhui,
    )
    const duJour = aFaire.filter(
      ({ contact, valeurs }) => contact !== null && valeurs.echeance === aujourdhui,
    )
    expect(enRetard).toHaveLength(7)
    expect(duJour).toHaveLength(9)
    expect(duJour.filter(({ valeurs }) => !vide(valeurs.heure))).toHaveLength(4)
  })

  it('laisse six contacts sans prochaine action, et en donne une à tous les autres', () => {
    const avecAction = new Set(
      plan.taches
        .filter(({ valeurs }) => (valeurs.etat ?? 'a_faire') === 'a_faire')
        .map(({ contact }) => contact)
        .filter((contact) => contact !== null),
    )
    expect(NOMBRE_CONTACTS_SIMULES - avecAction.size).toBe(6)
  })
})

describe('activité simulée : enregistrement', () => {
  it('n’est jamais ajoutée au projet réel', async () => {
    const { client, appels } = fauxClient({ data: [], error: null })
    const bilan = await insererDonneesFictives(client, 'reel', [JEU_ACTIVITE_SIMULEE])
    expect(bilan.ok).toBe(false)
    expect(appels).toEqual([])
  })

  it('s’arrête à la première erreur de la base et la rapporte', async () => {
    const { client, appels } = fauxClient({
      data: null,
      error: { code: '42501', message: 'permission denied' },
      status: 403,
    })
    const resultat = await enregistrerActiviteSimulee(client, plan)
    expect(resultat.ok).toBe(false)
    expect(appels.filter((appel) => appel[0] === 'insert')).toHaveLength(1)
  })

  it('envoie les contacts en une seule requête, puis s’arrête s’ils ne sont pas retrouvés', async () => {
    const { client, appels } = fauxClient({ data: [], error: null })
    const resultat = await enregistrerActiviteSimulee(client, plan)
    expect(resultat.ok).toBe(false)
    const envois = appels.filter((appel) => appel[0] === 'insert')
    expect(envois).toHaveLength(1)
    expect(envois[0]?.[1]).toHaveLength(NOMBRE_CONTACTS_SIMULES)
    // Les champs absents d'une ligne prennent leur valeur par défaut, pas « vide ».
    expect(envois[0]?.[2]).toEqual({ defaultToNull: false })
  })
})
