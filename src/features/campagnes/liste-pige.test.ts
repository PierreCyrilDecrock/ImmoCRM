import { describe, expect, it } from 'vitest'
import { formaterPrix } from '../../lib/nombres'
import {
  accordDuVendeur,
  detailLigneAnnonce,
  rappelsDePige,
  ongletDeLAnnonce,
  ongletPigeParDefaut,
  portailAnnonce,
  preparerAppelPige,
  preuveAccordPige,
  refusDemarchage,
  telephoneMasque,
  titreLigneAnnonce,
  type SaisieAppelPige,
} from './liste-pige'

const aujourdhui = '2026-12-15'

describe('ongletDeLAnnonce', () => {
  it('range les annonces', () => {
    expect(ongletDeLAnnonce({ reponse: '', rappel_le: null, appels: 0 }, aujourdhui)).toBe(
      'a_appeler',
    )
    expect(
      ongletDeLAnnonce({ reponse: 'a_rappeler', rappel_le: '2026-12-14', appels: 1 }, aujourdhui),
    ).toBe('a_rappeler')
    expect(
      ongletDeLAnnonce({ reponse: 'a_rappeler', rappel_le: '2026-12-20', appels: 1 }, aujourdhui),
    ).toBe('en_cours')
    expect(
      ongletDeLAnnonce({ reponse: 'rendez_vous', rappel_le: null, appels: 2 }, aujourdhui),
    ).toBe('en_cours')
    expect(
      ongletDeLAnnonce({ reponse: 'deja_vendu', rappel_le: null, appels: 1 }, aujourdhui),
    ).toBe('closes')
  })
  it('ouvre sur les rappels dus s’il y en a', () => {
    expect(ongletPigeParDefaut(2)).toBe('a_rappeler')
    expect(ongletPigeParDefaut(0)).toBe('a_appeler')
  })
})

describe('portailAnnonce', () => {
  it('reconnaît les sites courants', () => {
    expect(portailAnnonce('https://www.leboncoin.fr/ad/ventes_immobilieres/1')).toBe('Leboncoin')
    expect(portailAnnonce('https://www.pap.fr/annonces/1')).toBe('PAP')
    expect(portailAnnonce('https://www.exemple-fictif.fr/a')).toBe('exemple-fictif.fr')
    expect(portailAnnonce('')).toBeNull()
    expect(portailAnnonce('pas un lien')).toBeNull()
  })
})

describe('lignes de la pige', () => {
  it('écrit le titre', () => {
    expect(
      titreLigneAnnonce(
        { type_bien: 'T3', adresse: '41 rue de l’Exemple', ville: '', prix: 235000 },
        null,
      ),
    ).toBe(`T3 · 41 rue de l’Exemple · ${formaterPrix(235000)}`)
    expect(
      titreLigneAnnonce(
        { type_bien: 'Maison', adresse: '9 rue du Bourg', ville: 'Villefictive', prix: null },
        null,
      ),
    ).toBe('Maison · 9 rue du Bourg, Villefictive')
    expect(titreLigneAnnonce({ type_bien: '', adresse: '', ville: '', prix: null }, 'Gare')).toBe(
      'Gare',
    )
  })
  it('écrit le détail et le refus de démarchage', () => {
    const annonce = { lien: 'https://www.leboncoin.fr/x', created_at: '2026-12-12T10:00:00Z' }
    expect(detailLigneAnnonce(annonce, null, aujourdhui)).toBe('Leboncoin · notée le 12 déc.')
    expect(
      detailLigneAnnonce(
        annonce,
        { opposition_demarchage: true, accord_appel: 'inconnu' },
        aujourdhui,
      ),
    ).toBe('Leboncoin · notée le 12 déc. · refus de démarchage indiqué')
    expect(refusDemarchage({ opposition_demarchage: false, accord_appel: 'non' })).toBe(true)
    expect(refusDemarchage({ opposition_demarchage: false, accord_appel: 'oui' })).toBe(false)
    expect(refusDemarchage(null)).toBe(false)
  })
})

describe('preparerAppelPige', () => {
  const saisie: SaisieAppelPige = {
    accord: 'inconnu',
    motif: '',
    reponse: 'a_rappeler',
    rappelLe: '2026-12-22',
    note: '',
  }
  const sansAccord = { accord_appel: 'inconnu', opposition_demarchage: false }

  it('refuse un appel sans accord ni motif', () => {
    const resultat = preparerAppelPige(sansAccord, saisie, aujourdhui)
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) expect(resultat.erreurs.motif).toMatch(/motif/)
  })
  it('exige le motif même si l’accord est donné pendant l’appel', () => {
    const resultat = preparerAppelPige(sansAccord, { ...saisie, accord: 'oui' }, aujourdhui)
    expect(resultat.ok).toBe(false)
    const avecMotif = preparerAppelPige(
      sansAccord,
      { ...saisie, accord: 'oui', motif: '  Proposer   une estimation ' },
      aujourdhui,
    )
    expect(avecMotif).toEqual({
      ok: true,
      nouvelAccord: 'oui',
      motif: 'Proposer une estimation',
      reponse: 'a_rappeler',
      rappelLe: '2026-12-22',
      note: '',
    })
  })
  it('se passe de motif avec un accord déjà enregistré', () => {
    const resultat = preparerAppelPige(
      { accord_appel: 'oui', opposition_demarchage: false },
      { ...saisie, accord: 'oui' },
      aujourdhui,
    )
    expect(resultat).toMatchObject({ ok: true, nouvelAccord: null, motif: null })
  })
  it('refuse toujours une personne opposée au démarchage', () => {
    const resultat = preparerAppelPige(
      { accord_appel: 'oui', opposition_demarchage: true },
      { ...saisie, accord: 'oui', motif: 'x' },
      aujourdhui,
    )
    expect(resultat.ok).toBe(false)
  })
  it('exige la réponse et un rappel à venir', () => {
    const resultat = preparerAppelPige(
      sansAccord,
      { ...saisie, motif: 'x', reponse: '', rappelLe: '2026-12-01' },
      aujourdhui,
    )
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) {
      expect(resultat.erreurs.reponse).toBeDefined()
      expect(resultat.erreurs.rappelLe).toBeDefined()
    }
  })
  it('lit l’accord du vendeur et écrit la preuve', () => {
    expect(accordDuVendeur({ accord_appel: 'non' })).toBe('non')
    expect(accordDuVendeur({ accord_appel: 'autre' })).toBe('inconnu')
    expect(preuveAccordPige('T3, 41 rue de l’Exemple', '2026-12-15')).toBe(
      'Accord donné par téléphone le 15/12/2026, pige : T3, 41 rue de l’Exemple',
    )
  })
})

describe('motif du jour et téléphone masqué', () => {
  it('se contente du motif déjà noté aujourd’hui', () => {
    const resultat = preparerAppelPige(
      { accord_appel: 'inconnu', opposition_demarchage: false },
      { accord: 'inconnu', motif: '', reponse: 'sans_reponse', rappelLe: '', note: '' },
      '2026-12-15',
      true,
    )
    expect(resultat).toMatchObject({ ok: true, motif: null })
  })
  it('masque la fin du numéro', () => {
    expect(telephoneMasque('06 39 98 12 34')).toBe('06 39 …')
    expect(telephoneMasque('+33 6 39 98 12 34')).toBe('+33 6 …')
  })
})

describe('jour où l’annonce a été notée', () => {
  it('est le jour de Paris, pas le jour en temps universel', () => {
    const annonce = { lien: '', created_at: '2026-12-24T23:30:00Z' }
    expect(detailLigneAnnonce(annonce, null, '2026-12-26')).toBe('notée le 25 déc.')
  })
})

describe('rappels de pige à montrer dans « Aujourd’hui »', () => {
  const annonce = (id: string, rappel_le: string | null, reponse = '', contact_id = 'c-oui') => ({
    id,
    rappel_le,
    reponse,
    contact_id: contact_id === '' ? null : contact_id,
  })
  const vendeurs = new Map([
    ['c-oui', { opposition_demarchage: false, accord_appel: 'oui' }],
    ['c-oppose', { opposition_demarchage: true, accord_appel: 'inconnu' }],
    ['c-non', { opposition_demarchage: false, accord_appel: 'non' }],
  ])

  it('garde les rappels dus, les plus anciens d’abord', () => {
    const lus = [
      annonce('du-jour', '2026-12-25'),
      annonce('en-retard', '2026-12-20', 'a_rappeler'),
      annonce('plus-tard', '2026-12-26'),
      annonce('sans-rappel', null),
      annonce('sans-fiche', '2026-12-24', '', ''),
    ]
    expect(rappelsDePige(lus, vendeurs, '2026-12-25').map((a) => a.id)).toEqual([
      'en-retard',
      'sans-fiche',
      'du-jour',
    ])
  })

  it('ne propose jamais d’appeler qui refuse, ni une annonce close', () => {
    const lus = [
      annonce('oppose', '2026-12-25', '', 'c-oppose'),
      annonce('refus', '2026-12-25', '', 'c-non'),
      annonce('close', '2026-12-25', 'deja_vendu'),
    ]
    expect(rappelsDePige(lus, vendeurs, '2026-12-25')).toEqual([])
  })
})
