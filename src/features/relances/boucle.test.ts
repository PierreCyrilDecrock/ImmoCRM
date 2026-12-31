import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { contactEssai } from '../contacts/contact-essai'
import { tacheEssai } from '../taches/tache-essai'
import { AUTOMATISATIONS_PAR_DEFAUT } from '../automatisations/regles'
import {
  bouclerTache,
  brouillonBoucle,
  plusProcheSuite,
  preparerBoucle,
  regleDeLaRelance,
  suiteAutomatique,
  reactionBienRetenue,
  RESULTATS_RELANCE,
  suitePrevue,
  titreRelance,
  typeActiviteDeTache,
  type BrouillonBoucle,
} from './boucle'
import { DELAIS_PAR_DEFAUT } from './delais'

const aujourdhui = '2026-11-17'
const contact = contactEssai({ id: 'c1', temperature: 'tiede' })
const tache = tacheEssai({ id: 't1', contact_id: 'c1', categorie: 'relance' })

describe('typeActiviteDeTache', () => {
  it('fait d’une relance un appel, et garde le type des rendez-vous et visites', () => {
    expect(typeActiviteDeTache('relance')).toBe('appel')
    expect(typeActiviteDeTache('rendez_vous')).toBe('rendez_vous')
    expect(typeActiviteDeTache('visite')).toBe('visite')
    expect(typeActiviteDeTache('estimation')).toBe('estimation')
    expect(typeActiviteDeTache('administratif')).toBe('autre')
    expect(typeActiviteDeTache('inconnue')).toBe('autre')
  })
})

describe('RESULTATS_RELANCE', () => {
  it('propose joint, messagerie et pas de réponse', () => {
    expect(RESULTATS_RELANCE.map((option) => option.valeur)).toEqual([
      'joint',
      'messagerie',
      'pas_de_reponse',
    ])
  })
})

describe('titreRelance', () => {
  it('nomme le contact à relancer', () => {
    expect(titreRelance(contact)).toBe('Relancer Camille Fictif')
  })
})

describe('suitePrevue', () => {
  it('ne trouve rien pour une tâche unique, sans autre tâche', () => {
    expect(suitePrevue(tache, [tache], aujourdhui)).toBeNull()
  })

  it('retient la plus proche des autres tâches à faire du contact', () => {
    const autres = [
      tache,
      tacheEssai({ id: 't2', titre: 'Visite', echeance: '2026-12-01' }),
      tacheEssai({ id: 't3', titre: 'Estimation', echeance: '2026-11-20' }),
      tacheEssai({ id: 't4', titre: 'Close', echeance: '2026-11-18', etat: 'faite' }),
    ]
    expect(suitePrevue(tache, autres, aujourdhui)).toEqual({
      titre: 'Estimation',
      echeance: '2026-11-20',
      serie: false,
    })
  })

  it('compte l’occurrence suivante d’une tâche récurrente', () => {
    const recurrente = tacheEssai({
      id: 't1',
      recurrence: 'mois',
      recurrence_ancre: '2026-11-17',
      recurrence_rang: 0,
    })
    expect(suitePrevue(recurrente, [], aujourdhui)).toEqual({
      titre: recurrente.titre,
      echeance: '2026-12-17',
      serie: true,
    })
  })
})

describe('brouillonBoucle', () => {
  it('propose une relance à un mois pour un contact tiède', () => {
    const brouillon = brouillonBoucle(tache, contact, {
      aujourdhui,
      delais: DELAIS_PAR_DEFAUT,
      suite: null,
    })
    expect(brouillon).toMatchObject({
      type: 'appel',
      resultat: '',
      mode: 'planifier',
      temperature: 'tiede',
      titre: 'Relancer Camille Fictif',
      categorie: 'relance',
      echeance: '2026-12-17',
    })
  })

  it('suit la température : une semaine pour un contact chaud', () => {
    const brouillon = brouillonBoucle(tache, contactEssai({ temperature: 'chaud' }), {
      aujourdhui,
      delais: DELAIS_PAR_DEFAUT,
      suite: null,
    })
    expect(brouillon.echeance).toBe('2026-11-24')
  })

  it('applique le délai d’un contact tiède quand la température est inconnue', () => {
    const brouillon = brouillonBoucle(tache, contactEssai({ temperature: null }), {
      aujourdhui,
      delais: DELAIS_PAR_DEFAUT,
      suite: null,
    })
    expect(brouillon.temperature).toBe('')
    expect(brouillon.echeance).toBe('2026-12-17')
  })

  it('ne propose rien de plus si une autre action reste prévue', () => {
    const brouillon = brouillonBoucle(tache, contact, {
      aujourdhui,
      delais: DELAIS_PAR_DEFAUT,
      suite: { titre: 'Visite', echeance: '2026-11-20', serie: false },
    })
    expect(brouillon.mode).toBe('deja_prevue')
  })
})

describe('preparerBoucle', () => {
  const depart = (valeurs: Partial<BrouillonBoucle> = {}): BrouillonBoucle => ({
    ...brouillonBoucle(tache, contact, { aujourdhui, delais: DELAIS_PAR_DEFAUT, suite: null }),
    ...valeurs,
  })
  const contexte = { tache, contact, aujourdhui, suite: null }

  it('prépare la tâche faite, l’activité et la prochaine relance', () => {
    const preparation = preparerBoucle(
      depart({ resultat: 'joint', compteRendu: '  Rappeler après les fêtes. ' }),
      contexte,
    )
    expect(preparation).toEqual({
      ok: true,
      parametres: {
        p_id: 't1',
        p_type: 'appel',
        p_resultat: 'joint',
        p_compte_rendu: 'Rappeler après les fêtes.',
        p_prochaine_titre: 'Relancer Camille Fictif',
        p_prochaine_categorie: 'relance',
        p_prochaine_echeance: '2026-12-17',
        p_prochaine_motif: '',
        p_prochaine_automatisation: 'relance_suivante',
        p_sans_prochaine_action: false,
      },
    })
  })

  it('envoie l’heure, et la température si elle a changé', () => {
    const preparation = preparerBoucle(
      depart({ temperature: 'chaud', echeance: '2026-11-24', heure: '10:30' }),
      contexte,
    )
    expect(preparation.ok && preparation.parametres).toMatchObject({
      p_prochaine_echeance: '2026-11-24',
      p_prochaine_heure: '10:30',
      p_temperature: 'chaud',
    })
  })

  it('n’envoie pas la température inchangée', () => {
    const preparation = preparerBoucle(depart(), contexte)
    expect(preparation.ok && 'p_temperature' in preparation.parametres).toBe(false)
  })

  it('ne garde le résultat que pour un appel', () => {
    const preparation = preparerBoucle(depart({ type: 'visite', resultat: 'joint' }), contexte)
    expect(preparation.ok && 'p_resultat' in preparation.parametres).toBe(false)
  })

  it('demande un titre et une date à partir d’aujourd’hui', () => {
    expect(preparerBoucle(depart({ titre: ' ', echeance: '2026-11-16' }), contexte)).toEqual({
      ok: false,
      erreurs: {
        titre: 'Indiquez la prochaine action.',
        echeance: 'La prochaine action se prévoit à partir d’aujourd’hui.',
      },
    })
    expect(preparerBoucle(depart({ echeance: '' }), contexte).ok).toBe(false)
    expect(preparerBoucle(depart({ heure: '25:00' }), contexte).ok).toBe(false)
    expect(preparerBoucle(depart({ echeance: aujourdhui }), contexte).ok).toBe(true)
  })

  it('enregistre le refus confirmé, sans prochaine action', () => {
    const preparation = preparerBoucle(depart({ mode: 'aucune', titre: '' }), contexte)
    expect(preparation).toEqual({
      ok: true,
      parametres: {
        p_id: 't1',
        p_type: 'appel',
        p_compte_rendu: '',
        p_sans_prochaine_action: true,
      },
    })
  })

  it('refuse « rien de plus » quand rien d’autre n’est prévu', () => {
    const preparation = preparerBoucle(depart({ mode: 'deja_prevue' }), contexte)
    expect(preparation.ok).toBe(false)
  })

  it('accepte « rien de plus » quand une autre action reste prévue', () => {
    const preparation = preparerBoucle(depart({ mode: 'deja_prevue' }), {
      ...contexte,
      suite: { titre: 'Visite', echeance: '2026-11-20', serie: false },
    })
    expect(preparation.ok && preparation.parametres.p_sans_prochaine_action).toBe(false)
    expect(preparation.ok && 'p_prochaine_titre' in preparation.parametres).toBe(false)
  })

  it('passe l’occurrence suivante d’une tâche récurrente', () => {
    const recurrente = tacheEssai({
      id: 't1',
      contact_id: 'c1',
      recurrence: 'semaine',
      recurrence_ancre: '2026-11-17',
      recurrence_rang: 0,
    })
    const preparation = preparerBoucle(depart({ mode: 'deja_prevue' }), {
      ...contexte,
      tache: recurrente,
      suite: { titre: recurrente.titre, echeance: '2026-11-24', serie: true },
    })
    expect(preparation.ok && preparation.parametres).toMatchObject({
      p_suivante_echeance: '2026-11-24',
      p_suivante_rang: 1,
    })
  })

  it('limite la longueur du compte rendu', () => {
    const preparation = preparerBoucle(depart({ compteRendu: 'a'.repeat(5001) }), contexte)
    expect(preparation.ok).toBe(false)
  })
})

describe('bouclerTache', () => {
  it('appelle la fonction de la base et renvoie les tâches créées', async () => {
    const creee = tacheEssai({ id: 't9', echeance: '2026-12-17' })
    const { client, appels } = fauxClient({ data: [creee], error: null })
    const resultat = await bouclerTache(client, { p_id: 't1', p_type: 'appel' })
    expect(resultat).toEqual({ ok: true, donnees: [creee] })
    expect(appels).toContainEqual(['rpc', 'boucler_tache', { p_id: 't1', p_type: 'appel' }])
  })

  it('explique un refus de la base', async () => {
    const { client } = fauxClient({ data: null, error: { code: '22023', message: 'déjà close' } })
    const resultat = await bouclerTache(client, { p_id: 't1', p_type: 'appel' })
    expect(resultat.ok === false && resultat.erreur.message).toMatch(/déjà été close/)
  })
})

describe('boucle d’une visite', () => {
  const visite = tacheEssai({
    id: 't2',
    contact_id: 'c1',
    categorie: 'visite',
    heure: '14:00:00',
    projet_acquereur_id: 'a1',
  })
  const depart = brouillonBoucle(visite, contact, {
    aujourdhui,
    delais: DELAIS_PAR_DEFAUT,
    suite: null,
  })

  it('propose de rappeler l’acquéreur le lendemain, quelle que soit sa température', () => {
    expect(depart).toMatchObject({
      type: 'visite',
      titre: 'Rappeler Camille Fictif après la visite',
      echeance: '2026-11-18',
    })
  })

  it('envoie le compte rendu structuré de la visite', () => {
    const preparation = preparerBoucle(
      {
        ...depart,
        compteRendu: 'Visite avec ses parents.',
        visite: {
          pointsPositifs: ' Lumineux ',
          pointsNegatifs: { choix: ['travaux'], precision: 'Cuisine' },
          interet: 'fort',
          suite: 'contre_visite',
        },
      },
      { tache: visite, contact, aujourdhui, suite: null },
    )
    expect(preparation.ok && preparation.parametres).toMatchObject({
      p_type: 'visite',
      p_compte_rendu: 'Visite avec ses parents.',
      p_visite_points_positifs: 'Lumineux',
      p_visite_points_negatifs_choix: ['travaux'],
      p_visite_points_negatifs: 'Cuisine',
      p_visite_interet: 'fort',
      p_visite_suite: 'contre_visite',
      p_prochaine_echeance: '2026-11-18',
    })
  })

  it('n’envoie rien de la visite si ce qui a été fait est un autre type', () => {
    const preparation = preparerBoucle(
      { ...depart, type: 'appel', visite: { ...depart.visite, interet: 'fort' } },
      { tache: visite, contact, aujourdhui, suite: null },
    )
    expect(preparation.ok && 'p_visite_interet' in preparation.parametres).toBe(false)
  })
})

describe('réaction au bien après une visite', () => {
  const visite = tacheEssai({
    id: 't3',
    contact_id: 'c1',
    bien_id: 'b1',
    categorie: 'visite',
    heure: '14:00:00',
    projet_acquereur_id: 'a1',
  })
  const depart = brouillonBoucle(visite, contact, {
    aujourdhui,
    delais: DELAIS_PAR_DEFAUT,
    suite: null,
  })
  const preparer = (valeurs: Partial<BrouillonBoucle>) =>
    preparerBoucle({ ...depart, ...valeurs }, { tache: visite, contact, aujourdhui, suite: null })

  it('suit le compte rendu : une contre-visite rend le bien « intéressé »', () => {
    const preparation = preparer({ visite: { ...depart.visite, suite: 'contre_visite' } })
    expect(preparation.ok && preparation.parametres).toMatchObject({ p_reaction_bien: 'interesse' })
    expect(preparation.ok && 'p_raison_refus' in preparation.parametres).toBe(false)
  })

  it('refuse le bien avec les points négatifs pour raison', () => {
    const preparation = preparer({
      visite: {
        ...depart.visite,
        suite: 'abandon',
        pointsNegatifs: { choix: ['travaux', 'bruit'], precision: 'Toiture' },
      },
    })
    expect(preparation.ok && preparation.parametres).toMatchObject({
      p_reaction_bien: 'refuse',
      p_raison_refus_choix: ['travaux', 'bruit'],
      p_raison_refus: 'Toiture',
    })
  })

  it('garde la raison corrigée à la main, sans toucher aux points négatifs', () => {
    const preparation = preparer({
      visite: {
        ...depart.visite,
        suite: 'abandon',
        pointsNegatifs: { choix: ['bruit'], precision: '' },
      },
      raisonRefus: { choix: ['prix_trop_eleve'], precision: '' },
    })
    expect(preparation.ok && preparation.parametres).toMatchObject({
      p_visite_points_negatifs_choix: ['bruit'],
      p_raison_refus_choix: ['prix_trop_eleve'],
    })
  })

  it('n’envoie rien quand la réaction reste inchangée', () => {
    const autres = preparer({
      visite: { ...depart.visite, suite: 'autres_biens', interet: 'fort' },
    })
    expect(autres.ok && 'p_reaction_bien' in autres.parametres).toBe(false)
    const forcee = preparer({
      visite: { ...depart.visite, suite: 'offre' },
      reactionBien: 'inchangee',
    })
    expect(forcee.ok && 'p_reaction_bien' in forcee.parametres).toBe(false)
  })

  it('garde le choix fait à la main', () => {
    const preparation = preparer({
      visite: { ...depart.visite, suite: 'abandon' },
      reactionBien: 'a_visiter',
    })
    expect(reactionBienRetenue({ ...depart, reactionBien: 'a_visiter' })).toBe('a_visiter')
    expect(preparation.ok && preparation.parametres).toMatchObject({ p_reaction_bien: 'a_visiter' })
  })

  it('ne touche à aucune sélection hors d’un projet d’achat', () => {
    const sansProjet = tacheEssai({
      id: 't4',
      contact_id: 'c1',
      bien_id: 'b1',
      categorie: 'visite',
    })
    const preparation = preparerBoucle(
      { ...depart, visite: { ...depart.visite, suite: 'offre' } },
      { tache: sansProjet, contact, aujourdhui, suite: null },
    )
    expect(preparation.ok && 'p_reaction_bien' in preparation.parametres).toBe(false)
  })
})

describe('automatisations dans la boucle', () => {
  const regles = AUTOMATISATIONS_PAR_DEFAUT
  const sans = (id: keyof typeof regles) => ({ ...regles, [id]: { ...regles[id], active: false } })

  it('annonce le rappel de l’acquéreur créé automatiquement après une visite', () => {
    const visite = tacheEssai({ id: 'v1', contact_id: 'c1', categorie: 'visite', bien_id: 'b1' })
    expect(suiteAutomatique(visite, regles, aujourdhui)).toEqual({
      titre: 'Rappeler l’acquéreur après la visite',
      echeance: '2026-11-18',
      serie: false,
      regle: 'Visite terminée',
    })
    expect(suiteAutomatique(visite, sans('visite_terminee'), aujourdhui)).toBeNull()
  })

  it('annonce l’avis de valeur après une estimation', () => {
    const estimation = tacheEssai({ contact_id: 'c1', categorie: 'estimation' })
    expect(suiteAutomatique(estimation, regles, aujourdhui)).toMatchObject({
      titre: 'Envoyer l’avis de valeur',
      echeance: '2026-11-19',
      regle: 'Estimation réalisée',
    })
  })

  it('n’annonce rien pour une simple relance', () => {
    expect(suiteAutomatique(tache, regles, aujourdhui)).toBeNull()
  })

  it('retient la suite la plus proche', () => {
    const tot = { titre: 'A', echeance: '2026-11-18', serie: false }
    const tard = { titre: 'B', echeance: '2026-11-30', serie: false }
    expect(plusProcheSuite(tard, tot)).toBe(tot)
    expect(plusProcheSuite(null, tard)).toBe(tard)
    expect(plusProcheSuite(tot, null)).toBe(tot)
  })

  it('ne propose pas de date quand la règle « Relance suivante » est désactivée', () => {
    const brouillon = brouillonBoucle(tache, contact, {
      aujourdhui,
      delais: DELAIS_PAR_DEFAUT,
      suite: null,
      relanceProposee: false,
    })
    expect(brouillon.echeance).toBe('')
  })

  it('mentionne la règle sur la relance proposée et gardée, pas sur une action réécrite', () => {
    const brouillon = brouillonBoucle(tache, contact, {
      aujourdhui,
      delais: DELAIS_PAR_DEFAUT,
      suite: null,
    })
    expect(regleDeLaRelance(brouillon, { contact })).toBe('relance_suivante')
    expect(regleDeLaRelance({ ...brouillon, titre: 'Envoyer le dossier' }, { contact })).toBeNull()
    expect(regleDeLaRelance(brouillon, { contact, relanceProposee: false })).toBeNull()
    expect(regleDeLaRelance({ ...brouillon, mode: 'aucune' }, { contact })).toBeNull()
  })
})
