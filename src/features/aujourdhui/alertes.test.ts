import { describe, expect, it } from 'vitest'
import { contactEssai } from '../contacts/contact-essai'
import { mandatEssai } from '../mandats/mandat-essai'
import {
  alerteEnRetard,
  alertesMontrees,
  alerteUrgente,
  compterAlertesUrgentes,
  enTeteAlertes,
  exportDansAlertes,
  groupeDe,
  ligneExport,
  niveauAlerte,
  niveauxAlertes,
  hierarchiser,
  lienVersContacts,
  joursAvantEcheance,
  pastilleAlertes,
  phraseMiseEnVenteEnRetard,
  phraseRetractationMandat,
  retourAlerte,
  sansAlertes,
  urgence,
} from './alertes'
import { lotTriInactives, retractationsProches, type Alerte } from './lecture-journee'

const AUJOURDHUI = '2026-12-10'
const SANS_FICHES = { contact: null, bien: null }

function vente(id: string, nature: string, jours: number): Alerte {
  return {
    genre: 'echeance_vente',
    cle: `vente-${id}`,
    echeance: {
      echeanceId: id,
      transactionId: 't',
      nature,
      libelle: nature,
      echeanceLe: AUJOURDHUI,
      jours,
      ...SANS_FICHES,
    },
  }
}

function mandatAEcheance(id: string, jours: number): Alerte {
  return {
    genre: 'mandat_echeance',
    cle: `echeance_premier-${id}`,
    echeance: {
      mandat: mandatEssai({ id }),
      jours,
      palier: 30,
      premier: jours > 15,
      ...SANS_FICHES,
    },
  }
}

function sansNouvelles(id: string, depuis: string): Alerte {
  return {
    genre: 'vendeur_sans_nouvelles',
    cle: `nouvelles-${id}`,
    suivi: { mandatId: id, depuis, derniere: null, ...SANS_FICHES },
  }
}

function checklist(id: string, premiereEcheance: string): Alerte {
  return {
    genre: 'checklist_retard',
    cle: `checklist-${id}`,
    retard: {
      mandatId: id,
      premiereEcheance,
      nombre: 1,
      libelles: ['Photos'],
      ...SANS_FICHES,
    },
  }
}

function retractation(id: string, fin: string): Alerte {
  return {
    genre: 'retractation_mandat',
    cle: `retractation-${id}`,
    retractation: { mandat: mandatEssai({ id }), fin, ...SANS_FICHES },
  }
}

function projet(id: string, calmeDepuis: string): Alerte {
  return {
    genre: 'projet_sans_activite',
    cle: `projet-${id}`,
    projet: {
      genre: 'vendeur',
      projetId: id,
      etape: 'estimation',
      calmeDepuis,
      ...SANS_FICHES,
    },
  }
}

const exportAFaire = (jours: number | null): Alerte => ({
  genre: 'export_a_faire',
  cle: 'export',
  jours,
})

const sansAction = (id: string): Alerte => ({
  genre: 'contact_sans_action',
  cle: `contact-${id}`,
  contact: contactEssai({ id }),
  dernierEchangeLe: null,
})

describe('sauvegarde automatique en retard', () => {
  const alerte: Alerte = { genre: 'sauvegarde_en_retard', cle: 'sauvegarde', jours: 9 }

  it('compte le dépassement depuis le huitième jour et reste un rappel calme', () => {
    expect(joursAvantEcheance(alerte, AUJOURDHUI)).toBe(-1)
    expect(niveauAlerte(alerte, AUJOURDHUI)).toBe('a_surveiller')
  })

  it('rejoint le groupe de la sauvegarde des données', () => {
    expect(groupeDe(alerte)).toBe('export_a_faire')
  })
})

describe('joursAvantEcheance et urgence', () => {
  it('compte les jours avant l’échéance de chaque genre d’alerte', () => {
    expect(joursAvantEcheance(vente('a', 'acte', -2), AUJOURDHUI)).toBe(-2)
    expect(joursAvantEcheance(mandatAEcheance('m', 29), AUJOURDHUI)).toBe(29)
    // 20 jours sans nouvelles : 5 jours au-delà des 15.
    expect(joursAvantEcheance(sansNouvelles('m', '2026-11-20'), AUJOURDHUI)).toBe(-5)
    expect(joursAvantEcheance(checklist('m', '2026-12-07'), AUJOURDHUI)).toBe(-3)
    expect(joursAvantEcheance(retractation('m', '2026-12-14'), AUJOURDHUI)).toBe(4)
    expect(joursAvantEcheance(exportAFaire(null), AUJOURDHUI)).toBe(0)
    expect(joursAvantEcheance(exportAFaire(10), AUJOURDHUI)).toBe(-3)
    expect(joursAvantEcheance(projet('p', '2026-11-20'), AUJOURDHUI)).toBe(-5)
    expect(joursAvantEcheance(sansAction('c'), AUJOURDHUI)).toBeNull()
  })

  it('ajoute une marge à ce qui n’est pas un délai légal ou contractuel', () => {
    // Une condition suspensive à 5 jours presse plus qu'un vendeur sans nouvelles depuis 15 jours.
    expect(urgence(vente('a', 'condition_suspensive', 5), AUJOURDHUI)).toBeLessThan(
      urgence(sansNouvelles('m', '2026-11-25'), AUJOURDHUI),
    )
    // Un contact sans prochaine action passe après tout ce qui a une échéance proche.
    expect(urgence(sansAction('c'), AUJOURDHUI)).toBeGreaterThan(
      urgence(mandatAEcheance('m', 30), AUJOURDHUI),
    )
  })

  it('dit en retard une alerte dont l’échéance est dépassée', () => {
    expect(alerteEnRetard(vente('a', 'acte', -1), AUJOURDHUI)).toBe(true)
    expect(alerteEnRetard(vente('a', 'acte', 0), AUJOURDHUI)).toBe(false)
    expect(alerteEnRetard(sansAction('c'), AUJOURDHUI)).toBe(false)
  })
})

describe('groupeDe', () => {
  it('réunit la rétractation de l’acquéreur et celle du vendeur', () => {
    expect(groupeDe(vente('a', 'retractation', 3))).toBe('retractation')
    expect(groupeDe(retractation('m', '2026-12-14'))).toBe('retractation')
    expect(groupeDe(vente('a', 'obtention_pret', 3))).toBe('echeance_vente')
  })
})

describe('hierarchiser', () => {
  it('met les plus urgentes d’abord, dans les groupes et entre les groupes', () => {
    const groupes = hierarchiser(
      [
        exportAFaire(3),
        sansAction('c1'),
        projet('p1', '2026-11-20'),
        sansNouvelles('m1', '2026-11-25'),
        mandatAEcheance('m2', 28),
        mandatAEcheance('m3', -2),
        vente('v1', 'acte', 6),
        vente('v2', 'condition_suspensive', 2),
        vente('v3', 'retractation', 1),
        checklist('m4', '2026-12-08'),
        retractation('m5', '2026-12-16'),
      ],
      {},
      new Set(),
      AUJOURDHUI,
    )
    expect(groupes.map((groupe) => groupe.cle)).toEqual([
      // Mandat échu depuis 2 jours : -2.
      'mandat_echeance',
      // Rétractation de l'acquéreur demain : 1.
      'retractation',
      // Condition suspensive dans 2 jours : 2.
      'echeance_vente',
      // Mise en vente en retard de 2 jours : -2 + 5.
      'checklist_retard',
      // Projet calme depuis 20 jours : -5 + 10.
      'projet_sans_activite',
      // 15 jours sans nouvelles : 0 + 7 ; export il y a 3 jours : 4 + 7.
      'vendeur_sans_nouvelles',
      'export_a_faire',
      'contact_sans_action',
    ])
    expect(groupes[0]?.alertes.map((alerte) => alerte.cle)).toEqual([
      'echeance_premier-m3',
      'echeance_premier-m2',
    ])
    expect(groupes[1]?.alertes.map((alerte) => alerte.cle)).toEqual(['vente-v3', 'retractation-m5'])
    expect(groupes[2]?.alertes.map((alerte) => alerte.cle)).toEqual(['vente-v2', 'vente-v1'])
    expect(groupes[0]?.enRetard).toBe(1)
    expect(compterAlertesUrgentes(groupes)).toBe(3)
  })

  it('retire les alertes traitées ou reportées, et le groupe vidé', () => {
    const groupes = hierarchiser(
      [vente('v1', 'acte', 1), vente('v2', 'acte', 2), mandatAEcheance('m', 10)],
      { echeance_vente: 2, mandat_echeance: 1 },
      new Set(['vente-v1', 'echeance_premier-m']),
      AUJOURDHUI,
    )
    expect(groupes).toHaveLength(1)
    expect(groupes[0]?.total).toBe(1)
    expect(groupes[0]?.alertes.map((alerte) => alerte.cle)).toEqual(['vente-v2'])
  })

  it('garde le total connu de la base quand toutes les alertes ne sont pas lues', () => {
    const groupes = hierarchiser(
      [sansNouvelles('m', '2026-11-20')],
      {
        vendeur_sans_nouvelles: 14,
      },
      new Set(),
      AUJOURDHUI,
    )
    expect(groupes[0]?.total).toBe(14)
    expect(groupes[0]?.alertes).toHaveLength(1)
  })

  it('montre trois contacts sans prochaine action, dans l’ordre reçu', () => {
    const groupes = hierarchiser(
      ['a', 'b', 'c', 'd', 'e'].map(sansAction),
      { contact_sans_action: 40 },
      new Set(),
      AUJOURDHUI,
    )
    expect(groupes[0]?.alertes.map((alerte) => alerte.cle)).toEqual([
      'contact-a',
      'contact-b',
      'contact-c',
    ])
    expect(groupes[0]?.total).toBe(40)
  })
})

describe('sansAlertes', () => {
  it('retire aussitôt une alerte reportée, avec son total et son retard', () => {
    const groupes = hierarchiser(
      [vente('v1', 'acte', -1), vente('v2', 'acte', 2)],
      {},
      new Set(),
      AUJOURDHUI,
    )
    const apres = sansAlertes(groupes, new Set(['vente-v1']), AUJOURDHUI)
    expect(apres[0]?.total).toBe(1)
    expect(apres[0]?.enRetard).toBe(0)
    expect(sansAlertes(apres, new Set(['vente-v2']), AUJOURDHUI)).toEqual([])
  })
})

describe('alertesMontrees', () => {
  it('montre trois alertes d’emblée, et toutes s’il n’en reste qu’une de plus', () => {
    const groupe = {
      cle: 'echeance_vente' as const,
      titre: '',
      total: 6,
      enRetard: 0,
      alertes: ['1', '2', '3', '4', '5'].map((id) => vente(id, 'acte', 3)),
    }
    expect(alertesMontrees(groupe, false)).toMatchObject({ reste: 2 })
    expect(alertesMontrees(groupe, false).montrees).toHaveLength(3)
    expect(alertesMontrees(groupe, true)).toMatchObject({ reste: 0 })
    expect(alertesMontrees({ ...groupe, alertes: groupe.alertes.slice(0, 4) }, false).reste).toBe(0)
  })
})

describe('retourAlerte', () => {
  it('ne fait jamais revenir une alerte le jour même', () => {
    expect(retourAlerte('traitee', AUJOURDHUI)).toBe('2026-12-11')
    expect(retourAlerte(AUJOURDHUI, AUJOURDHUI)).toBe('2026-12-11')
    expect(retourAlerte('2026-12-14', AUJOURDHUI)).toBe('2026-12-14')
  })
})

describe('phrases', () => {
  it('résume une mise en vente en retard', () => {
    expect(phraseMiseEnVenteEnRetard(['Photos'], '2026-12-09', AUJOURDHUI)).toBe(
      'Photos · en retard d’un jour',
    )
    expect(
      phraseMiseEnVenteEnRetard(
        ['Diagnostics commandés', 'Photos', 'Panneau posé', 'Annonce rédigée'],
        '2026-12-05',
        AUJOURDHUI,
      ),
    ).toBe('Diagnostics commandés, Photos et 2 autres · en retard de 5 jours')
  })

  it('dit jusqu’à quand le vendeur peut se rétracter', () => {
    expect(phraseRetractationMandat(AUJOURDHUI, AUJOURDHUI)).toBe(
      'Rétractation possible jusqu’à ce soir',
    )
    expect(phraseRetractationMandat('2026-12-11', AUJOURDHUI)).toBe(
      'Rétractation possible jusqu’à demain soir',
    )
    expect(phraseRetractationMandat('2026-12-15', AUJOURDHUI)).toBe(
      'Rétractation possible encore 5 jours',
    )
  })
})

describe('retractationsProches', () => {
  it('ne retient que les mandats hors établissement à 7 jours ou moins de la fin du délai', () => {
    const signeLe = (date: string, valeurs = {}) =>
      mandatEssai({
        id: date,
        date_signature: date,
        hors_etablissement: true,
        etat: 'actif',
        ...valeurs,
      })
    // Signé le 30/11 : 14 jours, fin le lundi 14/12.
    const proches = retractationsProches(
      [
        signeLe('2026-11-30'),
        // Signé le 20/11 : fin le 04/12, passée.
        signeLe('2026-11-20'),
        // Signé ce matin : fin dans 14 jours, trop loin.
        signeLe(AUJOURDHUI),
        signeLe('2026-11-29', { demande_expresse: true }),
        signeLe('2026-11-28', { hors_etablissement: false }),
      ],
      AUJOURDHUI,
    )
    expect(proches).toEqual([
      { mandat: expect.objectContaining({ id: '2026-11-30' }), fin: '2026-12-14' },
    ])
  })
})

describe('pastilleAlertes', () => {
  it('compte les alertes en retard, jusqu’à 9+, et mène à l’onglet Alertes', () => {
    expect(pastilleAlertes(0)).toBeNull()
    expect(pastilleAlertes(null)).toBeNull()
    expect(pastilleAlertes(1)).toEqual({
      texte: '1',
      annonce: '1 alerte urgente',
      vers: '/?onglet=alertes',
    })
    expect(pastilleAlertes(12)).toMatchObject({ texte: '9+', annonce: '12 alertes urgentes' })
  })
})

describe('niveaux des alertes (étape G.4)', () => {
  it('rend urgente une alerte dont l’échéance est dépassée, jamais la sauvegarde', () => {
    expect(niveauAlerte(mandatAEcheance('m', -2), AUJOURDHUI)).toBe('urgente')
    expect(niveauAlerte(vente('v', 'acte', 3), AUJOURDHUI)).toBe('a_surveiller')
    expect(niveauAlerte(sansAction('c'), AUJOURDHUI)).toBe('a_surveiller')
    // 20 jours sans export : l'échéance est dépassée, mais la sauvegarde reste calme.
    expect(alerteEnRetard(exportAFaire(20), AUJOURDHUI)).toBe(true)
    expect(alerteUrgente(exportAFaire(20), AUJOURDHUI)).toBe(false)
  })

  it('partage les groupes en urgentes puis à surveiller, au même compte que la pastille', () => {
    const groupes = hierarchiser(
      [
        exportAFaire(20),
        mandatAEcheance('m1', -2),
        mandatAEcheance('m2', 20),
        vente('v1', 'acte', -1),
        sansAction('c1'),
        projet('p1', '2026-11-28'),
      ],
      { contact_sans_action: 4 },
      new Set(),
      AUJOURDHUI,
    )
    const niveaux = niveauxAlertes(groupes, AUJOURDHUI)
    expect(niveaux.urgentes.map((groupe) => groupe.cle)).toEqual([
      'mandat_echeance',
      'echeance_vente',
    ])
    expect(niveaux.urgentes[0]?.alertes.map((alerte) => alerte.cle)).toEqual([
      'echeance_premier-m1',
    ])
    expect(niveaux.aSurveiller.map((groupe) => groupe.cle)).toEqual([
      // 20 jours sans export : la plus pressante de celles à surveiller.
      'export_a_faire',
      'mandat_echeance',
      'projet_sans_activite',
      'contact_sans_action',
    ])
    expect(niveaux.nombreUrgentes).toBe(2)
    // Un mandat, un projet, la sauvegarde et quatre contacts.
    expect(niveaux.nombreASurveiller).toBe(7)
    // La pastille de la navigation et le nombre « urgentes » du bloc sont égaux.
    expect(compterAlertesUrgentes(groupes)).toBe(niveaux.nombreUrgentes)
    expect(pastilleAlertes(compterAlertesUrgentes(groupes))?.texte).toBe('2')
  })

  it('compte à surveiller les alertes non lues d’un groupe', () => {
    const groupes = hierarchiser(
      [mandatAEcheance('m1', -2)],
      { mandat_echeance: 5 },
      new Set(),
      AUJOURDHUI,
    )
    const niveaux = niveauxAlertes(groupes, AUJOURDHUI)
    expect(niveaux.nombreUrgentes).toBe(1)
    expect(niveaux.aSurveiller[0]).toMatchObject({ total: 4, alertes: [], enRetard: 0 })
  })

  it('dit l’en-tête du bloc en deux nombres, sans un nombre à zéro', () => {
    expect(enTeteAlertes({ nombreUrgentes: 2, nombreASurveiller: 7 })).toEqual([
      { texte: '2 urgentes', urgent: true },
      { texte: '7 à surveiller', urgent: false },
    ])
    expect(enTeteAlertes({ nombreUrgentes: 1, nombreASurveiller: 0 })).toEqual([
      { texte: '1 urgente', urgent: true },
    ])
    expect(enTeteAlertes({ nombreUrgentes: 0, nombreASurveiller: 3 })).toEqual([
      { texte: '3 à surveiller', urgent: false },
    ])
  })
})

describe('sauvegarde : alerte et ligne de pied de page (étape G.4)', () => {
  it('ne rappelle l’export qu’après 7 jours', () => {
    expect(exportDansAlertes(0, 30)).toBe(false)
    expect(exportDansAlertes(6, 30)).toBe(false)
    expect(exportDansAlertes(7, 30)).toBe(true)
  })

  it('sans aucun export, attend que la base serve depuis 7 jours', () => {
    expect(exportDansAlertes(null, null)).toBe(false)
    expect(exportDansAlertes(null, 6)).toBe(false)
    expect(exportDansAlertes(null, 7)).toBe(true)
  })

  it('dit la date du dernier export en une ligne calme', () => {
    expect(ligneExport(0)).toBe("Dernier export de vos données : aujourd'hui")
    expect(ligneExport(1)).toBe('Dernier export de vos données : hier')
    expect(ligneExport(3)).toBe('Dernier export de vos données : il y a 3 jours')
    expect(ligneExport(null)).toBe('Aucun export de vos données pour l’instant')
  })
})

describe('tri des fiches inactives (étape 4.6)', () => {
  const aujourdhui = '2026-12-13'

  it('paraît chaque trimestre s’il reste au moins une fiche inactive', () => {
    expect(lotTriInactives(4, null, aujourdhui).alertes).toEqual([
      { genre: 'tri_inactives', cle: 'tri_inactives-jamais', nombre: 4, triLe: null },
    ])
    expect(lotTriInactives(4, '2026-09-13', aujourdhui).total).toBe(1)
    expect(lotTriInactives(4, '2026-10-01', aujourdhui).total).toBe(0)
    expect(lotTriInactives(0, null, aujourdhui).total).toBe(0)
  })

  it('n’est jamais urgente, même en retard', () => {
    const alerte: Alerte = { genre: 'tri_inactives', cle: 'tri', nombre: 2, triLe: '2026-01-01' }
    expect(joursAvantEcheance(alerte, aujourdhui)).toBeLessThan(0)
    expect(niveauAlerte(alerte, aujourdhui)).toBe('a_surveiller')
  })

  it('jamais fait : à faire aujourd’hui', () => {
    const alerte: Alerte = { genre: 'tri_inactives', cle: 'tri', nombre: 2, triLe: null }
    expect(joursAvantEcheance(alerte, aujourdhui)).toBe(0)
  })
})

describe('lien vers les contacts sans prochaine action', () => {
  it('s’accorde avec leur nombre', () => {
    expect(lienVersContacts(1)).toBe('Voir le contact dans Contacts')
    expect(lienVersContacts(12)).toBe('Voir les 12 dans Contacts')
  })
})
