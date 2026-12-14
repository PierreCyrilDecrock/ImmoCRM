import { describe, expect, it } from 'vitest'
import { mandatEssai } from './mandat-essai'
import {
  celluleCompteRendu,
  celluleFinMandat,
  celluleMiseEnVente,
  compterTuiles,
  mandatDansTuile,
  tuileMandatsLue,
} from './tableau-mandats'

const AUJOURDHUI = '2026-12-14'
const sansVente = { etapeVente: null, statutBien: 'en_mandat' }

describe('tuiles de la vue Mandats', () => {
  const echu = mandatEssai({ type: 'simple', date_fin: '2026-12-12' })
  const proche = mandatEssai({ type: 'exclusif', date_fin: '2027-01-01' })
  const loin = mandatEssai({ type: 'exclusif', date_fin: '2027-03-14' })
  const semi = mandatEssai({ type: 'semi_exclusif', date_fin: null })
  const tous = [echu, proche, loin, semi]

  it('compte chaque tuile', () => {
    expect(compterTuiles(tous, AUJOURDHUI)).toEqual({
      tous: 4,
      exclusifs: 2,
      echus: 1,
      fin_du_mois: 1,
    })
  })

  it('« Échu à traiter » ne garde que les mandats échus', () => {
    expect(tous.filter((m) => mandatDansTuile(m, 'echus', AUJOURDHUI))).toEqual([echu])
  })

  it('compte le dernier jour dans « Finissent dans le mois », pas un mandat sans date', () => {
    const dernierJour = mandatEssai({ date_fin: AUJOURDHUI })
    expect(mandatDansTuile(dernierJour, 'fin_du_mois', AUJOURDHUI)).toBe(true)
    expect(mandatDansTuile(dernierJour, 'echus', AUJOURDHUI)).toBe(false)
    expect(mandatDansTuile(semi, 'fin_du_mois', AUJOURDHUI)).toBe(false)
  })

  it('lit la tuile de l’adresse', () => {
    expect(tuileMandatsLue('echus')).toBe('echus')
    expect(tuileMandatsLue(null)).toBe('tous')
    expect(tuileMandatsLue('autre')).toBe('tous')
  })
})

describe('colonne « Fin du mandat »', () => {
  it('dit l’échéance passée en rouge', () => {
    const cellule = celluleFinMandat({ date_fin: '2026-12-12' }, sansVente, AUJOURDHUI)
    expect(cellule.texte).toBe('Échu le 12 déc.')
    expect(cellule.ton).toBe('danger')
  })

  it('compte les jours en ambre sous 30 jours', () => {
    expect(celluleFinMandat({ date_fin: '2027-01-01' }, sansVente, AUJOURDHUI)).toMatchObject({
      texte: 'Dans 18 j',
      ton: 'alerte',
    })
    expect(celluleFinMandat({ date_fin: AUJOURDHUI }, sansVente, AUJOURDHUI).texte).toBe(
      'Aujourd’hui',
    )
  })

  it('donne la date au-delà', () => {
    expect(celluleFinMandat({ date_fin: '2027-03-14' }, sansVente, AUJOURDHUI)).toMatchObject({
      texte: '14 mars 2027',
      ton: 'neutre',
    })
  })

  it('montre la vente en cours à la place de la date', () => {
    const fin = { date_fin: '2026-12-12' }
    expect(
      celluleFinMandat(fin, { etapeVente: 'compromis', statutBien: null }, AUJOURDHUI).texte,
    ).toBe('Sous compromis')
    expect(
      celluleFinMandat(fin, { etapeVente: null, statutBien: 'sous_offre' }, AUJOURDHUI).texte,
    ).toBe('Sous offre')
  })

  it('demande la date quand elle manque', () => {
    expect(celluleFinMandat({ date_fin: null }, sansVente, AUJOURDHUI).texte).toBe('À noter')
  })
})

describe('colonne « Mise en vente »', () => {
  const mandat = mandatEssai()
  const bien = { type: 'appartement', dpe_classe: 'D' }
  const complete = { faites: 6, total: 6 }

  it('dit « Complète » quand rien ne manque', () => {
    expect(
      celluleMiseEnVente({ mandat, bien, aPhoto: true, checklist: complete }, AUJOURDHUI)?.texte,
    ).toBe('Complète')
  })

  it('signale le DPE manquant d’abord, sauf pour un terrain', () => {
    const sansDpe = { type: 'maison', dpe_classe: null }
    expect(
      celluleMiseEnVente({ mandat, bien: sansDpe, aPhoto: false, checklist: null }, AUJOURDHUI),
    ).toMatchObject({ texte: 'DPE manquant', ton: 'alerte' })
    const terrain = { type: 'terrain', dpe_classe: null }
    expect(
      celluleMiseEnVente({ mandat, bien: terrain, aPhoto: true, checklist: complete }, AUJOURDHUI)
        ?.texte,
    ).toBe('Complète')
  })

  it('demande les photos', () => {
    expect(
      celluleMiseEnVente({ mandat, bien, aPhoto: false, checklist: complete }, AUJOURDHUI)?.texte,
    ).toBe('Photos à faire')
  })

  it('donne l’avancement de la checklist', () => {
    expect(
      celluleMiseEnVente(
        { mandat, bien, aPhoto: true, checklist: { faites: 3, total: 6 } },
        AUJOURDHUI,
      )?.texte,
    ).toBe('3 sur 6')
  })

  it('dit la diffusion bloquée pendant la rétractation', () => {
    const horsEtablissement = mandatEssai({
      hors_etablissement: true,
      date_signature: '2026-12-10',
    })
    expect(
      celluleMiseEnVente(
        { mandat: horsEtablissement, bien, aPhoto: true, checklist: complete },
        AUJOURDHUI,
      )?.texte,
    ).toBe('Diffusion bloquée')
  })

  it('attend la lecture', () => {
    expect(
      celluleMiseEnVente({ mandat, bien, aPhoto: null, checklist: null }, AUJOURDHUI),
    ).toBeNull()
  })
})

describe('colonne « Compte rendu »', () => {
  it('ne dit rien quand rien n’est dû', () => {
    expect(celluleCompteRendu({ genre: 'aucun' })).toBeNull()
    expect(celluleCompteRendu({ genre: 'a_venir', jours: 4 })).toBeNull()
  })

  it('dit le compte rendu dû ou en retard', () => {
    expect(celluleCompteRendu({ genre: 'du' })).toMatchObject({
      texte: 'Dû aujourd’hui',
      ton: 'alerte',
    })
    expect(celluleCompteRendu({ genre: 'en_retard', jours: 3 })).toMatchObject({
      texte: '3 j de retard',
      ton: 'danger',
    })
  })
})
