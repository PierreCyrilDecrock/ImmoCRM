import { describe, expect, it } from 'vitest'
import { BIEN_ESSAI, ligneEssai, VENTE_ESSAI } from './ligne-essai'
import { avecDurees, vieBien, vieProjet } from './vie'

const AUJOURDHUI = '2027-06-18'
const GAGNE = { etape: 'mandat_signe', etape_le: '2027-04-20', etat: 'gagne' }
const etat = (valeur: string, etape: string) => ({ etat: valeur, etape })

describe('vieProjet', () => {
  it('raconte un projet perdu, repris, puis gagné', () => {
    const vie = vieProjet('vente', VENTE_ESSAI, GAGNE, AUJOURDHUI)
    expect(vie?.resume).toBe('98 jours jusqu’au mandat, dont 43 perdu puis repris')
    expect(vie?.periodes.map(({ nom, jours }) => [nom, jours])).toEqual([
      ['Premier contact', 14],
      ['Découverte', 9],
      ['Estimation', 14],
      ['Perdu', 43],
      ['Estimation', 7],
      ['Suivi', 11],
    ])
    expect(vie?.durees).toEqual({ premier_contact: 14, decouverte: 9, estimation: 21, suivi: 11 })
    expect(vie?.mention).toBeNull()
  })

  it('ne dit rien d’un projet qui n’a jamais changé d’étape', () => {
    const projet = { etape: 'demande', etape_le: '2027-06-01', etat: 'actif' }
    const creation = [
      ligneEssai('2027-06-01', 'etape', null, 'demande'),
      ligneEssai('2027-06-01', 'sortie', null, etat('actif', 'demande')),
    ]
    expect(vieProjet('achat', creation, projet, AUJOURDHUI)).toBeNull()
    expect(vieProjet('achat', [], projet, AUJOURDHUI)).toBeNull()
  })

  it('compte une recherche en cours depuis la demande, avec ses pauses', () => {
    const lignes = [
      ligneEssai('2027-05-01', 'etape', null, 'demande'),
      ligneEssai('2027-05-11', 'etape', 'demande', 'qualification'),
      ligneEssai('2027-05-21', 'sortie', etat('actif', 'qualification'), {
        ...etat('a_recontacter', 'qualification'),
        recontacter_le: '2027-06-01',
      }),
      ligneEssai(
        '2027-06-01',
        'sortie',
        etat('a_recontacter', 'qualification'),
        etat('actif', 'qualification'),
      ),
    ]
    const projet = { etape: 'qualification', etape_le: '2027-05-11', etat: 'actif' }
    const vie = vieProjet('achat', lignes, projet, AUJOURDHUI)
    expect(vie?.resume).toBe('48 jours depuis la demande, dont 11 en pause')
    // L'étape en cours a déjà son ancienneté : pas de durée en double.
    expect(vie?.durees).toEqual({ demande: 10 })
    expect(vie?.periodes.at(-1)).toMatchObject({ nom: 'Qualification', jours: 17, enCours: true })
    // 10 jours avant la pause, 17 depuis la reprise : la pause de 11 jours ne compte pas.
    expect(vie?.joursEnCours).toBe(27)
  })

  it('laisse la date d’entrée compter une étape jamais interrompue', () => {
    const lignes = [
      ligneEssai('2027-05-01', 'etape', null, 'demande'),
      ligneEssai('2027-05-11', 'etape', 'demande', 'qualification'),
    ]
    const projet = { etape: 'qualification', etape_le: '2027-05-11', etat: 'actif' }
    expect(vieProjet('achat', lignes, projet, AUJOURDHUI)?.joursEnCours).toBeNull()
  })

  it('arrête le compte d’un projet perdu à sa perte', () => {
    const lignes = [
      ligneEssai('2027-03-01', 'etape', null, 'decouverte'),
      ligneEssai('2027-03-11', 'sortie', etat('actif', 'decouverte'), etat('perdu', 'decouverte')),
    ]
    const projet = { etape: 'decouverte', etape_le: '2027-03-01', etat: 'perdu' }
    expect(vieProjet('vente', lignes, projet, AUJOURDHUI)?.resume).toBe('Perdu au bout de 10 jours')
  })

  it('dit ce qu’il ne sait pas quand l’historique a commencé après', () => {
    const lignes = [ligneEssai('2027-01-10', 'etape', 'estimation', 'suivi')]
    const projet = { etape: 'suivi', etape_le: '2027-01-10', etat: 'actif' }
    const vie = vieProjet('vente', lignes, projet, AUJOURDHUI)
    expect(vie?.resume).toBe('Durées connues depuis le 31 décembre 2026 seulement')
    expect(vie?.mention).toBe(
      'Suivi depuis le 31 décembre 2026. Avant cette date, rien n’est connu.',
    )
    expect(vie?.periodes[0]).toMatchObject({ nom: 'Estimation', debut: null, jours: 10 })
    expect(vie?.durees).toEqual({})
  })

  it('montre la pause d’un projet déjà perdu quand l’historique a commencé', () => {
    const lignes = [
      ligneEssai('2027-01-10', 'sortie', etat('perdu', 'suivi'), etat('actif', 'suivi')),
    ]
    const projet = { etape: 'suivi', etape_le: '2026-10-01', etat: 'actif' }
    const periodes = vieProjet('vente', lignes, projet, AUJOURDHUI)?.periodes
    expect(periodes?.map(({ nom, debut, genre }) => [nom, debut, genre])).toEqual([
      ['Perdu', null, 'pause'],
      ['Suivi', '2027-01-10', 'etape'],
    ])
  })
})

describe('avecDurees', () => {
  it('ajoute sa durée à chaque étape connue, et rien aux autres', () => {
    const etapes = [{ valeur: 'decouverte' }, { valeur: 'suivi' }]
    expect(avecDurees(etapes, { decouverte: 9 })).toEqual([
      { valeur: 'decouverte', duree: '9 j' },
      { valeur: 'suivi' },
    ])
    expect(avecDurees(etapes, undefined)).toEqual(etapes)
  })
})

describe('vieBien', () => {
  it('raconte un bien du repérage à l’offre', () => {
    const vie = vieBien(BIEN_ESSAI, AUJOURDHUI)
    expect(vie?.resume).toBe(
      '157 jours depuis le repérage · mis en vente en 98 jours, sous offre 45 jours après',
    )
    expect(vie?.periodes.map(({ nom, jours }) => [nom, jours])).toEqual([
      ['Repéré', 23],
      ['En estimation', 14],
      ['En veille', 43],
      ['En estimation', 18],
      ['En mandat', 45],
      ['Sous offre', 14],
    ])
  })

  it('compte une vente jusqu’au jour de la vente', () => {
    const lignes = [...BIEN_ESSAI, ligneEssai('2027-08-20', 'statut', 'sous_offre', 'vendu')]
    expect(vieBien(lignes, '2027-12-01')?.resume).toBe(
      'Vendu 220 jours après le repérage · mis en vente en 98 jours, sous offre 45 jours après',
    )
  })

  it('reste muet sans changement, ou après une erreur défaite le même jour', () => {
    expect(vieBien([], AUJOURDHUI)).toBeNull()
    expect(vieBien([ligneEssai('2027-01-12', 'statut', null, 'repere')], AUJOURDHUI)).toBeNull()
    const aller = ligneEssai('2027-03-01', 'statut', 'repere', 'retire')
    const retour = ligneEssai('2027-03-01', 'statut', 'retire', 'repere', {
      change_le: '2027-03-01T11:00:00+00:00',
    })
    expect(vieBien([aller, retour], AUJOURDHUI)).toBeNull()
  })

  it('dit depuis quand il suit un bien plus ancien que l’historique', () => {
    const vie = vieBien([ligneEssai('2027-06-04', 'statut', 'en_mandat', 'sous_offre')], AUJOURDHUI)
    expect(vie?.resume).toBe('Suivi depuis le 31 décembre 2026 · sous offre depuis 14 jours')
    expect(vie?.mention).not.toBeNull()
  })
})
