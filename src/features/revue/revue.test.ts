import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { compteursHygiene } from '../tableau-de-bord/hygiene'
import {
  brouillonRevueVide,
  chiffresDeRevue,
  constatDossier,
  enregistrerRevue,
  creneauxParRevue,
  detailConstat,
  dossiersAReprendre,
  groupesRevue,
  libelleAvancementRevue,
  libelleCreneauBloque,
  semaineDuCreneau,
  ETAPES_REVUE,
  libelleEtapeDossier,
  libelleCreneauxRevue,
  lienDossier,
  lireBrouillonRevue,
  lireDossiersRevue,
  lundiDeLaSemaine,
  minutesBloquees,
  nouveauCreneau,
  ordreRevue,
  periodeRevue,
  prochainVendredi,
  semaineSuivante,
  tacheDeCreneau,
  tacheRevue,
  verifierCreneaux,
  type Creneau,
  type DossierRevue,
} from './revue'

// Le samedi 12 décembre 2026 ; la semaine va du lundi 7 au dimanche 13.
const AUJOURDHUI = '2026-12-12'

describe('étapes et semaines', () => {
  it('tient en vingt minutes, en cinq étapes', () => {
    expect(ETAPES_REVUE).toHaveLength(5)
    expect(ETAPES_REVUE.reduce((total, e) => total + e.minutes, 0)).toBe(20)
  })

  it('situe la semaine revue et la suivante', () => {
    expect(lundiDeLaSemaine(AUJOURDHUI)).toBe('2026-12-07')
    expect(lundiDeLaSemaine('2026-12-07')).toBe('2026-12-07')
    expect(lundiDeLaSemaine('2026-12-13')).toBe('2026-12-07')
    expect(semaineSuivante('2026-12-11')).toEqual({ debut: '2026-12-14', fin: '2026-12-20' })
  })

  it('propose le vendredi de la prochaine revue', () => {
    // Revue faite : la suivante, vendredi prochain.
    expect(prochainVendredi('2026-12-11')).toBe('2026-12-18')
    expect(prochainVendredi('2026-12-09')).toBe('2026-12-18')
    // Avant toute revue : ce vendredi s'il n'est pas passé.
    expect(prochainVendredi('2026-12-09', true)).toBe('2026-12-11')
    expect(prochainVendredi('2026-12-11', true)).toBe('2026-12-11')
    expect(prochainVendredi(AUJOURDHUI, true)).toBe('2026-12-18')
  })
})

const dossier = (valeurs: Partial<DossierRevue>): DossierRevue => ({
  genre: 'vendeur',
  id: 'd',
  titre: '80 avenue du Test, Villefictive',
  personne: 'Noa Brouillon',
  contactId: 'c',
  etape: 'decouverte',
  etapeLe: '2026-12-01',
  derniereActivite: '2026-12-10',
  prochaineAction: '2026-12-15',
  ...valeurs,
})

describe('dossiers des pipelines', () => {
  it('relève ce qui demande un geste, du plus grave au plus léger', () => {
    expect(constatDossier(dossier({ prochaineAction: null }), AUJOURDHUI)).toBe('sans_action')
    expect(constatDossier(dossier({ prochaineAction: '2026-12-11' }), AUJOURDHUI)).toBe('en_retard')
    expect(constatDossier(dossier({ derniereActivite: '2026-11-27' }), AUJOURDHUI)).toBe(
      'sans_nouvelles',
    )
    // Sans aucun échange, l'entrée dans l'étape sert de repère.
    expect(
      constatDossier(dossier({ derniereActivite: null, etapeLe: '2026-12-10' }), AUJOURDHUI),
    ).toBe('a_jour')
    expect(constatDossier(dossier({}), AUJOURDHUI)).toBe('a_jour')
  })

  it('met en tête les dossiers à reprendre, puis les plus anciens dans leur étape', () => {
    const dossiers = [
      dossier({ id: 'ok-recent', etapeLe: '2026-12-05' }),
      dossier({ id: 'ok-ancien', etapeLe: '2026-11-20' }),
      dossier({ id: 'retard', prochaineAction: '2026-12-01' }),
      dossier({ id: 'rien', prochaineAction: null }),
      dossier({ id: 'acquereur', genre: 'acquereur', prochaineAction: null }),
    ]
    expect(ordreRevue(dossiers, 'vendeur', AUJOURDHUI).map((d) => d.id)).toEqual([
      'rien',
      'retard',
      'ok-ancien',
      'ok-recent',
    ])
    expect(dossiersAReprendre(dossiers, AUJOURDHUI)).toBe(3)
  })

  it('nomme l’étape et la fiche selon le pipeline', () => {
    expect(libelleEtapeDossier({ genre: 'vendeur', etape: 'decouverte' })).toBe('Découverte')
    expect(libelleEtapeDossier({ genre: 'acquereur', etape: 'visites' })).toBe('Visites')
    expect(libelleEtapeDossier({ genre: 'vente', etape: 'compromis' })).toBe('Compromis')
    expect(lienDossier({ genre: 'vente', id: 'x' })).toBe('/ventes/x')
    expect(lienDossier({ genre: 'acquereur', id: 'y' })).toBe('/projets/acquereurs/y')
  })

  it('écarte les lignes illisibles de la base', () => {
    const base = {
      genre: 'vendeur',
      id: 'a',
      titre: '',
      personne: 'Noa Brouillon',
      contact_id: 'c',
      etape: 'suivi',
      etape_le: '2026-12-01',
      derniere_activite: null,
      prochaine_action: null,
    }
    const lus = lireDossiersRevue([base, { ...base, genre: 'location' }, { ...base, id: null }])
    expect(lus).toHaveLength(1)
    expect(lus[0]?.titre).toBeNull()
  })
})

describe('créneaux de prospection', () => {
  const creneau = (valeurs: Partial<Creneau>): Creneau => ({
    cle: 'a',
    type: 'pige',
    jour: '2026-12-14',
    heure: '09:30',
    duree: 120,
    ...valeurs,
  })

  it('propose un premier créneau le lundi suivant, puis le jour d’après', () => {
    const premier = nouveauCreneau([], AUJOURDHUI, 'a')
    expect(premier).toMatchObject({ jour: '2026-12-14', heure: '09:30', duree: 120, type: 'pige' })
    const second = nouveauCreneau(
      [{ ...premier, type: 'porte_a_porte', heure: '17:00' }],
      AUJOURDHUI,
      'b',
    )
    expect(second).toMatchObject({ jour: '2026-12-15', heure: '17:00', type: 'porte_a_porte' })
    // Après le vendredi, on revient au lundi.
    expect(nouveauCreneau([creneau({ jour: '2026-12-18' })], AUJOURDHUI, 'c').jour).toBe(
      '2026-12-14',
    )
  })

  it('refuse un jour hors de la semaine suivante, une heure illisible, une fin le lendemain', () => {
    expect(verifierCreneaux([creneau({ jour: '2026-12-11' })], AUJOURDHUI)[0]?.message).toMatch(
      /semaine prochaine/,
    )
    expect(verifierCreneaux([creneau({ heure: '9h' })], AUJOURDHUI)[0]?.message).toMatch(/Heure/)
    expect(verifierCreneaux([creneau({ heure: '23:00', duree: 90 })], AUJOURDHUI)).toHaveLength(1)
    expect(verifierCreneaux([creneau({ jour: '2026-12-20' })], AUJOURDHUI)).toEqual([])
  })

  it('signale deux créneaux qui se chevauchent le même jour', () => {
    const erreurs = verifierCreneaux(
      [
        creneau({ cle: 'a', heure: '09:00', duree: 120 }),
        creneau({ cle: 'b', heure: '10:30', duree: 60 }),
        creneau({ cle: 'c', heure: '11:30', duree: 60 }),
        creneau({ cle: 'd', jour: '2026-12-15', heure: '09:00' }),
      ],
      AUJOURDHUI,
    )
    expect(erreurs.map((e) => e.cle)).toEqual(['b'])
  })

  it('en fait des tâches de prospection, avec heure et durée, comme un rendez-vous', () => {
    const tache = tacheDeCreneau(creneau({ type: 'porte_a_porte' }), '2026-12-07')
    expect(tache).toMatchObject({
      titre: 'Prospection : Porte-à-porte',
      categorie: 'prospection',
      echeance: '2026-12-14',
      heure: '09:30',
      duree: 120,
      recurrence: null,
    })
    expect(tache.motif).toContain('07/12/2026')
    expect(minutesBloquees([creneau({}), creneau({ duree: 60 })])).toBe(180)
  })
})

describe('tâche « Revue de la semaine »', () => {
  it('est hebdomadaire, partie du vendredi donné, et marquée pour ouvrir la revue', () => {
    expect(tacheRevue('2026-12-18')).toMatchObject({
      titre: 'Revue de la semaine',
      echeance: '2026-12-18',
      recurrence: 'semaine',
      recurrence_ancre: '2026-12-18',
      recurrence_rang: 0,
      heure: null,
      revue_semaine: true,
    })
  })
})

describe('brouillon de la revue', () => {
  it('reprend la revue de la même semaine, oublie celle d’une autre', () => {
    const brouillon = {
      ...brouillonRevueVide('2026-12-07'),
      etape: 'retards',
      vus: ['a', 'b', 3],
      note: 'Bonne semaine',
      creneaux: [
        { cle: 'x', type: 'pige', jour: '2026-12-14', heure: '09:30', duree: 120 },
        { cle: 'y', type: 'location', jour: '2026-12-14', heure: '09:30', duree: 120 },
      ],
    }
    const memoire = JSON.stringify(brouillon)
    const lu = lireBrouillonRevue(memoire, '2026-12-07')
    expect(lu.etape).toBe('retards')
    expect(lu.vus).toEqual(['a', 'b'])
    expect(lu.note).toBe('Bonne semaine')
    expect(lu.creneaux.map((c) => c.cle)).toEqual(['x'])
    expect(lireBrouillonRevue(memoire, '2026-12-14')).toEqual(brouillonRevueVide('2026-12-14'))
    expect(lireBrouillonRevue('pas du json', '2026-12-07').etape).toBe('chiffres')
  })
})

describe('revues passées', () => {
  it('donne le numéro et la période de la semaine', () => {
    expect(periodeRevue('2026-12-07', AUJOURDHUI)).toEqual({
      titre: 'Semaine 50',
      periode: '7 déc. – 13 déc.',
    })
  })

  it('franchit le changement de mois', () => {
    expect(periodeRevue('2026-11-30', AUJOURDHUI).periode).toBe('30 nov. – 6 déc.')
  })

  it('écrit l’année pour une semaine ancienne', () => {
    const { titre, periode } = periodeRevue('2025-12-01', AUJOURDHUI)
    expect(titre).toBe('Semaine 49')
    expect(periode).toContain('2025')
  })

  it('ne casse pas sur une date illisible', () => {
    expect(periodeRevue('', AUJOURDHUI)).toEqual({ titre: 'Semaine inconnue', periode: '' })
  })

  it('accorde les créneaux bloqués', () => {
    expect(libelleCreneauxRevue(0)).toBe('Aucun créneau de prospection bloqué')
    expect(libelleCreneauxRevue(1)).toBe('1 créneau de prospection bloqué')
    expect(libelleCreneauxRevue(3)).toBe('3 créneaux de prospection bloqués')
  })
})

describe('étape Pipelines, nouvelle interface (étape H.15)', () => {
  const dossiers = [
    dossier({ id: 'a', prochaineAction: null, derniereActivite: '2026-11-20' }),
    dossier({ id: 'b', prochaineAction: '2026-12-15', derniereActivite: '2026-12-10' }),
    dossier({ id: 'c', prochaineAction: '2026-12-01' }),
    dossier({ id: 'd', prochaineAction: '2026-12-17', derniereActivite: '2026-12-11' }),
    dossier({ id: 'e', genre: 'acquereur', prochaineAction: null }),
  ]

  it('range les dossiers d’un pipeline : un geste d’abord, puis à jour, puis déjà revus', () => {
    const groupes = groupesRevue(dossiers, 'vendeur', ['d'], AUJOURDHUI)
    expect(groupes.aGeste.map((d) => d.id)).toEqual(['a', 'c'])
    expect(groupes.aJour.map((d) => d.id)).toEqual(['b'])
    expect(groupes.revus.map((d) => d.id)).toEqual(['d'])
  })

  it('explique chaque constat en quelques mots', () => {
    expect(detailConstat(dossiers[0] as DossierRevue, AUJOURDHUI)).toBe(
      'dernier échange il y a 22 jours',
    )
    expect(detailConstat(dossiers[2] as DossierRevue, AUJOURDHUI)).toBe('prévue le 1 déc.')
    expect(detailConstat(dossiers[1] as DossierRevue, AUJOURDHUI)).toMatch(/^prochaine action /)
  })

  it('dit l’avancement de la revue', () => {
    expect(libelleAvancementRevue(11, 19)).toBe('11 dossiers sur 19 passés en revue')
    expect(libelleAvancementRevue(1, 1)).toBe('1 dossier sur 1 passé en revue')
    expect(libelleAvancementRevue(0, 4)).toBe('0 dossier sur 4 passé en revue')
  })
})

describe('créneaux d’une revue passée (étape H.15, maquette t04)', () => {
  const creneau = { jour: '2026-12-14', heure: '09:00', duree: 60, type: 'pige' as const, cle: 'x' }

  const motif = tacheDeCreneau(creneau, '2026-12-07').motif ?? ''

  it('retrouve la revue dans le motif de la tâche du créneau', () => {
    expect(semaineDuCreneau(motif)).toBe('2026-12-07')
    expect(semaineDuCreneau('Autre motif')).toBeNull()
  })

  it('écrit « Lun. 9 h · Pige 1 h » et range les créneaux par revue', () => {
    const pige = {
      titre: 'Prospection : Pige',
      motif,
      echeance: '2026-12-14',
      heure: '09:00:00',
      duree: 60,
    }
    const appels = {
      titre: 'Prospection : Appels (sphère, anciens clients)',
      motif,
      echeance: '2026-12-17',
      heure: '10:00:00',
      duree: 90,
    }
    expect(libelleCreneauBloque(pige)).toBe('Lun. 9 h · Pige 1 h')
    expect(libelleCreneauBloque(appels)).toBe('Jeu. 10 h · Appels 1 h 30')
    const parRevue = creneauxParRevue([appels, pige, { ...pige, motif: 'Sans revue' }])
    expect(parRevue.get('2026-12-07')).toEqual(['Lun. 9 h · Pige 1 h', 'Jeu. 10 h · Appels 1 h 30'])
    expect(parRevue.size).toBe(1)
  })
})

describe('chiffres figés avec la revue', () => {
  const LUNDI = '2026-12-07'
  const SEMAINE = {
    semaine: LUNDI,
    appels: 12,
    portes: 30,
    contacts: 4,
    estimations: 1,
    temps: { prospection: 60, rendezVous: 0, visites: 0, suivi: 0, administratif: 0 },
    sansDuree: 2,
  }
  const OBJECTIFS = { appels: 40, portes: null, contacts: 10, estimations: 1 }
  const HYGIENE = compteursHygiene({ sansAction: 3, enRetard: 2, vendeurs: 1 })
  const FIGES = {
    effort: { appels: 12, portes: 30, contacts: 4, estimations: 1 },
    objectifs: OBJECTIFS,
    hygiene: { sans_action: 3, en_retard: 2, vendeurs: 1 },
  }

  it('reprend l’effort, les objectifs et l’hygiène affichés', () => {
    expect(chiffresDeRevue(LUNDI, SEMAINE, OBJECTIFS, HYGIENE)).toEqual(FIGES)
  })

  it('ne fige rien si une partie manque ou date d’une autre semaine', () => {
    expect(chiffresDeRevue(LUNDI, null, OBJECTIFS, HYGIENE)).toBeNull()
    expect(chiffresDeRevue(LUNDI, SEMAINE, null, HYGIENE)).toBeNull()
    expect(chiffresDeRevue(LUNDI, SEMAINE, OBJECTIFS, null)).toBeNull()
    expect(chiffresDeRevue('2026-12-14', SEMAINE, OBJECTIFS, HYGIENE)).toBeNull()
    const illisible = compteursHygiene({ sansAction: 3, enRetard: null, vendeurs: 1 })
    expect(chiffresDeRevue(LUNDI, SEMAINE, OBJECTIFS, illisible)).toBeNull()
  })

  it('enregistre les chiffres avec la revue ; sans eux, ceux déjà figés ne sont pas touchés', async () => {
    const valeurs = { semaine: LUNDI, note: ' Bien ', plan: '', creneaux: 2 }
    const envoye = async (chiffres: typeof FIGES | null) => {
      const { client, appels } = fauxClient({ data: { id: 'r' }, error: null })
      await enregistrerRevue(client, { ...valeurs, chiffres })
      return appels.find(([nom]) => nom === 'upsert')?.[1]
    }
    expect(await envoye(FIGES)).toMatchObject({ semaine: LUNDI, note: 'Bien', chiffres: FIGES })
    expect(await envoye(null)).not.toHaveProperty('chiffres')
  })
})
