import { describe, expect, it } from 'vitest'
import { ruesDeLaCampagne } from './liste-campagnes'
import {
  adressePorte,
  BILAN_VIDE,
  brouillonAnnonceVide,
  brouillonCampagneVide,
  comparerNumeros,
  dernierPassageParPorte,
  etatAnnonce,
  formaterTaux,
  nettoyerLien,
  nettoyerNumero,
  nomPropose,
  numeroDuCote,
  numeroPrecedent,
  numeroSuivant,
  ordonnerAnnonces,
  ordonnerCampagnes,
  periodeCampagne,
  phraseSuiviAnnonce,
  portesARevoir,
  prerempliAnnonce,
  prerempliPorte,
  rangerBilans,
  rappelPropose,
  resumeBilan,
  ruesDeLaZone,
  tauxRetour,
  titreAnnonce,
  validerAnnonce,
  validerCampagne,
  type AnnoncePige,
  type Campagne,
  type Porte,
} from './campagnes'

const AUJOURDHUI = '2026-12-13'

function porte(valeurs: Partial<Porte>): Porte {
  return {
    id: 'p',
    zone_id: 'rue-1',
    porte_numero: '1',
    porte_resultat: 'absent',
    contact_id: null,
    date_activite: AUJOURDHUI,
    heure: '10:00:00',
    created_at: '2026-12-13T09:00:00Z',
    ...valeurs,
  }
}

function annonce(valeurs: Partial<AnnoncePige>): AnnoncePige {
  return {
    id: 'a',
    user_id: 'u',
    created_at: '2026-12-10T09:00:00Z',
    updated_at: '2026-12-10T09:00:00Z',
    archived_at: null,
    campagne_id: null,
    adresse: '8 rue Imaginaire',
    ville: 'Villefictive',
    zone_id: null,
    type_bien: '',
    prix: null,
    lien: '',
    contact_id: null,
    premier_appel_le: null,
    dernier_appel_le: null,
    appels: 0,
    reponse: '',
    rappel_le: null,
    notes: '',
    ...valeurs,
  }
}

function campagne(valeurs: Partial<Campagne>): Campagne {
  return {
    id: 'c',
    user_id: 'u',
    created_at: '2026-12-01T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
    archived_at: null,
    nom: 'Boitage fictif',
    type: 'boitage',
    zone_id: null,
    date_debut: '2026-12-01',
    date_fin: '2026-12-01',
    support: '',
    exemplaires: 400,
    objectif: '',
    notes: '',
    ...valeurs,
  }
}

describe('numéros de porte', () => {
  it('nettoie la saisie', () => {
    expect(nettoyerNumero(' 12  BIS ')).toBe('12 bis')
    expect(nettoyerNumero('3b')).toBe('3 b')
    expect(nettoyerNumero('14')).toBe('14')
    expect(nettoyerNumero('')).toBe('')
  })

  it('avance et recule du bon pas', () => {
    expect(numeroSuivant('11', 2)).toBe('13')
    expect(numeroSuivant('12 bis', 2)).toBe('14')
    expect(numeroSuivant('4', 1)).toBe('5')
    expect(numeroSuivant('', 2)).toBe('1')
    expect(numeroPrecedent('3', 2)).toBe('1')
    expect(numeroPrecedent('1', 2)).toBe('1')
  })

  it('met le numéro du bon côté', () => {
    expect(numeroDuCote('12', 'impairs')).toBe('13')
    expect(numeroDuCote('12', 'pairs')).toBe('12')
    expect(numeroDuCote('7', 'pairs')).toBe('8')
    expect(numeroDuCote('', 'pairs')).toBe('2')
    expect(numeroDuCote('7', 'tous')).toBe('7')
  })

  it('vingt portes impaires se saisissent en vingt touchers, sans retaper de numéro', () => {
    let numero = numeroDuCote('', 'impairs')
    const notes: string[] = []
    for (let i = 0; i < 20; i += 1) {
      notes.push(numero)
      numero = numeroSuivant(numero, 2)
    }
    expect(notes[0]).toBe('1')
    expect(notes[19]).toBe('39')
    expect(new Set(notes).size).toBe(20)
  })

  it('range les numéros, suffixes après, sans numéro à la fin', () => {
    expect(['14', '', '3 bis', '3', '10'].sort(comparerNumeros)).toEqual([
      '3',
      '3 bis',
      '10',
      '14',
      '',
    ])
  })
})

describe('passages aux portes', () => {
  it('garde le dernier passage par porte', () => {
    const portes = [
      porte({ id: '1', porte_numero: '3', porte_resultat: 'absent', date_activite: '2026-12-01' }),
      porte({
        id: '2',
        porte_numero: '3',
        porte_resultat: 'a_revoir',
        date_activite: '2026-12-13',
      }),
      porte({ id: '3', porte_numero: '5', porte_resultat: 'absent' }),
    ]
    const passages = dernierPassageParPorte(portes)
    expect(passages.get('3')?.porte_resultat).toBe('a_revoir')
    expect(passages.size).toBe(2)
  })

  it('liste les portes à revoir, une porte revue ensuite n’y est plus', () => {
    const portes = [
      porte({
        id: '1',
        porte_numero: '7',
        porte_resultat: 'a_revoir',
        date_activite: '2026-12-01',
      }),
      porte({ id: '2', porte_numero: '7', porte_resultat: 'contact_cree' }),
      porte({ id: '3', porte_numero: '9', porte_resultat: 'a_revoir' }),
      porte({ id: '4', porte_numero: '1', porte_resultat: 'a_revoir', zone_id: 'rue-2' }),
      porte({ id: '5', porte_numero: '3', porte_resultat: 'a_revoir' }),
    ]
    expect(portesARevoir(portes).map((p) => p.id)).toEqual(['5', '3', '4'])
  })
})

describe('contact créé à une porte', () => {
  it('préremplit la source, la rue, le numéro et la campagne', () => {
    const prerempli = prerempliPorte(
      { numero: '12 bis' },
      { nom: 'Avenue du Test', commune: 'Villefictive' },
      { id: 'camp-1', nom: 'Porte-à-porte Avenue du Test' },
    )
    expect(prerempli).toEqual({
      source: 'porte_a_porte',
      adresse: '12 bis Avenue du Test',
      ville: 'Villefictive',
      sourceDetail: '12 bis Avenue du Test (Porte-à-porte Avenue du Test)',
      campagneId: 'camp-1',
    })
    expect(adressePorte('', 'Rue X')).toBe('Rue X')
  })
})

describe('rues d’une campagne', () => {
  const zones = [
    { id: 's', type: 'secteur', parent_id: null, nom: 'Centre' },
    { id: 'q', type: 'quartier', parent_id: 's', nom: 'Gare' },
    { id: 'r1', type: 'rue', parent_id: 'q', nom: 'Rue B' },
    { id: 'r2', type: 'rue', parent_id: 's', nom: 'Rue A' },
    { id: 'r3', type: 'rue', parent_id: null, nom: 'Rue C' },
  ]
  it('une rue, ses rues pour un quartier, sous-zones comprises pour un secteur', () => {
    expect(ruesDeLaZone('r3', zones).map((z) => z.id)).toEqual(['r3'])
    expect(ruesDeLaZone('q', zones).map((z) => z.id)).toEqual(['r1'])
    expect(ruesDeLaZone('s', zones).map((z) => z.id)).toEqual(['r2', 'r1'])
    expect(ruesDeLaZone(null, zones)).toEqual([])
  })

  it('une zone dessinée : les rues calculées par la base, sans rien tirer de l’arbre', () => {
    const avecZone = [...zones, { id: 'z', type: 'zone', parent_id: null, nom: 'Zone dessinée' }]
    expect(ruesDeLaZone('z', avecZone, ['r3', 'r1']).map((z) => z.id)).toEqual(['r1', 'r3'])
    // Pas encore lues : aucune rue.
    expect(ruesDeLaZone('z', avecZone)).toEqual([])
    // Un identifiant qui n'est pas une rue est ignoré.
    expect(ruesDeLaZone('z', avecZone, ['s', 'q']).map((z) => z.id)).toEqual([])
    // Les zones d'avant ne sont pas touchées par les rues calculées.
    expect(ruesDeLaZone('q', avecZone, ['r3']).map((z) => z.id)).toEqual(['r1'])
  })
})

describe('pige', () => {
  it('propose un rappel selon la réponse', () => {
    expect(rappelPropose('sans_reponse', AUJOURDHUI)).toBe('2026-12-15')
    expect(rappelPropose('a_rappeler', AUJOURDHUI)).toBe('2026-12-20')
    expect(rappelPropose('deja_vendu', AUJOURDHUI)).toBe('')
  })

  it('range les annonces : rappels dus, jamais appelées, à venir, closes', () => {
    const liste = [
      annonce({ id: 'close', reponse: 'deja_vendu', appels: 1 }),
      annonce({ id: 'avenir', reponse: 'a_rappeler', rappel_le: '2026-12-20', appels: 1 }),
      annonce({ id: 'neuve', created_at: '2026-12-12T09:00:00Z' }),
      annonce({ id: 'due', reponse: 'sans_reponse', rappel_le: '2026-12-12', appels: 1 }),
      annonce({ id: 'ancienne', created_at: '2026-12-01T09:00:00Z' }),
    ]
    expect(ordonnerAnnonces(liste, AUJOURDHUI).map((a) => a.id)).toEqual([
      'due',
      'neuve',
      'ancienne',
      'avenir',
      'close',
    ])
    expect(etatAnnonce(annonce({ appels: 2, reponse: 'rendez_vous' }), AUJOURDHUI)).toBe('en_cours')
  })

  it('dit le suivi en mots', () => {
    expect(phraseSuiviAnnonce(annonce({}), AUJOURDHUI)).toBe('Pas encore appelée')
    expect(
      phraseSuiviAnnonce(
        annonce({ appels: 2, dernier_appel_le: AUJOURDHUI, rappel_le: '2026-12-11' }),
        AUJOURDHUI,
      ),
    ).toMatch(/^rappel en retard de 2 jours · 2 appels, dernier le /)
    expect(phraseSuiviAnnonce(annonce({ appels: 1, rappel_le: AUJOURDHUI }), AUJOURDHUI)).toContain(
      'à rappeler aujourd’hui',
    )
  })

  it('titre : type de bien et adresse, ou la zone sans adresse', () => {
    expect(titreAnnonce(annonce({ type_bien: 'Maison' }), null)).toBe('Maison, 8 rue Imaginaire')
    expect(titreAnnonce(annonce({ adresse: '' }), 'Quartier de la Gare')).toBe(
      'Quartier de la Gare',
    )
  })

  it('valide une annonce : adresse ou secteur, prix, lien', () => {
    const vide = validerAnnonce(brouillonAnnonceVide())
    expect(vide.ok).toBe(false)
    if (!vide.ok) expect(vide.erreurs.adresse).toBeDefined()
    const avecZone = validerAnnonce({ ...brouillonAnnonceVide(), zone_id: 'z' })
    expect(avecZone.ok).toBe(true)
    const complete = validerAnnonce({
      ...brouillonAnnonceVide('camp'),
      adresse: ' 8  rue Imaginaire ',
      prix: '285 000 €',
      lien: 'www.exemple.invalid/annonce',
    })
    expect(complete).toEqual({
      ok: true,
      valeurs: expect.objectContaining({
        adresse: '8 rue Imaginaire',
        prix: 285000,
        lien: 'https://www.exemple.invalid/annonce',
        campagne_id: 'camp',
      }),
    })
    const mauvais = validerAnnonce({
      ...brouillonAnnonceVide(),
      adresse: 'x',
      prix: 'beaucoup',
      lien: 'pas un lien',
    })
    expect(mauvais.ok).toBe(false)
    if (!mauvais.ok) {
      expect(mauvais.erreurs.prix).toBeDefined()
      expect(mauvais.erreurs.lien).toBeDefined()
    }
    expect(nettoyerLien('http://a.b')).toBe('http://a.b')
  })

  it('préremplit la fiche du vendeur sans téléphone', () => {
    const prerempli = prerempliAnnonce(
      annonce({
        type_bien: 'Maison',
        prix: 285000,
        lien: 'https://exemple.invalid/1',
        campagne_id: 'p',
      }),
    )
    expect(prerempli.source).toBe('pige')
    expect(prerempli.campagneId).toBe('p')
    expect(prerempli.sourceDetail).toBe('Annonce, Maison, 285 000 €, https://exemple.invalid/1')
  })
})

describe('bilan', () => {
  it('range les lignes de la base', () => {
    const bilans = rangerBilans([
      {
        campagne_id: 'c',
        portes: 20,
        portes_absent: 10,
        portes_pas_interesse: 5,
        portes_a_revoir: 4,
        portes_contact_cree: 1,
        appels: 0,
        annonces: 0,
        rendez_vous: 0,
        contacts: 1,
        estimations: 0,
        mandats: 0,
        derniere_activite_le: AUJOURDHUI,
      },
    ])
    expect(bilans.get('c')?.portesParResultat.a_revoir).toBe(4)
  })

  it('calcule le taux de retour d’un boitage', () => {
    expect(tauxRetour(3, 400)).toBe(0.75)
    expect(tauxRetour(3, null)).toBeNull()
    expect(formaterTaux(0.75)).toBe('0,75 %')
    expect(formaterTaux(1 / 3)).toBe('0,33 %')
  })

  it('résume le bilan selon le type', () => {
    expect(resumeBilan(campagne({}), { ...BILAN_VIDE, contacts: 3, estimations: 1 })).toBe(
      'retour 0,75\u00a0% · 400 exemplaires · 3 contacts · 1 estimation',
    )
    expect(
      resumeBilan(campagne({ type: 'porte_a_porte', exemplaires: null }), {
        ...BILAN_VIDE,
        portes: 20,
      }),
    ).toBe('20 portes · 0 contact')
    expect(
      resumeBilan(campagne({ type: 'pige' }), { ...BILAN_VIDE, annonces: 4, rendezVous: 1 }),
    ).toBe('4 annonces · 0 contact · 1 rendez-vous')
  })
})

describe('campagnes', () => {
  it('dit la période', () => {
    expect(periodeCampagne({ date_debut: '2026-12-01', date_fin: null }, AUJOURDHUI)).toMatch(
      /^depuis le 1 déc/,
    )
    expect(
      periodeCampagne({ date_debut: '2026-12-01', date_fin: '2026-12-01' }, AUJOURDHUI),
    ).toMatch(/^le 1 déc/)
  })

  it('met les campagnes en cours d’abord', () => {
    const liste = [
      campagne({ id: 'finie', date_debut: '2026-11-01', date_fin: '2026-11-02' }),
      campagne({ id: 'encours', date_debut: '2026-12-10', date_fin: null }),
    ]
    expect(ordonnerCampagnes(liste, AUJOURDHUI).map((c) => c.id)).toEqual(['encours', 'finie'])
  })

  it('propose un nom et valide la saisie', () => {
    expect(nomPropose('boitage', 'Rue des Lilas')).toBe('Boitage Rue des Lilas')
    const brouillon = { ...brouillonCampagneVide(AUJOURDHUI), nom: 'Boitage', exemplaires: '400' }
    const verdict = validerCampagne(brouillon)
    expect(verdict.ok && verdict.valeurs.exemplaires).toBe(400)
    const sansNom = validerCampagne({ ...brouillon, nom: ' ', exemplaires: '0' })
    expect(sansNom.ok).toBe(false)
    if (!sansNom.ok) {
      expect(sansNom.erreurs.nom).toBeDefined()
      expect(sansNom.erreurs.exemplaires).toBeDefined()
    }
    const inversee = validerCampagne({ ...brouillon, date_fin: '2026-12-01' })
    expect(inversee.ok).toBe(false)
    // Le support et les exemplaires n'existent que pour un boitage.
    const pap = validerCampagne({
      ...brouillon,
      type: 'porte_a_porte',
      support: 'Flyer',
      exemplaires: 'x',
    })
    expect(pap.ok && pap.valeurs).toEqual(
      expect.objectContaining({ support: '', exemplaires: null }),
    )
  })
})

describe('portes déjà frappées et contour qui change (étape I.5)', () => {
  const rues = [
    { id: 'a', type: 'rue', parent_id: null, nom: 'Rue A' },
    { id: 'b', type: 'rue', parent_id: null, nom: 'Rue B' },
    { id: 'c', type: 'rue', parent_id: null, nom: 'Rue C' },
    { id: 'z', type: 'zone', parent_id: null, nom: 'Zone dessinée' },
  ]
  const porte = (id: string, rue: string, numero: string): Porte => ({
    id,
    zone_id: rue,
    porte_numero: numero,
    porte_resultat: 'absent',
    contact_id: null,
    date_activite: '2026-12-15',
    heure: '10:00:00',
    created_at: '2026-12-15T09:00:00Z',
  })
  const cinqPortes = [
    porte('1', 'a', '1'),
    porte('2', 'a', '3'),
    porte('3', 'a', '5'),
    porte('4', 'b', '2'),
    porte('5', 'b', '4'),
  ]

  it('agrandir la zone : les 5 portes restent comptées et les nouvelles rues s’ajoutent', () => {
    const avant = ruesDeLaCampagne(cinqPortes, ruesDeLaZone('z', rues, ['a', 'b']), rues)
    const apres = ruesDeLaCampagne(cinqPortes, ruesDeLaZone('z', rues, ['a', 'b', 'c']), rues)
    const total = (liste: typeof avant) => liste.reduce((somme, r) => somme + r.portes, 0)
    expect(total(avant)).toBe(5)
    expect(total(apres)).toBe(5)
    expect(apres.map((r) => r.id).sort()).toEqual(['a', 'b', 'c'])
    expect(apres.every((r) => !r.horsZone)).toBe(true)
  })

  it('réduire la zone : la rue qui sort du contour garde ses portes, marquée hors zone', () => {
    const apres = ruesDeLaCampagne(cinqPortes, ruesDeLaZone('z', rues, ['a']), rues)
    expect(apres.reduce((somme, r) => somme + r.portes, 0)).toBe(5)
    expect(apres.find((r) => r.id === 'b')).toEqual(
      expect.objectContaining({ portes: 2, horsZone: true }),
    )
    expect(apres.find((r) => r.id === 'a')?.horsZone).toBe(false)
  })

  it('la liste des rues suit le contour : une rue sans porte qui sort disparaît', () => {
    const apres = ruesDeLaCampagne([], ruesDeLaZone('z', rues, ['a']), rues)
    expect(apres.map((r) => r.id)).toEqual(['a'])
  })
})
