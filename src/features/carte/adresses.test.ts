import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  chercherAdresses,
  colonnesPosition,
  libelleSourcePosition,
  lireReponseAdresses,
  positionDuBien,
  positionRetenue,
  sourceDuType,
  texteAdresse,
  trouverPosition,
  URL_RECHERCHE_ADRESSES,
  urlRecherche,
  type AdresseTrouvee,
} from './adresses'

/** Une réponse du service, au format GeoJSON qu'il renvoie. */
function reponse(...elements: object[]) {
  return { type: 'FeatureCollection', features: elements }
}

function element(proprietes: Record<string, unknown>, coordonnees: unknown = [2.3488, 48.8534]) {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: coordonnees },
    properties: proprietes,
  }
}

const NUMERO = element({
  label: '12 Rue des Lilas 75019 Paris',
  score: 0.93,
  housenumber: '12',
  street: 'Rue des Lilas',
  name: '12 Rue des Lilas',
  postcode: '75019',
  city: 'Paris',
  type: 'housenumber',
})

describe('texteAdresse : seule l’adresse part vers le service', () => {
  it('assemble numéro et voie, code postal et ville', () => {
    expect(
      texteAdresse({ adresse: '12 rue des Lilas', code_postal: '75019', ville: 'Paris' }),
    ).toBe('12 rue des Lilas 75019 Paris')
  })

  it('n’a pas de champ pour le complément, un nom ou un téléphone', () => {
    // Le type `AdresseAEnvoyer` n'a que trois champs : un bien complet passé tel quel ne
    // fait partir que ceux-là.
    const bien = {
      adresse: '3 place du Marché',
      code_postal: '00000',
      ville: 'Villefictive',
      complement: 'chez M. Fictif du Test',
      description: 'Propriétaire : Camille Exemple, 06 39 98 00 01',
    }
    const texte = texteAdresse(bien)
    expect(texte).toBe('3 place du Marché 00000 Villefictive')
    expect(texte).not.toContain('Fictif du Test')
    expect(texte).not.toContain('Camille')
  })

  it('retire un téléphone ou un courriel tapé par erreur dans l’adresse', () => {
    expect(texteAdresse({ adresse: '5 rue Haute 06 39 98 00 01' })).toBe('5 rue Haute')
    expect(texteAdresse({ adresse: '5 rue Haute +33 6 39 98 00 01' })).toBe('5 rue Haute')
    expect(texteAdresse({ adresse: '5 rue Haute camille@exemple.invalid' })).toBe('5 rue Haute')
    // Un numéro de voie et un code postal restent.
    expect(texteAdresse({ adresse: '125 bis rue Basse', code_postal: '69003' })).toBe(
      '125 bis rue Basse 69003',
    )
  })

  it('n’envoie rien sous 3 caractères et coupe à 200', () => {
    expect(texteAdresse({ adresse: ' 1 ' })).toBeNull()
    expect(texteAdresse({ adresse: '' })).toBeNull()
    expect(texteAdresse({ adresse: 'a'.repeat(300) })?.length).toBe(200)
  })

  it('commence par une lettre ou un chiffre', () => {
    expect(texteAdresse({ adresse: '- , 12 rue X' })).toBe('12 rue X')
  })
})

describe('urlRecherche', () => {
  it('interroge l’index des adresses, avec la limite et l’autocomplétion', () => {
    const url = new URL(urlRecherche('12 rue des Lilas', { limite: 5, autocompletion: true }))
    expect(`${url.origin}${url.pathname}`).toBe(URL_RECHERCHE_ADRESSES)
    expect(url.searchParams.get('q')).toBe('12 rue des Lilas')
    expect(url.searchParams.get('index')).toBe('address')
    expect(url.searchParams.get('limit')).toBe('5')
    expect(url.searchParams.get('autocomplete')).toBe('1')
    expect(url.searchParams.has('lat')).toBe(false)
  })

  it('peut privilégier les adresses proches d’un point', () => {
    const url = new URL(
      urlRecherche('Lilas', {
        limite: 1,
        autocompletion: false,
        pres: { latitude: 48.123456, longitude: 2.5 },
      }),
    )
    expect(url.searchParams.get('lat')).toBe('48.1235')
    expect(url.searchParams.get('lon')).toBe('2.5000')
    expect(url.searchParams.get('autocomplete')).toBe('0')
  })
})

describe('lireReponseAdresses', () => {
  it('lit une adresse au numéro', () => {
    expect(lireReponseAdresses(reponse(NUMERO))).toEqual<AdresseTrouvee[]>([
      {
        libelle: '12 Rue des Lilas 75019 Paris',
        adresse: '12 Rue des Lilas',
        codePostal: '75019',
        ville: 'Paris',
        position: { latitude: 48.8534, longitude: 2.3488, source: 'numero' },
        score: 0.93,
      },
    ])
  })

  it('lit une rue ou un lieu-dit sans numéro, et la précision de chacun', () => {
    const [rue, lieuDit, commune] = lireReponseAdresses(
      reponse(
        element({
          label: 'Rue des Lilas 75019 Paris',
          name: 'Rue des Lilas',
          type: 'street',
          score: 0.7,
        }),
        element({
          label: 'Les Granges 01000 X',
          name: 'Les Granges',
          type: 'locality',
          score: 0.6,
        }),
        element({ label: 'Paris', name: 'Paris', type: 'municipality', score: 0.5 }),
      ),
    )
    expect(rue?.adresse).toBe('Rue des Lilas')
    expect(rue?.position.source).toBe('rue')
    expect(lieuDit?.adresse).toBe('Les Granges')
    expect(lieuDit?.position.source).toBe('commune')
    expect(commune?.position.source).toBe('commune')
  })

  it('écarte un résultat incomplet ou hors de la Terre ; une réponse inattendue est vide', () => {
    expect(lireReponseAdresses(reponse(element({ name: 'X', type: 'street' }, [200, 10])))).toEqual(
      [],
    )
    expect(lireReponseAdresses(reponse(element({ name: 'X' }, ['a', 'b'])))).toEqual([])
    expect(lireReponseAdresses(reponse(element({ type: 'street' })))).toEqual([])
    expect(lireReponseAdresses(reponse({ geometry: null }))).toEqual([])
    expect(lireReponseAdresses(null)).toEqual([])
    expect(lireReponseAdresses('erreur')).toEqual([])
    expect(lireReponseAdresses({ features: 'non' })).toEqual([])
  })
})

describe('positionRetenue', () => {
  const trouvee = (score: number): AdresseTrouvee => ({
    libelle: 'x',
    adresse: 'x',
    codePostal: '',
    ville: '',
    position: { latitude: 1, longitude: 2, source: 'numero' },
    score,
  })

  it('retient la première réponse si le service en est assez sûr', () => {
    expect(positionRetenue([trouvee(0.8), trouvee(0.9)])).toEqual({
      latitude: 1,
      longitude: 2,
      source: 'numero',
    })
    expect(positionRetenue([trouvee(0.5)])).not.toBeNull()
  })

  it('refuse une réponse trop incertaine ou une liste vide', () => {
    expect(positionRetenue([trouvee(0.49)])).toBeNull()
    expect(positionRetenue([])).toBeNull()
  })
})

describe('sourceDuType et libellés', () => {
  it('traduit le type de résultat en précision', () => {
    expect(sourceDuType('housenumber')).toBe('numero')
    expect(sourceDuType('street')).toBe('rue')
    expect(sourceDuType('locality')).toBe('commune')
    expect(sourceDuType('municipality')).toBe('commune')
  })

  it('dit d’où vient la position', () => {
    expect(libelleSourcePosition('numero')).toBe("Placé d'après l'adresse")
    expect(libelleSourcePosition('manuelle')).toBe('Placé à la main')
    expect(libelleSourcePosition('rue')).toContain('milieu de la rue')
    expect(libelleSourcePosition(null)).toBe('Pas encore placé sur la carte')
  })
})

describe('colonnesPosition et positionDuBien', () => {
  it('arrondit au millionième de degré (environ 10 cm)', () => {
    expect(
      colonnesPosition({ latitude: 48.85341234, longitude: 2.34881299, source: 'numero' }),
    ).toEqual({
      latitude: 48.853412,
      longitude: 2.348813,
      position_source: 'numero',
    })
  })

  it('efface la position avec null', () => {
    expect(colonnesPosition(null)).toEqual({
      latitude: null,
      longitude: null,
      position_source: null,
    })
  })

  it('relit la position d’un bien, ou null s’il n’est pas placé', () => {
    expect(positionDuBien({ latitude: 1, longitude: 2, position_source: 'rue' })).toEqual({
      latitude: 1,
      longitude: 2,
      source: 'rue',
    })
    expect(positionDuBien({ latitude: null, longitude: null, position_source: null })).toBeNull()
    // Une source inconnue est traitée comme une position posée à la main.
    expect(positionDuBien({ latitude: 1, longitude: 2, position_source: 'autre' })?.source).toBe(
      'manuelle',
    )
  })
})

describe('chercherAdresses et trouverPosition (service simulé)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function simulerService(reponseService: Response | Error) {
    const appel = vi.fn((url: string, options?: RequestInit) => {
      void url
      void options
      return reponseService instanceof Error
        ? Promise.reject(reponseService)
        : Promise.resolve(reponseService)
    })
    vi.stubGlobal('fetch', appel)
    return appel
  }

  it('n’envoie ni cookie ni adresse de page, et seulement l’adresse', async () => {
    const appel = simulerService(new Response(JSON.stringify(reponse(NUMERO)), { status: 200 }))
    const resultat = await chercherAdresses({ adresse: '12 rue des Lilas', ville: 'Paris' })
    expect(resultat).toMatchObject({ ok: true, adresses: [{ adresse: '12 Rue des Lilas' }] })
    const [url, options] = appel.mock.calls[0] ?? []
    expect(new URL(url ?? '').searchParams.get('q')).toBe('12 rue des Lilas Paris')
    expect(options).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' })
  })

  it('n’appelle pas le service pour un texte trop court', async () => {
    const appel = simulerService(new Response('{}'))
    expect(await chercherAdresses({ adresse: '1' })).toEqual({ ok: true, adresses: [] })
    expect(appel).not.toHaveBeenCalled()
  })

  it('explique une limite atteinte, une panne ou une absence de réseau', async () => {
    simulerService(new Response('', { status: 429 }))
    expect(await chercherAdresses({ adresse: '12 rue X' })).toMatchObject({
      ok: false,
      message: expect.stringContaining('très sollicité') as unknown as string,
    })
    simulerService(new Response('', { status: 500 }))
    expect(await chercherAdresses({ adresse: '12 rue X' })).toMatchObject({
      ok: false,
      annulee: false,
    })
    simulerService(new TypeError('Failed to fetch'))
    expect(await chercherAdresses({ adresse: '12 rue X' })).toMatchObject({
      ok: false,
      message: expect.stringContaining('connexion') as unknown as string,
    })
  })

  it('trouve une position, ou rien si le service n’est pas sûr', async () => {
    simulerService(new Response(JSON.stringify(reponse(NUMERO))))
    expect(await trouverPosition({ adresse: '12 rue des Lilas' })).toEqual({
      ok: true,
      position: { latitude: 48.8534, longitude: 2.3488, source: 'numero' },
    })
    simulerService(
      new Response(JSON.stringify(reponse(element({ ...NUMERO.properties, score: 0.2 })))),
    )
    expect(await trouverPosition({ adresse: '12 rue des Lilas' })).toEqual({
      ok: true,
      position: null,
    })
  })
})
