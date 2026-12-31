import { describe, expect, it } from 'vitest'
import {
  changementsEtat,
  dureesEtapes,
  passagesEtape,
  sejoursEtapes,
  type LigneProjet,
  type ProjetSuivi,
} from './passages'

/** Une ligne d'étape ; `de` vide : la valeur de départ, notée à la création. */
function etape(jour: string, heure: string, de: string | null, vers: string): LigneProjet {
  return {
    champ: 'etape',
    ancienne: de,
    nouvelle: vers,
    jour,
    change_le: `${jour}T${heure}:00+00:00`,
  }
}

type Sortie = { etat: string; motif_perte?: string; etape?: string; recontacter_le?: string }

function sortie(jour: string, heure: string, de: Sortie | null, vers: Sortie): LigneProjet {
  return {
    champ: 'sortie',
    ancienne: de,
    nouvelle: vers,
    jour,
    change_le: `${jour}T${heure}:00+00:00`,
  }
}

function projet(valeurs: Partial<ProjetSuivi> = {}): ProjetSuivi {
  return { etape: 'suivi', etape_le: '2027-01-20', etat: 'actif', ...valeurs }
}

const CREATION = [
  etape('2027-01-01', '09:00', null, 'decouverte'),
  sortie('2027-01-01', '09:00', null, { etat: 'actif', etape: 'decouverte' }),
]

describe('passagesEtape', () => {
  it('donne deux passages datés de Découverte à Estimation puis Suivi', () => {
    const lignes = [
      ...CREATION,
      etape('2027-01-10', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-20', '10:00', 'estimation', 'suivi'),
    ]
    expect(passagesEtape(lignes).map(({ de, vers, jour }) => [de, vers, jour])).toEqual([
      ['decouverte', 'estimation', '2027-01-10'],
      ['estimation', 'suivi', '2027-01-20'],
    ])
  })

  it('garde deux passages faits le même jour', () => {
    const lignes = [
      etape('2027-01-10', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-10', '11:00', 'estimation', 'suivi'),
    ]
    expect(passagesEtape(lignes)).toHaveLength(2)
  })

  it('remet les lignes dans l’ordre, au millionième de seconde', () => {
    const lignes = [
      {
        ...etape('2027-01-10', '10:00', 'estimation', 'suivi'),
        change_le: '2027-01-10T10:00:00.12+00:00',
      },
      {
        ...etape('2027-01-10', '10:00', 'decouverte', 'estimation'),
        change_le: '2027-01-10T10:00:00.119999+00:00',
      },
    ]
    expect(passagesEtape(lignes).map((passage) => passage.vers)).toEqual(['estimation', 'suivi'])
  })

  it('ignore un aller-retour du même jour', () => {
    const lignes = [
      etape('2027-01-10', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-10', '10:05', 'estimation', 'decouverte'),
    ]
    expect(passagesEtape(lignes)).toEqual([])
  })

  it('ignore le détour du même jour, pas le passage qui le précède', () => {
    const lignes = [
      etape('2027-01-10', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-10', '11:00', 'estimation', 'suivi'),
      etape('2027-01-10', '11:05', 'suivi', 'estimation'),
    ]
    expect(passagesEtape(lignes).map((passage) => passage.vers)).toEqual(['estimation'])
  })

  it('garde un retour en arrière fait un autre jour', () => {
    const lignes = [
      etape('2027-01-10', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-11', '10:00', 'estimation', 'decouverte'),
    ]
    expect(passagesEtape(lignes)).toHaveLength(2)
  })
})

describe('changementsEtat', () => {
  const perte = { etat: 'perdu', motif_perte: 'abandon', etape: 'suivi' }
  const actif = { etat: 'actif', etape: 'suivi' }

  it('garde la perte, son motif, l’étape atteinte et la reprise', () => {
    const lignes = [
      ...CREATION,
      sortie('2027-02-01', '10:00', actif, perte),
      sortie('2027-03-01', '10:00', perte, actif),
    ]
    expect(
      changementsEtat(lignes).map(({ de, vers, motif, etape, jour }) => [
        de,
        vers,
        motif,
        etape,
        jour,
      ]),
    ).toEqual([
      ['actif', 'perdu', 'abandon', 'suivi', '2027-02-01'],
      ['perdu', 'actif', null, 'suivi', '2027-03-01'],
    ])
  })

  it('ignore une date de rappel ou un motif corrigé', () => {
    const lignes = [
      sortie(
        '2027-02-02',
        '10:00',
        { etat: 'a_recontacter', recontacter_le: '2027-05-01' },
        { etat: 'a_recontacter', recontacter_le: '2027-06-01' },
      ),
    ]
    expect(changementsEtat(lignes)).toEqual([])
  })

  it('ignore une perte annulée le jour même', () => {
    const lignes = [
      sortie('2027-02-01', '10:00', actif, perte),
      sortie('2027-02-01', '10:01', perte, actif),
    ]
    expect(changementsEtat(lignes)).toEqual([])
  })
})

describe('sejoursEtapes', () => {
  it('mesure chaque étape et laisse la dernière en cours', () => {
    const lignes = [
      ...CREATION,
      etape('2027-01-10', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-20', '10:00', 'estimation', 'suivi'),
    ]
    expect(sejoursEtapes(lignes, projet(), '2027-01-25')).toEqual({
      complet: true,
      sejours: [
        { etape: 'decouverte', debut: '2027-01-01', fin: '2027-01-10', jours: 9, issue: 'passage' },
        {
          etape: 'estimation',
          debut: '2027-01-10',
          fin: '2027-01-20',
          jours: 10,
          issue: 'passage',
        },
        { etape: 'suivi', debut: '2027-01-20', fin: null, jours: 5, issue: 'en_cours' },
      ],
    })
  })

  it('compte un jour d’écart au changement d’heure', () => {
    const lignes = [
      etape('2027-03-27', '10:00', null, 'decouverte'),
      etape('2027-03-29', '10:00', 'decouverte', 'suivi'),
    ]
    expect(sejoursEtapes(lignes, projet(), '2027-03-29').sejours[0]?.jours).toBe(2)
  })

  it('arrête l’étape à la perte et la reprend à la reprise', () => {
    const lignes = [
      ...CREATION,
      sortie('2027-01-05', '10:00', { etat: 'actif' }, { etat: 'perdu', etape: 'decouverte' }),
      sortie('2027-02-05', '10:00', { etat: 'perdu' }, { etat: 'actif', etape: 'decouverte' }),
    ]
    const { sejours } = sejoursEtapes(lignes, projet({ etape: 'decouverte' }), '2027-02-08')
    expect(sejours.map(({ debut, fin, jours, issue }) => [debut, fin, jours, issue])).toEqual([
      ['2027-01-01', '2027-01-05', 4, 'sortie'],
      ['2027-02-05', null, 3, 'en_cours'],
    ])
  })

  it('reprend à la nouvelle étape quand la vente annulée fait reculer le projet', () => {
    const lignes = [
      etape('2027-01-01', '09:00', null, 'visites'),
      sortie('2027-01-10', '10:00', { etat: 'actif' }, { etat: 'gagne', etape: 'visites' }),
      etape('2027-02-01', '10:00', 'visites', 'selection'),
      sortie('2027-02-01', '10:00', { etat: 'gagne' }, { etat: 'actif', etape: 'selection' }),
    ]
    const { sejours } = sejoursEtapes(lignes, projet({ etape: 'selection' }), '2027-02-03')
    expect(sejours.map(({ etape, jours, issue }) => [etape, jours, issue])).toEqual([
      ['visites', 9, 'sortie'],
      ['selection', 2, 'en_cours'],
    ])
  })

  it('sans historique, part de la date gardée sur le projet', () => {
    expect(sejoursEtapes([], projet(), '2027-01-25')).toEqual({
      complet: false,
      sejours: [{ etape: 'suivi', debut: '2027-01-20', fin: null, jours: 5, issue: 'en_cours' }],
    })
  })

  it('historique commencé après la création : le premier début reste inconnu', () => {
    const lignes = [etape('2027-01-20', '10:00', 'estimation', 'suivi')]
    expect(sejoursEtapes(lignes, projet(), '2027-01-25')).toEqual({
      complet: false,
      sejours: [
        { etape: 'estimation', debut: null, fin: '2027-01-20', jours: null, issue: 'passage' },
        { etape: 'suivi', debut: '2027-01-20', fin: null, jours: 5, issue: 'en_cours' },
      ],
    })
  })

  it('aller-retour du jour sur un projet ancien : la date du projet a été écrasée', () => {
    const lignes = [
      etape('2027-01-20', '10:00', 'suivi', 'estimation'),
      etape('2027-01-20', '10:01', 'estimation', 'suivi'),
    ]
    expect(sejoursEtapes(lignes, projet(), '2027-01-25').sejours).toEqual([
      { etape: 'suivi', debut: null, fin: null, jours: null, issue: 'en_cours' },
    ])
  })

  it('projet déjà perdu avant l’historique : la fin est inconnue', () => {
    expect(sejoursEtapes([], projet({ etat: 'perdu' }), '2027-01-25').sejours).toEqual([
      { etape: 'suivi', debut: '2027-01-20', fin: null, jours: null, issue: 'sortie' },
    ])
  })
})

describe('dureesEtapes', () => {
  it('additionne les passages d’une même étape', () => {
    const lignes = [
      ...CREATION,
      etape('2027-01-04', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-06', '10:00', 'estimation', 'decouverte'),
      etape('2027-01-11', '10:00', 'decouverte', 'suivi'),
    ]
    expect(dureesEtapes(sejoursEtapes(lignes, projet(), '2027-01-12').sejours)).toEqual([
      { etape: 'decouverte', jours: 8, terminee: true },
      { etape: 'estimation', jours: 2, terminee: true },
      { etape: 'suivi', jours: 1, terminee: false },
    ])
  })

  it('un début inconnu rend la durée inconnue', () => {
    const lignes = [
      etape('2027-01-04', '10:00', 'decouverte', 'estimation'),
      etape('2027-01-06', '10:00', 'estimation', 'decouverte'),
      etape('2027-01-11', '10:00', 'decouverte', 'suivi'),
    ]
    expect(dureesEtapes(sejoursEtapes(lignes, projet(), '2027-01-12').sejours)[0]).toEqual({
      etape: 'decouverte',
      jours: null,
      terminee: true,
    })
  })
})
