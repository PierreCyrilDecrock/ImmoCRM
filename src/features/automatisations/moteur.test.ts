import { describe, expect, it } from 'vitest'
import {
  ajouterSansDoublon,
  delaisEcheancier,
  palierMandat,
  planifier,
  relanceProposee,
  revueSansActionActive,
  type Evenement,
} from './moteur'
import { AUTOMATISATIONS_PAR_DEFAUT, type IdRegle, type ReglagesAutomatisations } from './regles'

const AUJOURDHUI = '2026-12-10'

function reglages(
  modifs: Partial<Record<IdRegle, { active?: boolean; delais?: Record<string, number> }>> = {},
): ReglagesAutomatisations {
  const copie = structuredClone(AUTOMATISATIONS_PAR_DEFAUT)
  for (const [id, modif] of Object.entries(modifs) as [IdRegle, (typeof modifs)[IdRegle]][]) {
    if (modif === undefined) continue
    copie[id] = {
      active: modif.active ?? copie[id].active,
      delais: { ...copie[id].delais, ...modif.delais },
    }
  }
  return copie
}

const ESTIMATION: Evenement = {
  genre: 'estimation_realisee',
  jour: AUJOURDHUI,
  contactId: 'vendeur-1',
  bienId: 'bien-1',
  projetVendeurId: 'projet-v1',
}

const VISITE: Evenement = {
  genre: 'visite_terminee',
  tacheId: 'tache-visite',
  contactId: 'acquereur-1',
  bienId: 'bien-1',
  projetVendeurId: null,
  projetAcquereurId: 'projet-a1',
}

const ACTE: Evenement = {
  genre: 'acte_signe',
  transactionId: 'vente-1',
  acteLe: AUJOURDHUI,
  bienId: 'bien-1',
  vendeur: { contactId: 'vendeur-1', projetId: 'projet-v1' },
  acquereur: { contactId: 'acquereur-1', projetId: 'projet-a1' },
}

const resume = (evenement: Evenement, r = reglages(), aujourdhui = AUJOURDHUI) =>
  planifier(evenement, r, aujourdhui).map((t) => [t.titre, t.echeance])

describe('règle « Estimation réalisée »', () => {
  it('crée l’avis de valeur à J+2 et le rappel du vendeur à J+7', () => {
    expect(resume(ESTIMATION)).toEqual([
      ['Envoyer l’avis de valeur', '2026-12-12'],
      ['Rappeler le vendeur après l’estimation', '2026-12-17'],
    ])
  })

  it('porte la règle, la clé et les liens du projet', () => {
    const [avis] = planifier(ESTIMATION, reglages(), AUJOURDHUI)
    expect(avis).toMatchObject({
      regle: 'estimation_realisee',
      cle: 'estimation_realisee:projet-v1:2026-12-10:avis_valeur',
      categorie: 'administratif',
      priorite: 1,
      contactId: 'vendeur-1',
      bienId: 'bien-1',
      projetVendeurId: 'projet-v1',
      projetAcquereurId: null,
    })
  })

  it('suit les délais réglés', () => {
    const r = reglages({ estimation_realisee: { delais: { avis_valeur: 1, rappel_vendeur: 10 } } })
    expect(resume(ESTIMATION, r).map(([, date]) => date)).toEqual(['2026-12-11', '2026-12-20'])
  })

  it('ne date jamais une tâche dans le passé', () => {
    const ancienne: Evenement = { ...ESTIMATION, jour: '2026-12-01' }
    expect(resume(ancienne).map(([, date]) => date)).toEqual(['2026-12-10', '2026-12-10'])
  })

  it('ne crée rien sans contact, bien ni projet', () => {
    const vide: Evenement = { ...ESTIMATION, contactId: null, bienId: null, projetVendeurId: null }
    expect(planifier(vide, reglages(), AUJOURDHUI)).toEqual([])
  })

  it('ne crée rien quand la règle est désactivée', () => {
    expect(
      planifier(ESTIMATION, reglages({ estimation_realisee: { active: false } }), AUJOURDHUI),
    ).toEqual([])
  })
})

describe('règle « Visite terminée »', () => {
  it('demande le compte rendu à chaud le jour même, puis le rappel de l’acquéreur à J+1', () => {
    expect(resume(VISITE)).toEqual([
      ['Recueillir le compte rendu de la visite', '2026-12-10'],
      ['Rappeler l’acquéreur après la visite', '2026-12-11'],
    ])
  })

  it('tient la clé à la tâche de visite', () => {
    expect(planifier(VISITE, reglages(), AUJOURDHUI).map((t) => t.cle)).toEqual([
      'visite_terminee:tache-visite:compte_rendu',
      'visite_terminee:tache-visite:rappel_acquereur',
    ])
  })

  it('suit les délais réglés et la désactivation', () => {
    const r = reglages({ visite_terminee: { delais: { rappel_acquereur: 2 } } })
    expect(resume(VISITE, r)[1]).toEqual(['Rappeler l’acquéreur après la visite', '2026-12-12'])
    expect(planifier(VISITE, reglages({ visite_terminee: { active: false } }), AUJOURDHUI)).toEqual(
      [],
    )
  })

  it('ne crée rien pour une visite sans contact', () => {
    expect(planifier({ ...VISITE, contactId: null }, reglages(), AUJOURDHUI)).toEqual([])
  })
})

describe('règle « Acte signé »', () => {
  it('crée les quatre suites pour le vendeur et pour l’acquéreur', () => {
    const taches = planifier(ACTE, reglages(), AUJOURDHUI)
    expect(taches).toHaveLength(8)
    expect(
      taches.filter((t) => t.contactId === 'vendeur-1').map((t) => [t.titre, t.echeance]),
    ).toEqual([
      ['Demander un avis client', '2026-12-17'],
      ['Demander une recommandation', '2027-01-09'],
      ['Prendre des nouvelles du client', '2027-06-10'],
      ['Anniversaire de la vente : prendre des nouvelles', '2027-12-10'],
    ])
    expect(taches.find((t) => t.cle.endsWith('acquereur-1:anniversaire'))?.titre).toBe(
      'Anniversaire de l’achat : prendre des nouvelles',
    )
  })

  it('relie chaque suite au projet de la partie', () => {
    const taches = planifier(ACTE, reglages(), AUJOURDHUI)
    expect(taches.find((t) => t.contactId === 'vendeur-1')).toMatchObject({
      projetVendeurId: 'projet-v1',
      projetAcquereurId: null,
    })
    expect(taches.find((t) => t.contactId === 'acquereur-1')).toMatchObject({
      projetVendeurId: null,
      projetAcquereurId: 'projet-a1',
    })
  })

  it('suit le délai de prise de nouvelles en mois, l’anniversaire restant à un an', () => {
    const r = reglages({ acte_signe: { delais: { nouvelles: 3 } } })
    const vendeur = planifier({ ...ACTE, acquereur: null }, r, AUJOURDHUI)
    expect(vendeur.map((t) => t.echeance)).toEqual([
      '2026-12-17',
      '2027-01-09',
      '2027-03-10',
      '2027-12-10',
    ])
  })

  it('ne crée rien quand la règle est désactivée', () => {
    expect(planifier(ACTE, reglages({ acte_signe: { active: false } }), AUJOURDHUI)).toEqual([])
  })
})

describe('règle « Compte rendu au vendeur »', () => {
  const evenement: Evenement = {
    genre: 'compte_rendu_vendeur',
    mandatId: 'mandat-1',
    depuis: '2026-12-01',
    contactId: 'vendeur-1',
    bienId: 'bien-1',
    projetVendeurId: 'projet-v1',
  }

  it('prévoit le compte rendu 15 jours après le début ou le précédent', () => {
    expect(resume(evenement)).toEqual([['Compte rendu au vendeur', '2026-12-16']])
  })

  it('suit la fréquence réglée, sans dater dans le passé', () => {
    const r = reglages({ compte_rendu_vendeur: { delais: { frequence: 7 } } })
    expect(resume(evenement, r)).toEqual([['Compte rendu au vendeur', '2026-12-10']])
  })

  it('ne crée rien quand la règle est désactivée', () => {
    expect(
      planifier(evenement, reglages({ compte_rendu_vendeur: { active: false } }), AUJOURDHUI),
    ).toEqual([])
  })
})

describe('jamais de doublon', () => {
  it('un même événement déclenché deux fois ne crée ses tâches qu’une fois', () => {
    const r = reglages()
    const premiere = ajouterSansDoublon([], planifier(ACTE, r, AUJOURDHUI))
    const seconde = ajouterSansDoublon(premiere, planifier(ACTE, r, AUJOURDHUI))
    expect(seconde).toHaveLength(8)
  })

  it('l’estimation cochée puis notée au journal le même jour ne crée que deux tâches', () => {
    const r = reglages()
    const cochee = planifier(ESTIMATION, r, AUJOURDHUI)
    const notee = planifier({ ...ESTIMATION }, r, AUJOURDHUI)
    expect(ajouterSansDoublon(cochee, notee)).toHaveLength(2)
  })

  it('deux visites différentes créent chacune leurs tâches', () => {
    const r = reglages()
    const deux = ajouterSansDoublon(
      planifier(VISITE, r, AUJOURDHUI),
      planifier({ ...VISITE, tacheId: 'autre-visite' }, r, AUJOURDHUI),
    )
    expect(deux).toHaveLength(4)
  })
})

describe('règles sans tâche', () => {
  it('signale un mandat aux deux paliers conseillés, puis échu', () => {
    const r = reglages()
    expect(palierMandat(31, r)).toBeNull()
    expect(palierMandat(30, r)).toEqual({ palier: 30, premier: true })
    expect(palierMandat(16, r)).toEqual({ palier: 30, premier: true })
    expect(palierMandat(15, r)).toEqual({ palier: 15, premier: false })
    expect(palierMandat(0, r)).toEqual({ palier: 15, premier: false })
    expect(palierMandat(-1, r)).toEqual({ palier: 0, premier: false })
  })

  it('suit les paliers réglés et se tait si la règle est désactivée', () => {
    const r = reglages({ alertes_mandat: { delais: { premiere: 45, seconde: 20 } } })
    expect(palierMandat(40, r)).toEqual({ palier: 45, premier: true })
    expect(palierMandat(20, r)).toEqual({ palier: 20, premier: false })
    expect(palierMandat(10, reglages({ alertes_mandat: { active: false } }))).toBeNull()
  })

  it('donne les délais de l’échéancier du compromis', () => {
    expect(delaisEcheancier(reglages())).toEqual({ depotPret: 10, obtentionPret: 45, acte: 90 })
    expect(
      delaisEcheancier(reglages({ echeancier_compromis: { delais: { acte: 120 } } })).acte,
    ).toBe(120)
  })

  it('propose la relance suivante et signale les contacts sans action, sauf désactivation', () => {
    expect(relanceProposee(reglages())).toBe(true)
    expect(relanceProposee(reglages({ relance_suivante: { active: false } }))).toBe(false)
    expect(revueSansActionActive(reglages())).toBe(true)
    expect(revueSansActionActive(reglages({ revue_sans_action: { active: false } }))).toBe(false)
  })
})
