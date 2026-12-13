import { describe, expect, it } from 'vitest'
import { hierarchiser, niveauAlerte, urgence } from '../aujourdhui/alertes'
import { lotEcheancesPro, lotFormation } from '../aujourdhui/lecture-journee'
import {
  brouillonEcheance,
  changerNature,
  limiteRappels,
  palierEcheance,
  phraseEcheancePro,
  preparerEcheance,
  type EcheancePro,
} from './echeances-pro'
import {
  compteurFormation,
  formaterHeures,
  formationEnRetard,
  lireHeures,
  lireObjectif,
  phraseCompteur,
  phraseReste,
  preparerFormation,
  sommeHeures,
} from './formations'

const AUJOURDHUI = '2026-12-13'

function echeance(valeurs: Partial<EcheancePro> & { fin_le: string }): EcheancePro {
  return {
    id: 'e1',
    user_id: 'u1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    nature: 'rcp',
    libelle: 'Assurance RCP',
    note: '',
    ...valeurs,
  }
}

describe('formation continue', () => {
  it('lit les heures saisies', () => {
    expect(lireHeures('7')).toBe(7)
    expect(lireHeures('3,5')).toBe(3.5)
    expect(lireHeures('7 h')).toBe(7)
    expect(lireHeures('')).toBeNull()
    expect(lireHeures('0')).toBe('invalide')
    expect(lireHeures('sept')).toBe('invalide')
    expect(lireHeures('201')).toBe('invalide')
  })

  it('additionne sans erreur d’arrondi et écrit les heures', () => {
    expect(sommeHeures([0.1, 0.2])).toBe(0.3)
    expect(formaterHeures(3.5)).toBe('3,5 h')
    expect(formaterHeures(14)).toBe('14 h')
  })

  it('une formation de 7 heures fait avancer le compteur', () => {
    const avant = compteurFormation([], 2026, 14)
    expect(avant).toMatchObject({ heures: 0, reste: 14, atteint: false, part: 0 })
    const apres = compteurFormation([{ suivie_le: '2026-12-10', heures: 7 }], 2026, 14)
    expect(apres).toMatchObject({ heures: 7, reste: 7, atteint: false, part: 0.5 })
    expect(phraseCompteur(apres)).toBe('7 h sur 14 h')
    expect(phraseReste(apres, AUJOURDHUI)).toBe('Encore 7 h avant le 31 décembre')
  })

  it('ne compte que l’année civile demandée', () => {
    const compteur = compteurFormation(
      [
        { suivie_le: '2025-12-31', heures: 10 },
        { suivie_le: '2026-01-01', heures: 4 },
        { suivie_le: '2027-01-01', heures: 10 },
      ],
      2026,
      14,
    )
    expect(compteur.heures).toBe(4)
  })

  it('dit l’objectif atteint, et ce qui a manqué une année passée', () => {
    const atteint = compteurFormation([{ suivie_le: '2026-03-01', heures: 15 }], 2026, 14)
    expect(atteint).toMatchObject({ atteint: true, reste: 0, part: 1 })
    expect(phraseCompteur(atteint)).toBe('15 h sur 14 h, objectif atteint')
    const passe = compteurFormation([{ suivie_le: '2025-03-01', heures: 10 }], 2025, 14)
    expect(phraseReste(passe, AUJOURDHUI)).toBe('Il a manqué 4 h')
  })

  it('alerte à partir du 1er novembre seulement, pour l’année en cours', () => {
    const enCours = compteurFormation([{ suivie_le: '2026-03-01', heures: 7 }], 2026, 14)
    expect(formationEnRetard(enCours, '2026-10-31')).toBe(false)
    expect(formationEnRetard(enCours, '2026-11-01')).toBe(true)
    expect(formationEnRetard(enCours, AUJOURDHUI)).toBe(true)
    expect(formationEnRetard(compteurFormation([], 2025, 14), AUJOURDHUI)).toBe(false)
    const atteint = compteurFormation([{ suivie_le: '2026-03-01', heures: 14 }], 2026, 14)
    expect(formationEnRetard(atteint, AUJOURDHUI)).toBe(false)
  })

  it('vérifie l’objectif réglable', () => {
    expect(lireObjectif('21')).toEqual({ ok: true, heures: 21 })
    expect(lireObjectif('').ok).toBe(false)
    expect(lireObjectif('0').ok).toBe(false)
  })

  it('vérifie la saisie d’une formation', () => {
    const bonne = preparerFormation(
      { le: '2026-12-10', intitule: ' Déontologie ', organisme: '', heures: '7' },
      AUJOURDHUI,
    )
    expect(bonne).toEqual({
      ok: true,
      valeurs: { suivie_le: '2026-12-10', intitule: 'Déontologie', organisme: '', heures: 7 },
    })
    const mauvaise = preparerFormation(
      { le: '2026-12-20', intitule: '', organisme: '', heures: '' },
      AUJOURDHUI,
    )
    expect(mauvaise.ok).toBe(false)
    if (!mauvaise.ok)
      expect(Object.keys(mauvaise.erreurs).sort()).toEqual(['heures', 'intitule', 'le'])
  })
})

describe('échéances professionnelles', () => {
  it('franchit les paliers à 60 et 30 jours, puis une fois dépassée', () => {
    expect(palierEcheance('2027-02-11', AUJOURDHUI)).toBe(60)
    expect(palierEcheance('2027-02-12', AUJOURDHUI)).toBeNull()
    expect(palierEcheance('2027-01-12', AUJOURDHUI)).toBe(30)
    expect(palierEcheance('2027-01-13', AUJOURDHUI)).toBe(60)
    expect(palierEcheance(AUJOURDHUI, AUJOURDHUI)).toBe(30)
    expect(palierEcheance('2026-12-12', AUJOURDHUI)).toBe(0)
    expect(limiteRappels(AUJOURDHUI)).toBe('2027-02-11')
  })

  it('dit le temps qui reste', () => {
    expect(phraseEcheancePro('2027-01-27', AUJOURDHUI)).toBe(
      'Fin dans 45 jours, le 27 janvier 2027',
    )
    expect(phraseEcheancePro(AUJOURDHUI, AUJOURDHUI)).toBe('Fin aujourd’hui')
    expect(phraseEcheancePro('2026-12-14', AUJOURDHUI)).toBe('Fin demain')
    expect(phraseEcheancePro('2026-12-10', AUJOURDHUI)).toBe(
      'Dépassée depuis 3 jours (fin le 10 décembre 2026)',
    )
  })

  it('propose l’intitulé de la nature, sans écraser un intitulé saisi', () => {
    const vide = brouillonEcheance()
    expect(vide.libelle).toBe('Attestation d’habilitation')
    expect(changerNature(vide, 'rcp').libelle).toBe('Assurance responsabilité civile pro')
    expect(changerNature(vide, 'autre').libelle).toBe('')
    const saisi = { ...vide, libelle: 'Carte T (copie)' }
    expect(changerNature(saisi, 'rcp').libelle).toBe('Carte T (copie)')
  })

  it('vérifie la saisie d’une échéance', () => {
    expect(
      preparerEcheance({ nature: 'rcp', libelle: ' RCP ', fin: '2027-01-27', note: '' }),
    ).toEqual({
      ok: true,
      valeurs: { nature: 'rcp', libelle: 'RCP', fin_le: '2027-01-27', note: '' },
    })
    const mauvaise = preparerEcheance({ nature: 'autre', libelle: '', fin: '', note: '' })
    expect(mauvaise.ok).toBe(false)
  })
})

describe('obligations dans le bloc Alertes', () => {
  it('une échéance à 45 jours apparaît dans les alertes, à surveiller', () => {
    const lot = lotEcheancesPro(
      { lignes: [echeance({ fin_le: '2027-01-27' })], total: 1 },
      AUJOURDHUI,
    )
    expect(lot.alertes).toHaveLength(1)
    const [alerte] = lot.alertes
    expect(alerte).toMatchObject({ genre: 'echeance_pro', palier: 60, cle: 'echeance_pro_60-e1' })
    if (alerte === undefined) return
    expect(niveauAlerte(alerte, AUJOURDHUI)).toBe('a_surveiller')
    expect(urgence(alerte, AUJOURDHUI)).toBe(45)
    const groupes = hierarchiser(lot.alertes, { echeance_pro: 1 }, new Set(), AUJOURDHUI)
    expect(groupes).toEqual([
      expect.objectContaining({
        cle: 'echeance_pro',
        titre: 'Échéances professionnelles',
        total: 1,
      }),
    ])
  })

  it('une alerte reportée au premier rappel revient au second', () => {
    const lot = lotEcheancesPro(
      { lignes: [echeance({ fin_le: '2027-01-10' })], total: 1 },
      AUJOURDHUI,
    )
    expect(lot.alertes[0]?.cle).toBe('echeance_pro_30-e1')
    const masquees = new Set(['echeance_pro_60-e1'])
    expect(hierarchiser(lot.alertes, { echeance_pro: 1 }, masquees, AUJOURDHUI)).toHaveLength(1)
  })

  it('une échéance dépassée est urgente ; une lointaine n’apparaît pas', () => {
    const lot = lotEcheancesPro(
      {
        lignes: [
          echeance({ id: 'passee', fin_le: '2026-12-01' }),
          echeance({ id: 'loin', fin_le: '2027-06-30' }),
        ],
        total: 2,
      },
      AUJOURDHUI,
    )
    expect(lot.alertes.map((a) => a.cle)).toEqual(['echeance_pro_depassee-passee'])
    const [alerte] = lot.alertes
    if (alerte !== undefined) expect(niveauAlerte(alerte, AUJOURDHUI)).toBe('urgente')
  })

  it('rappelle en fin d’année les heures de formation qui manquent', () => {
    const compteur = compteurFormation([{ suivie_le: '2026-03-01', heures: 7 }], 2026, 14)
    const lot = lotFormation(compteur, AUJOURDHUI)
    expect(lot.alertes).toEqual([{ genre: 'formation_retard', cle: 'formation-2026', compteur }])
    const [alerte] = lot.alertes
    if (alerte !== undefined) {
      expect(niveauAlerte(alerte, AUJOURDHUI)).toBe('a_surveiller')
      expect(urgence(alerte, AUJOURDHUI)).toBe(18 + 7)
    }
    expect(lotFormation(compteur, '2026-06-01').alertes).toEqual([])
  })
})
