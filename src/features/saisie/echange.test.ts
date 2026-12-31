import { PROPOSITION_VIDE } from '../../lib/propositions'
import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { activiteEssai } from '../activites/activite-essai'
import { AUTOMATISATIONS_PAR_DEFAUT } from '../automatisations/regles'
import { bienEssai } from '../biens/bien-essai'
import { contactEssai } from '../contacts/contact-essai'
import { DELAIS_PAR_DEFAUT } from '../relances/delais'
import { tacheEssai } from '../taches/tache-essai'
import {
  aGarder,
  brouillonAGarder,
  brouillonDepuisGarde,
  brouillonEchange,
  effacerBrouillonsDuContact,
  effacerTousLesBrouillons,
  purgerBrouillons,
  choisirContact,
  cleBrouillonEchange,
  cleLien,
  DELAIS_ECHANGE,
  enregistrerEchange,
  ficheEchange,
  libelleDelaiEchange,
  libelleTexte,
  LIEN_RIEN,
  lienRetenu,
  lireBrouillonGarde,
  messageEchange,
  momentACorriger,
  optionsLien,
  origineProposition,
  preparerEchange,
  prochaineEffective,
  prochaineProposee,
  reactionPossible,
  reactionRetenue,
  recapitulatif,
  resteePrevue,
  resumeEtape1,
  tacheAClore,
  tacheClose,
  tachesDuLien,
  temperatureChangee,
  texteDejaPrevu,
  texteTacheClose,
  TYPES_ECHANGE,
  verifierEtape1,
  type BrouillonEchange,
  type OptionLien,
  mentionRendezVousAVenir,
} from './echange'

const AUJOURDHUI = '2026-11-23'
const MAINTENANT = { date: AUJOURDHUI, heure: '10:15' }
const CONTACT_ID = '00000000-0000-4000-8000-000000000001'
const BIEN_ID = '00000000-0000-4000-8000-0000000000b1'
const PROJET_ID = '00000000-0000-4000-8000-0000000000d1'
const contact = contactEssai({ prenom: 'Camille', nom: 'Fictif', temperature: 'chaud' })
const bien = bienEssai({ id: BIEN_ID, adresse: '12 rue des Essais', code_postal: '', ville: '' })
const RIEN: OptionLien = { cle: LIEN_RIEN, libelle: 'Rien d’autre', bien: null, projet: null }
const PROJET: OptionLien = {
  cle: `projet:vendeur:${PROJET_ID}`,
  libelle: 'Projet de vente · 12 rue des Essais',
  bien,
  projet: { genre: 'vendeur', id: PROJET_ID },
}
const CONTEXTE = { aujourdhui: AUJOURDHUI, delais: DELAIS_PAR_DEFAUT, lien: RIEN }

const depart = (valeurs: Partial<BrouillonEchange> = {}): BrouillonEchange => ({
  ...brouillonEchange(contact, MAINTENANT),
  ...valeurs,
})

const relanceEnRetard = tacheEssai({
  id: 'relance-hier',
  titre: 'Relancer Camille Fictif',
  echeance: '2026-11-21',
  contact_id: CONTACT_ID,
})
const visiteDuJour = tacheEssai({
  id: 'visite',
  titre: 'Visite 3 rue des Essais',
  categorie: 'visite',
  echeance: AUJOURDHUI,
  heure: '09:00:00',
  contact_id: CONTACT_ID,
})
const envoiDuMandat = tacheEssai({
  id: 'mandat',
  titre: 'Envoyer le mandat',
  categorie: 'administratif',
  echeance: '2026-11-20',
  contact_id: CONTACT_ID,
})
const rendezVousLointain = tacheEssai({
  id: 'rdv',
  titre: 'Rendez-vous d’estimation',
  categorie: 'rendez_vous',
  echeance: '2026-12-02',
  contact_id: CONTACT_ID,
})

describe('étape 1 · Qui et quoi', () => {
  it('propose les neuf types de la maquette, dans son ordre', () => {
    expect(TYPES_ECHANGE.map((type) => type.libelle)).toEqual([
      'Appel',
      'Rendez-vous',
      'Visite',
      'Message',
      'Courriel',
      'Estimation',
      'Porte-à-porte',
      'Document envoyé',
      'Note',
    ])
    expect(TYPES_ECHANGE.find((type) => type.libelle === 'Message')?.valeur).toBe('sms')
  })

  it('part d’un appel maintenant, sans texte, la suite proposée', () => {
    const brouillon = depart()
    expect(brouillon).toMatchObject({ type: 'appel', date: AUJOURDHUI, heure: '10:15' })
    expect(brouillon.compteRendu).toBe('')
    expect(brouillon.prochaine.mode).toBe('deja_prevue')
  })

  it('change de personne : la relance gardée et la température repartent de zéro', () => {
    const autre = contactEssai({ id: 'autre', prenom: 'Hugo' })
    const change = choisirContact(
      depart({ relanceGardee: 'x', temperature: 'froid', lien: 'rien' }),
      autre,
    )
    expect(change).toMatchObject({
      contact: autre,
      relanceGardee: null,
      temperature: '',
      lien: null,
    })
    expect(choisirContact(depart(), null, true)).toMatchObject({ contact: null, sansContact: true })
  })

  it('propose les projets en cours, le bien seul et « Rien d’autre »', () => {
    const options = optionsLien({
      projets: [{ lien: { genre: 'vendeur', id: PROJET_ID }, bien, nom: null }],
      biens: [],
    })
    expect(options.map((option) => option.libelle)).toEqual([
      'Projet de vente · 12 rue des Essais',
      'Le bien seul',
      'Rien d’autre',
    ])
    expect(
      optionsLien({
        projets: [{ lien: { genre: 'acquereur', id: 'pa' }, bien: null, nom: 'Camille Fictif' }],
        biens: [],
      })[0]?.libelle,
    ).toBe('Projet d’achat · Camille Fictif')
  })

  it('retient le lien choisi, sinon celui de la fiche, sinon le seul projet, sinon rien', () => {
    const options = optionsLien({
      projets: [{ lien: { genre: 'vendeur', id: PROJET_ID }, bien, nom: null }],
      biens: [],
    })
    expect(lienRetenu(options, null, null).cle).toBe(`projet:vendeur:${PROJET_ID}`)
    expect(lienRetenu(options, LIEN_RIEN, null).cle).toBe(LIEN_RIEN)
    expect(lienRetenu(options, null, cleLien({ bien }))).toMatchObject({ bien, projet: null })
    expect(lienRetenu(options, 'projet:vendeur:disparu', null).cle).toBe(
      `projet:vendeur:${PROJET_ID}`,
    )
    expect(lienRetenu(optionsLien({ projets: [], biens: [] }), null, null).cle).toBe(LIEN_RIEN)
  })

  it('demande avec qui, une date passée et une heure lisible', () => {
    const contexte = { aujourdhui: AUJOURDHUI, sansContactPermis: false }
    expect(verifierEtape1(depart(), contexte)).toEqual({})
    expect(verifierEtape1(depart({ contact: null }), contexte)).toEqual({
      contact: 'Choisissez avec qui.',
    })
    expect(
      verifierEtape1(depart({ contact: null, sansContact: true }), {
        ...contexte,
        sansContactPermis: true,
      }),
    ).toEqual({})
    expect(verifierEtape1(depart({ date: '2026-11-24', heure: '25:00' }), contexte)).toEqual({
      date: 'Un échange a déjà eu lieu : pour une action à venir, créez une tâche.',
      heure: 'Heure illisible. Exemple : 14:30.',
    })
  })

  it('résume l’étape 1 en une ligne', () => {
    expect(resumeEtape1(depart(), PROJET, AUJOURDHUI)).toBe(
      'Appel avec Camille Fictif · projet de vente · 12 rue des Essais · aujourd’hui 10 h 15',
    )
    expect(
      resumeEtape1(depart({ type: 'sms', date: '2026-11-22', duree: '10' }), RIEN, AUJOURDHUI),
    ).toBe('Message avec Camille Fictif · hier 10 h 15 · 10 min')
  })
})

describe('étape 2 · la tâche que l’échange clôt', () => {
  const taches = [envoiDuMandat, relanceEnRetard, visiteDuJour, rendezVousLointain]

  it('un appel clôt la relance en retard, pas l’envoi du mandat', () => {
    expect(tacheAClore(taches, 'appel', AUJOURDHUI)?.id).toBe('relance-hier')
    expect(tacheAClore(taches, 'sms', AUJOURDHUI)?.id).toBe('relance-hier')
  })

  it('une visite clôt la visite du jour ; une note ne clôt rien', () => {
    expect(tacheAClore(taches, 'visite', AUJOURDHUI)?.id).toBe('visite')
    expect(tacheAClore(taches, 'note', AUJOURDHUI)).toBeNull()
    expect(tacheAClore(taches, 'document', AUJOURDHUI)).toBeNull()
  })

  it('ne clôt pas une tâche à venir', () => {
    expect(tacheAClore([rendezVousLointain], 'rendez_vous', AUJOURDHUI)).toBeNull()
  })

  it('ne clôt que les tâches liées au bien ou au projet choisi', () => {
    const duBien = tacheEssai({ id: 'b', contact_id: CONTACT_ID, bien_id: BIEN_ID })
    const duProjet = tacheEssai({ id: 'p', contact_id: CONTACT_ID, projet_vendeur_id: PROJET_ID })
    const liste = [relanceEnRetard, duBien, duProjet]
    expect(tachesDuLien(liste, RIEN)).toHaveLength(3)
    expect(tachesDuLien(liste, PROJET).map((tache) => tache.id)).toEqual(['p'])
    expect(
      tachesDuLien(liste, { cle: `bien:${BIEN_ID}`, libelle: '', bien, projet: null }).map(
        (tache) => tache.id,
      ),
    ).toEqual(['b'])
  })

  it('une tâche cochée est celle qui se clôt ; décocher la case la garde', () => {
    const contexte = { taches, lien: RIEN, aujourdhui: AUJOURDHUI }
    expect(tacheClose(depart(), contexte).close?.id).toBe('relance-hier')
    expect(tacheClose(depart(), { ...contexte, cochee: rendezVousLointain }).close?.id).toBe('rdv')
    expect(tacheClose(depart({ relanceGardee: 'relance-hier' }), contexte)).toEqual({
      candidate: relanceEnRetard,
      close: null,
    })
    expect(tacheClose(depart({ contact: null }), contexte).candidate).toBeNull()
    // Tâches pas encore lues : rien à proposer.
    expect(tacheClose(depart(), { ...contexte, taches: null }).candidate).toBeNull()
  })

  it('écrit la tâche close et ce qui reste prévu en clair', () => {
    expect(texteTacheClose(relanceEnRetard, AUJOURDHUI)).toBe(
      '« Relancer Camille Fictif » (en retard de 2 j)',
    )
    expect(texteTacheClose(visiteDuJour, AUJOURDHUI)).toBe(
      "« Visite 3 rue des Essais » (aujourd'hui)",
    )
    expect(
      texteDejaPrevu({ titre: 'Relancer', echeance: '2026-12-02', serie: true }, AUJOURDHUI),
    ).toBe('« Relancer » (mer. 2 déc., suite de la série)')
  })

  it('demande ce qui s’est dit avec le prénom', () => {
    expect(libelleTexte('appel', contact)).toBe('Qu’avez-vous échangé avec Camille ?')
    expect(libelleTexte('note', contact)).toBe('Votre note sur Camille')
    expect(libelleTexte('visite', contact)).toBe('Note libre (facultatif)')
    expect(libelleTexte('appel', null)).toBe('Qu’avez-vous échangé ?')
  })

  it('met à jour la réaction au bien seulement pour la visite d’un projet d’achat', () => {
    const visiteAchat = tacheEssai({
      categorie: 'visite',
      projet_acquereur_id: 'pa',
      bien_id: BIEN_ID,
    })
    expect(reactionPossible(visiteAchat, 'visite')).toBe(true)
    expect(reactionPossible(visiteAchat, 'appel')).toBe(false)
    expect(reactionPossible(visiteDuJour, 'visite')).toBe(false)
    expect(reactionPossible(null, 'visite')).toBe(false)
    const visite = {
      pointsPositifs: '',
      pointsNegatifs: PROPOSITION_VIDE,
      interet: '' as const,
      suite: 'abandon' as const,
    }
    expect(reactionRetenue({ reactionBien: null, visite })).toBe('refuse')
    expect(reactionRetenue({ reactionBien: 'interesse', visite })).toBe('interesse')
  })
})

describe('étape 3 · Et ensuite', () => {
  it('propose une relance au rythme de la température, ou le lendemain d’une visite', () => {
    expect(prochaineProposee(depart(), AUJOURDHUI, DELAIS_PAR_DEFAUT)).toEqual({
      titre: 'Relancer Camille Fictif',
      echeance: '2026-11-30',
    })
    expect(
      prochaineProposee(depart({ temperature: 'froid' }), AUJOURDHUI, DELAIS_PAR_DEFAUT),
    ).toEqual({ titre: 'Relancer Camille Fictif', echeance: '2027-02-23' })
    expect(prochaineProposee(depart({ type: 'visite' }), AUJOURDHUI, DELAIS_PAR_DEFAUT)).toEqual({
      titre: 'Rappeler Camille Fictif après la visite',
      echeance: '2026-11-24',
    })
    expect(origineProposition(depart(), AUJOURDHUI, DELAIS_PAR_DEFAUT)).toBe(
      'contact chaud, donc dans 1 semaine',
    )
    expect(origineProposition(depart({ type: 'visite' }), AUJOURDHUI, DELAIS_PAR_DEFAUT)).toBe(
      'le lendemain de la visite',
    )
  })

  it('propose les délais de la maquette en pastilles', () => {
    expect(DELAIS_ECHANGE.map(libelleDelaiEchange)).toEqual([
      'Demain',
      '2 jours',
      '1 semaine',
      '2 semaines',
      '1 mois',
      '3 mois',
    ])
  })

  it('dit ce qui reste prévu ensuite', () => {
    expect(
      resteePrevue([relanceEnRetard, rendezVousLointain], relanceEnRetard, AUJOURDHUI),
    ).toEqual({ titre: 'Rendez-vous d’estimation', echeance: '2026-12-02', serie: false })
    expect(resteePrevue([relanceEnRetard], relanceEnRetard, AUJOURDHUI)).toBeNull()
    expect(resteePrevue([rendezVousLointain, relanceEnRetard], null, AUJOURDHUI)?.echeance).toBe(
      '2026-11-21',
    )
  })

  it('« déjà prévu » devient « planifier » quand rien ne reste prévu', () => {
    const prochaine = depart().prochaine
    expect(prochaineEffective(prochaine, null).mode).toBe('planifier')
    expect(
      prochaineEffective(prochaine, { titre: 'X', echeance: '2026-12-02', serie: false }).mode,
    ).toBe('deja_prevue')
    expect(prochaineEffective({ ...prochaine, mode: 'aucune' }, null).mode).toBe('aucune')
  })

  it('ne change la température que si elle diffère de la fiche', () => {
    expect(temperatureChangee(depart())).toBeNull()
    expect(temperatureChangee(depart({ temperature: 'chaud' }))).toBeNull()
    expect(temperatureChangee(depart({ temperature: 'tiede' }))).toBe('tiede')
  })

  it('récapitule ce qui sera enregistré', () => {
    expect(
      recapitulatif(depart({ resultat: 'joint' }), {
        lien: PROJET,
        close: relanceEnRetard,
        suite: null,
        aujourdhui: AUJOURDHUI,
        delais: DELAIS_PAR_DEFAUT,
      }),
    ).toEqual([
      'Appel · Joint · Camille Fictif · projet 12 rue des Essais',
      'Relance « Relancer Camille Fictif » close',
      'Nouvelle relance le lundi 30 novembre',
    ])
    expect(
      recapitulatif(
        depart({
          type: 'note',
          date: '2026-11-20',
          temperature: 'froid',
          prochaine: { mode: 'aucune', titre: null, echeance: null },
        }),
        { lien: RIEN, close: null, suite: null, aujourdhui: AUJOURDHUI, delais: DELAIS_PAR_DEFAUT },
      ),
    ).toEqual([
      'Note · Camille Fictif · le 20 novembre',
      'Aucune prochaine action',
      'Température : froid',
    ])
  })
})

describe('preparerEchange', () => {
  it('sans tâche à clore : l’activité, puis la relance', () => {
    const preparation = preparerEchange(
      depart({ resultat: 'joint', compteRendu: '  Prêt à signer.  ', duree: '10' }),
      { ...CONTEXTE, taches: [], close: null },
    )
    expect(preparation.ok).toBe(true)
    if (!preparation.ok || preparation.envoi.genre !== 'simple') return
    expect(preparation.envoi.activite).toMatchObject({
      type: 'appel',
      resultat: 'joint',
      compte_rendu: 'Prêt à signer.',
      contact_id: CONTACT_ID,
      date_activite: AUJOURDHUI,
      heure: '10:15',
      duree: 10,
    })
    // Contact chaud : relance dans une semaine.
    expect(preparation.envoi.tache).toMatchObject({
      titre: 'Relancer Camille Fictif',
      echeance: '2026-11-30',
      categorie: 'relance',
    })
    expect(preparation.envoi.echeance).toBe('2026-11-30')
    expect(preparation.envoi.temperature).toBeNull()
  })

  it('date l’échange du jour et de l’heure saisis', () => {
    const preparation = preparerEchange(depart({ date: '2026-11-20', heure: '18:40' }), {
      ...CONTEXTE,
      taches: [],
      close: null,
    })
    expect(
      preparation.ok && preparation.envoi.genre === 'simple' && preparation.envoi.activite,
    ).toMatchObject({ date_activite: '2026-11-20', heure: '18:40' })
  })

  it('une action déjà prévue : rien de plus n’est créé par défaut', () => {
    const preparation = preparerEchange(depart({ compteRendu: 'Point rapide.' }), {
      ...CONTEXTE,
      taches: [rendezVousLointain],
      close: null,
    })
    expect(preparation.ok && preparation.envoi.genre === 'simple' && preparation.envoi.tache).toBe(
      null,
    )
  })

  it('une température changée part avec l’échange', () => {
    const preparation = preparerEchange(depart({ temperature: 'tiede' }), {
      ...CONTEXTE,
      taches: [],
      close: null,
    })
    if (!preparation.ok || preparation.envoi.genre !== 'simple') throw new Error('refusé')
    expect(preparation.envoi.temperature).toEqual({ contactId: CONTACT_ID, valeur: 'tiede' })
    // Contact tiède : relance dans un mois.
    expect(preparation.envoi.tache?.echeance).toBe('2026-12-23')
  })

  it('un appel « Pas de réponse » qui clôt la relance : la boucle, rappel dans 2 jours', () => {
    const preparation = preparerEchange(
      depart({
        resultat: 'pas_de_reponse',
        prochaine: { mode: 'planifier', titre: null, echeance: '2026-11-25' },
      }),
      { ...CONTEXTE, taches: [relanceEnRetard], close: relanceEnRetard },
    )
    expect(preparation).toEqual({
      ok: true,
      envoi: {
        genre: 'boucle',
        echeance: '2026-11-25',
        contactId: CONTACT_ID,
        moment: { date: AUJOURDHUI, heure: '10:15', duree: null },
        parametres: {
          p_id: 'relance-hier',
          p_type: 'appel',
          p_resultat: 'pas_de_reponse',
          p_compte_rendu: '',
          p_prochaine_titre: 'Relancer Camille Fictif',
          p_prochaine_categorie: 'relance',
          p_prochaine_echeance: '2026-11-25',
          p_prochaine_motif: '',
          p_prochaine_automatisation: 'relance_suivante',
          p_sans_prochaine_action: false,
        },
      },
    })
  })

  it('la boucle reçoit la température, l’heure et le motif de la suite', () => {
    const preparation = preparerEchange(
      depart({
        temperature: 'tiede',
        heureProchaine: '18:00',
        motif: 'Décision sur le mandat',
      }),
      { ...CONTEXTE, taches: [relanceEnRetard], close: relanceEnRetard },
    )
    if (!preparation.ok || preparation.envoi.genre !== 'boucle') throw new Error('refusé')
    expect(preparation.envoi.parametres).toMatchObject({
      p_temperature: 'tiede',
      p_prochaine_echeance: '2026-12-23',
      p_prochaine_heure: '18:00',
      p_prochaine_motif: 'Décision sur le mandat',
    })
  })

  it('« Ne rien prévoir » confirmé : la fiche est marquée sans prochaine action', () => {
    const preparation = preparerEchange(
      depart({ prochaine: { mode: 'aucune', titre: null, echeance: null } }),
      { ...CONTEXTE, taches: [relanceEnRetard], close: relanceEnRetard },
    )
    if (!preparation.ok || preparation.envoi.genre !== 'boucle') throw new Error('refusé')
    expect(preparation.envoi.parametres.p_sans_prochaine_action).toBe(true)
    expect(preparation.envoi.parametres).not.toHaveProperty('p_prochaine_titre')
  })

  it('une visite d’un projet d’achat : compte rendu, réaction au bien, rappel le lendemain', () => {
    const visiteAchat = { ...visiteDuJour, projet_acquereur_id: 'pa', bien_id: BIEN_ID }
    const preparation = preparerEchange(
      depart({
        type: 'visite',
        visite: {
          pointsPositifs: 'Lumineux',
          pointsNegatifs: { choix: ['bruit', 'travaux'], precision: '' },
          interet: 'fort',
          suite: 'abandon',
        },
      }),
      { ...CONTEXTE, taches: [visiteAchat], close: visiteAchat },
    )
    if (!preparation.ok || preparation.envoi.genre !== 'boucle') throw new Error('refusé')
    expect(preparation.envoi.parametres).toMatchObject({
      p_id: 'visite',
      p_type: 'visite',
      p_prochaine_titre: 'Rappeler Camille Fictif après la visite',
      p_prochaine_echeance: '2026-11-24',
      p_visite_points_positifs: 'Lumineux',
      p_visite_interet: 'fort',
      p_reaction_bien: 'refuse',
      p_raison_refus_choix: ['travaux', 'bruit'],
      p_raison_refus: '',
    })
    expect(preparation.envoi.parametres).not.toHaveProperty('p_resultat')
  })

  it('avec la règle « Visite terminée », ne double pas le rappel qu’elle crée', () => {
    const preparation = preparerEchange(depart({ type: 'visite' }), {
      ...CONTEXTE,
      automatisations: AUTOMATISATIONS_PAR_DEFAUT,
      taches: [visiteDuJour],
      close: visiteDuJour,
    })
    if (!preparation.ok || preparation.envoi.genre !== 'boucle') throw new Error('refusé')
    expect(preparation.envoi.parametres).not.toHaveProperty('p_prochaine_titre')
  })

  it('renvoie à l’étape de l’erreur', () => {
    expect(
      preparerEchange(depart({ date: '2026-12-01' }), { ...CONTEXTE, taches: [], close: null }),
    ).toMatchObject({ ok: false, etape: 1 })
    expect(
      preparerEchange(depart({ type: 'note' }), { ...CONTEXTE, taches: [], close: null }),
    ).toEqual({ ok: false, etape: 2, erreurs: { compteRendu: 'Écrivez ou dictez la note.' } })
    expect(
      preparerEchange(
        depart({ prochaine: { mode: 'planifier', titre: null, echeance: '2026-11-20' } }),
        { ...CONTEXTE, taches: [], close: null },
      ),
    ).toEqual({
      ok: false,
      etape: 3,
      erreurs: { echeance: 'La prochaine action se prévoit à partir d’aujourd’hui.' },
    })
  })

  it('lie l’activité et la relance au projet choisi', () => {
    const preparation = preparerEchange(depart({ compteRendu: 'Point sur le prix.' }), {
      ...CONTEXTE,
      lien: PROJET,
      taches: [],
      close: null,
    })
    if (!preparation.ok || preparation.envoi.genre !== 'simple') throw new Error('refusé')
    expect(preparation.envoi.activite).toMatchObject({
      contact_id: CONTACT_ID,
      bien_id: BIEN_ID,
      projet_vendeur_id: PROJET_ID,
      projet_acquereur_id: null,
    })
    expect(preparation.envoi.tache).toMatchObject({
      contact_id: CONTACT_ID,
      bien_id: BIEN_ID,
      projet_vendeur_id: PROJET_ID,
    })
  })

  it('sans contact sur un bien : une note au journal du bien, rien de prévu ensuite', () => {
    const brouillon = depart({
      contact: null,
      sansContact: true,
      type: 'note',
      compteRendu: 'Toiture refaite.',
    })
    const lienBien = { cle: `bien:${BIEN_ID}`, libelle: 'Le bien seul', bien, projet: null }
    expect(
      preparerEchange(brouillon, { ...CONTEXTE, lien: lienBien, taches: [], close: null }),
    ).toMatchObject({ ok: false, erreurs: { contact: 'Choisissez avec qui.' } })
    const preparation = preparerEchange(brouillon, {
      ...CONTEXTE,
      lien: lienBien,
      taches: [],
      close: null,
      sansContactPermis: true,
    })
    if (!preparation.ok || preparation.envoi.genre !== 'simple') throw new Error('refusé')
    expect(preparation.envoi.activite).toMatchObject({
      type: 'note',
      contact_id: null,
      bien_id: BIEN_ID,
    })
    expect(preparation.envoi.tache).toBeNull()
    expect(messageEchange(null, null, AUJOURDHUI)).toBe('Ajouté au journal.')
  })
})

describe('enregistrerEchange', () => {
  const boucle = {
    genre: 'boucle' as const,
    echeance: null,
    contactId: CONTACT_ID,
    moment: { date: AUJOURDHUI, heure: '10:15', duree: null },
    parametres: { p_id: 'relance-hier', p_type: 'appel', p_sans_prochaine_action: false },
  }

  it('passe par boucler_tache quand une tâche est close, puis relit l’activité créée', async () => {
    const { client, appels } = fauxClient({ data: [], error: null })
    const resultat = await enregistrerEchange(client, boucle, false)
    expect(appels[0]).toEqual(['rpc', 'boucler_tache', boucle.parametres])
    expect(appels.some((appel) => appel[0] === 'from' && appel[1] === 'activites')).toBe(true)
    // L'activité n'a pas été retrouvée : l'échange est noté, l'heure peut être à corriger.
    expect(resultat).toMatchObject({ ok: true })
  })

  it('corrige le moment de l’activité créée par la boucle quand il diffère', () => {
    const creee = activiteEssai({ date_activite: AUJOURDHUI, heure: '10:15:00', duree: null })
    expect(momentACorriger(creee, { date: AUJOURDHUI, heure: '10:15', duree: null })).toBe(false)
    expect(momentACorriger(creee, { date: '2026-11-22', heure: '10:15', duree: null })).toBe(true)
    expect(momentACorriger(creee, { date: AUJOURDHUI, heure: '09:00', duree: null })).toBe(true)
    expect(momentACorriger(creee, { date: AUJOURDHUI, heure: '10:15', duree: 30 })).toBe(true)
  })

  it('dit ce qui a échoué', async () => {
    const { client } = fauxClient('panne')
    const resultat = await enregistrerEchange(client, boucle, false)
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) expect(resultat.message).toMatch(/^L'enregistrement a échoué\./)
  })

  it('après un échec de la tâche, ne réécrit pas l’activité', async () => {
    const preparation = preparerEchange(depart(), { ...CONTEXTE, taches: [], close: null })
    if (!preparation.ok) throw new Error('préparation refusée')
    const { client, appels } = fauxClient({ data: null, error: { message: 'erreur' }, status: 500 })
    const resultat = await enregistrerEchange(client, preparation.envoi, true)
    expect(resultat).toEqual(expect.objectContaining({ ok: false, activiteCreee: true }))
    expect(appels.filter((appel) => appel[0] === 'from').map((appel) => appel[1])).toEqual([
      'taches',
    ])
  })

  it('confirme avec la date de la prochaine action', () => {
    expect(messageEchange(contact, '2026-11-25', AUJOURDHUI)).toBe(
      'Ajouté au journal de Camille Fictif. Prochaine action : mer. 25 nov.',
    )
    expect(messageEchange(contact, null, AUJOURDHUI)).toBe('Ajouté au journal de Camille Fictif.')
  })
})

describe('brouillon gardé sur l’appareil', () => {
  const maintenant = new Date('2026-11-23T10:00:00Z')

  it('ne garde que ce qui a été saisi', () => {
    expect(aGarder(depart())).toBe(false)
    expect(aGarder(depart({ compteRendu: '   ' }))).toBe(false)
    expect(aGarder(depart({ compteRendu: 'A rappelé' }))).toBe(true)
    expect(aGarder(depart({ resultat: 'messagerie' }))).toBe(true)
    expect(
      aGarder(
        depart({
          visite: {
            pointsPositifs: '',
            pointsNegatifs: PROPOSITION_VIDE,
            interet: 'moyen',
            suite: '',
          },
        }),
      ),
    ).toBe(true)
  })

  it('relit ce qu’il a gardé, avec l’étape et le moment de l’échange', () => {
    const brouillon = depart({
      resultat: 'joint',
      compteRendu: 'Veut vendre au printemps',
      date: '2026-11-22',
      duree: '15',
      lien: LIEN_RIEN,
    })
    const garde = brouillonAGarder(brouillon, 2, maintenant)
    expect(garde).toMatchObject({ etape: 2, contactId: CONTACT_ID })
    const relu = lireBrouillonGarde(JSON.stringify(garde), maintenant)
    expect(relu).toEqual(garde)
    if (relu === null) return
    const repris = brouillonDepuisGarde(relu, contact, MAINTENANT)
    expect(repris).toMatchObject({
      contact,
      type: 'appel',
      resultat: 'joint',
      compteRendu: 'Veut vendre au printemps',
      date: '2026-11-22',
      duree: '15',
      lien: LIEN_RIEN,
    })
    expect(repris.prochaine.mode).toBe('deja_prevue')
  })

  it('garde un brouillon par fiche, par tâche, ou un seul hors fiche', () => {
    expect(cleBrouillonEchange(CONTACT_ID)).toBe(`immocrm.echange.${CONTACT_ID}`)
    expect(ficheEchange({ contactId: CONTACT_ID })).toBe(CONTACT_ID)
    expect(ficheEchange({ bienId: BIEN_ID })).toBe(`bien.${BIEN_ID}`)
    expect(ficheEchange({ projetVendeurId: PROJET_ID })).toBe(`vendeur.${PROJET_ID}`)
    expect(ficheEchange({ projetAcquereurId: PROJET_ID })).toBe(`acquereur.${PROJET_ID}`)
  })

  it('reprend à l’étape 2 un brouillon d’avant la fenêtre en trois étapes', () => {
    const relu = lireBrouillonGarde(
      JSON.stringify({ type: 'appel', compteRendu: 'Ancien', le: '2026-11-22T10:00:00Z' }),
      maintenant,
    )
    expect(relu).toMatchObject({ etape: 2, date: '2026-11-22', heure: '', contactId: '' })
  })

  it('écarte un brouillon illisible, vide ou trop vieux', () => {
    expect(lireBrouillonGarde(null, maintenant)).toBeNull()
    expect(lireBrouillonGarde('{pas du json', maintenant)).toBeNull()
    expect(lireBrouillonGarde('"texte"', maintenant)).toBeNull()
    expect(
      lireBrouillonGarde(
        JSON.stringify({ type: 'inconnu', compteRendu: 'x', le: maintenant }),
        maintenant,
      ),
    ).toBeNull()
    expect(
      lireBrouillonGarde(
        JSON.stringify({ type: 'appel', compteRendu: '', le: maintenant }),
        maintenant,
      ),
    ).toBeNull()
    expect(
      lireBrouillonGarde(
        JSON.stringify({ type: 'appel', compteRendu: 'x', le: '2026-11-01T10:00:00Z' }),
        maintenant,
      ),
    ).toBeNull()
  })

  it('remplace une valeur inconnue par une valeur vide', () => {
    const relu = lireBrouillonGarde(
      JSON.stringify({
        etape: 7,
        type: 'visite',
        resultat: 'bizarre',
        compteRendu: 'x',
        date: 'hier',
        heure: '10:30',
        duree: 'longue',
        visite: { interet: 'enorme', suite: 'offre', pointsPositifs: 3 },
        le: '2026-11-22T10:00:00Z',
      }),
      maintenant,
    )
    expect(relu).toEqual({
      etape: 2,
      contactId: '',
      lien: null,
      type: 'visite',
      date: '2026-11-22',
      heure: '10:30',
      duree: '',
      resultat: '',
      compteRendu: 'x',
      visite: { pointsPositifs: '', pointsNegatifs: PROPOSITION_VIDE, interet: '', suite: 'offre' },
      le: '2026-11-22T10:00:00.000Z',
    })
  })
})

describe('points négatifs d’un brouillon gardé', () => {
  const relire = (pointsNegatifs: unknown) =>
    lireBrouillonGarde(
      JSON.stringify({ type: 'visite', visite: { pointsNegatifs }, le: '2026-11-22T10:00:00Z' }),
      new Date('2026-11-23T10:00:00Z'),
    )?.visite.pointsNegatifs

  it('relit un ancien texte sous « Autre », et les choix tels quels', () => {
    expect(relire('Trop sombre')).toEqual({ choix: ['autre'], precision: 'Trop sombre' })
    expect(relire({ choix: ['bruit', 'inconnu'], precision: 'rue' })).toEqual({
      choix: ['bruit'],
      precision: 'rue',
    })
  })
})

describe('rendez-vous noté comme fait avant son heure', () => {
  const maintenant = { date: '2026-12-10', heure: '14:00' }

  it('dit que l’échange est daté de maintenant', () => {
    expect(mentionRendezVousAVenir({ echeance: '2026-12-10', heure: '15:30:00' }, maintenant)).toBe(
      'Ce rendez-vous est prévu aujourd’hui à 15 h 30 : l’échange sera daté de maintenant.',
    )
    expect(mentionRendezVousAVenir({ echeance: '2026-12-10', heure: '09:00:00' }, maintenant)).toBe(
      null,
    )
    expect(mentionRendezVousAVenir({ echeance: '2026-12-12', heure: null }, maintenant)).toBeNull()
  })
})

/** Une mémoire d'appareil inventée, avec ce qu'il faut de `localStorage`. */
function memoireEssai(contenu: Record<string, string>) {
  const cases = new Map(Object.entries(contenu))
  return {
    cles: () => [...cases.keys()].sort(),
    get length() {
      return cases.size
    },
    key: (rang: number) => [...cases.keys()][rang] ?? null,
    getItem: (cle: string) => cases.get(cle) ?? null,
    removeItem: (cle: string) => void cases.delete(cle),
  }
}

describe('brouillons effacés de l’appareil', () => {
  const garde = (contactId: string, le = '2026-11-23T09:00:00Z') =>
    JSON.stringify({ etape: 2, contactId, type: 'appel', compteRendu: 'Texte fictif', le })

  it('à la suppression d’une personne : sa fiche, et tout brouillon qui la désigne', () => {
    const memoire = memoireEssai({
      'immocrm.echange.parti': garde(''),
      'immocrm.echange.tache.t1': garde('parti'),
      'immocrm.echange.bien.b1': garde('parti'),
      'immocrm.echange.libre': garde('reste'),
      'immocrm.echange.reste': garde('reste'),
      'immocrm.autre-chose': 'parti',
    })
    effacerBrouillonsDuContact('parti', memoire)
    expect(memoire.cles()).toEqual([
      'immocrm.autre-chose',
      'immocrm.echange.libre',
      'immocrm.echange.reste',
    ])
  })

  it('à la déconnexion : tous les brouillons, et rien d’autre', () => {
    const memoire = memoireEssai({
      'immocrm.echange.a': garde('a'),
      'immocrm.echange.libre': garde(''),
      'immocrm.apparence': 'sombre',
    })
    effacerTousLesBrouillons(memoire)
    expect(memoire.cles()).toEqual(['immocrm.apparence'])
  })

  it('à l’ouverture : les brouillons périmés ou illisibles', () => {
    const memoire = memoireEssai({
      'immocrm.echange.recent': garde('a'),
      'immocrm.echange.vieux': garde('b', '2026-11-01T09:00:00Z'),
      'immocrm.echange.abime': '{pas du json',
      'immocrm.apparence': 'sombre',
    })
    purgerBrouillons(new Date('2026-11-23T10:00:00Z'), memoire)
    expect(memoire.cles()).toEqual(['immocrm.apparence', 'immocrm.echange.recent'])
  })
})
