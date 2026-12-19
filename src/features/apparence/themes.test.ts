import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { COULEURS_ORIGINE, contraste, lisibilites, paletteDuMode } from './couleurs'
import {
  APPARENCE_PAR_DEFAUT,
  arrondi,
  avecTheme,
  estThemeIntegre,
  FAMILLE_TITRES_ORIGINE,
  familleTitres,
  LARGEUR_ORDINATEUR,
  feuilleDuTheme,
  ID_STANDARD,
  lireApparenceCompte,
  memesThemes,
  nomLibre,
  nouveauTheme,
  resumeTheme,
  sansTheme,
  TAILLES_TEXTE_ORDINATEUR,
  THEME_FORET,
  THEME_STANDARD,
  themeChoisi,
  tousLesThemes,
  validerNomTheme,
  variablesApercu,
  variablesFormes,
  variablesFormesOrdinateur,
  versColonne,
  type Theme,
} from './themes'

const ARDOISE: Theme = {
  id: 'a1',
  nom: 'Ardoise',
  couleurs: {
    clair: { ...COULEURS_ORIGINE.clair, accent: '#0b6e69' },
    sombre: COULEURS_ORIGINE.sombre,
  },
  police: 'atkinson',
  policeTitres: null,
  taille: 'grande',
  arrondi: 'doux',
}

describe('lireApparenceCompte', () => {
  it('donne « Standard » seul quand rien n’est enregistré', () => {
    expect(lireApparenceCompte({})).toEqual(APPARENCE_PAR_DEFAUT)
    expect(lireApparenceCompte(null)).toEqual(APPARENCE_PAR_DEFAUT)
    expect(lireApparenceCompte('n’importe quoi')).toEqual(APPARENCE_PAR_DEFAUT)
  })

  it('relit ce que versColonne enregistre', () => {
    const apparence = { themeChoisi: 'a1', themes: [ARDOISE] }
    expect(lireApparenceCompte(versColonne(apparence))).toEqual(apparence)
  })

  it('remplace les valeurs abîmées par celles d’origine', () => {
    const lu = lireApparenceCompte({
      theme_choisi: 'a1',
      themes: [
        {
          id: 'a1',
          nom: '  ',
          couleurs: { clair: { accent: 'rouge', fond: '#F0F0F0' } },
          police: 'comic',
          taille: 'immense',
          arrondi: 12,
        },
      ],
    })
    const theme = lu.themes[0]
    expect(theme).toBeDefined()
    expect(theme?.nom).toBe('Thème sans nom')
    expect(theme?.couleurs.clair.accent).toBe(COULEURS_ORIGINE.clair.accent)
    expect(theme?.couleurs.clair.fond).toBe('#f0f0f0')
    expect(theme?.couleurs.sombre).toEqual(COULEURS_ORIGINE.sombre)
    expect(theme?.police).toBe('inter')
    expect(theme?.taille).toBe('normale')
    expect(theme?.arrondi).toBe('doux')
  })

  it('écarte les thèmes sans identifiant, en double ou nommés comme « Standard »', () => {
    const lu = lireApparenceCompte({
      themes: [{ nom: 'Sans id' }, ARDOISE, { ...ARDOISE, nom: 'Copie' }, { id: ID_STANDARD }],
    })
    expect(lu.themes.map((t) => t.nom)).toEqual(['Ardoise'])
  })

  it('revient à « Standard » quand le thème choisi n’existe plus', () => {
    expect(lireApparenceCompte({ theme_choisi: 'disparu', themes: [ARDOISE] }).themeChoisi).toBe(
      ID_STANDARD,
    )
  })
})

describe('gestion des thèmes', () => {
  it('met « Standard » en tête de la liste', () => {
    expect(tousLesThemes({ themeChoisi: ID_STANDARD, themes: [ARDOISE] })).toEqual([
      THEME_STANDARD,
      THEME_FORET,
      ARDOISE,
    ])
  })

  it('trouve le thème en service', () => {
    expect(themeChoisi({ themeChoisi: 'a1', themes: [ARDOISE] })).toBe(ARDOISE)
    expect(themeChoisi(APPARENCE_PAR_DEFAUT)).toBe(THEME_STANDARD)
  })

  it('ajoute, remplace puis retire un thème', () => {
    const ajoute = avecTheme(APPARENCE_PAR_DEFAUT, ARDOISE)
    expect(ajoute.themes).toEqual([ARDOISE])
    const remplace = avecTheme(ajoute, { ...ARDOISE, nom: 'Ardoise 2' })
    expect(remplace.themes.map((t) => t.nom)).toEqual(['Ardoise 2'])
    const choisi = { ...remplace, themeChoisi: 'a1' }
    expect(sansTheme(choisi, 'a1')).toEqual({ themeChoisi: ID_STANDARD, themes: [] })
  })

  it('crée un thème aux réglages d’origine', () => {
    const theme = nouveauTheme('n1', 'Mon thème')
    expect(memesThemes(theme, { ...THEME_STANDARD, id: 'n1', nom: 'Mon thème' })).toBe(true)
  })

  it('propose un nom libre', () => {
    expect(nomLibre([])).toBe('Mon thème')
    expect(nomLibre([nouveauTheme('1', 'Mon thème'), nouveauTheme('2', 'Mon thème 2')])).toBe(
      'Mon thème 3',
    )
  })

  it('vérifie le nom', () => {
    expect(validerNomTheme('Ardoise')).toBeNull()
    expect(validerNomTheme('  ')).toBe('Donnez un nom au thème.')
    expect(validerNomTheme('x'.repeat(41))).toContain('40 caractères')
    expect(validerNomTheme('standard')).toContain('d’origine')
  })

  it('résume un thème en une ligne', () => {
    expect(resumeTheme(ARDOISE)).toBe('Atkinson Hyperlegible · texte grand · arrondis doux')
  })

  it('voit un changement de couleur, de police ou de nom', () => {
    expect(memesThemes(ARDOISE, { ...ARDOISE })).toBe(true)
    expect(memesThemes(ARDOISE, { ...ARDOISE, police: 'lexend' })).toBe(false)
    expect(memesThemes(ARDOISE, { ...ARDOISE, nom: 'Autre' })).toBe(false)
  })
})

describe('variables CSS', () => {
  it('agrandit toutes les tailles de texte d’un même rapport', () => {
    const variables = variablesFormes(ARDOISE)
    expect(variables['--text-base']).toBe('1.125rem')
    expect(variables['--text-titre']).toBe('1.9688rem')
    expect(variables['--font-sans']).toContain('Atkinson Hyperlegible Next Variable')
    expect(variables['--radius-lg']).toBe('0.625rem')
  })

  it('garde Manrope pour les titres avec Inter, la police choisie sinon', () => {
    expect(familleTitres('inter')).toBe(FAMILLE_TITRES_ORIGINE)
    expect(familleTitres('inter')).toContain('Manrope Variable')
    expect(variablesFormes(ARDOISE)['--font-titre']).toContain(
      'Atkinson Hyperlegible Next Variable',
    )
    expect(variablesFormes(THEME_STANDARD)['--font-titre']).toBe(FAMILLE_TITRES_ORIGINE)
  })

  it('met le texte à 14 px sur ordinateur, à l’échelle du thème', () => {
    expect(variablesFormesOrdinateur(THEME_STANDARD)).toEqual({
      '--text-base': '0.875rem',
      '--text-sm': '0.8125rem',
    })
    expect(variablesFormesOrdinateur(ARDOISE)['--text-base']).toBe('0.9844rem')
    expect(variablesApercu(ARDOISE, false, true)['--text-base']).toBe('0.9844rem')
    expect(variablesApercu(ARDOISE, false)['--text-base']).toBe('1.125rem')
  })

  it('reprend les tailles de l’ordinateur de src/index.css', () => {
    const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8')
    const debut = css.indexOf(`@media (min-width: ${LARGEUR_ORDINATEUR}px) {`)
    expect(debut).toBeGreaterThan(-1)
    const bloc = css.slice(debut, css.indexOf('}', debut))
    for (const [nom, rem] of Object.entries(TAILLES_TEXTE_ORDINATEUR)) {
      expect(bloc).toContain(`--text-${nom}: ${rem}rem;`)
    }
  })

  it('reprend les arrondis « Doux » de src/index.css', () => {
    const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8')
    for (const [nom, rem] of Object.entries(arrondi('doux').rayons)) {
      expect(css).toContain(`--radius-${nom}: ${rem}rem;`)
    }
  })

  it('pose toutes les couleurs d’un mode dans l’aperçu', () => {
    const variables = variablesApercu(ARDOISE, false)
    expect(variables['--accent']).toBe('#0b6e69')
    expect(variables['--danger']).toBe('#b42318')
    expect(variables['--fond']).toBe(COULEURS_ORIGINE.clair.fond)
  })

  it('n’écrit rien pour « Standard »', () => {
    expect(feuilleDuTheme(THEME_STANDARD)).toBe('')
  })

  it('n’écrit que ce qui diffère de l’origine', () => {
    const feuille = feuilleDuTheme(ARDOISE)
    expect(feuille).toContain('--font-sans:')
    expect(feuille).toContain('--accent:#0b6e69;')
    expect(feuille).toContain('@media (min-width: 1024px){:root{--text-base:0.9844rem;')
    // Le sombre est celui d'origine : pas de règle pour lui.
    expect(feuille).not.toContain('prefers-color-scheme')
  })

  it('écrit le sombre pour l’appareil en sombre et pour le mode imposé', () => {
    const feuille = feuilleDuTheme({
      ...THEME_STANDARD,
      id: 's1',
      couleurs: {
        clair: COULEURS_ORIGINE.clair,
        sombre: { ...COULEURS_ORIGINE.sombre, accent: '#4fd1c5' },
      },
    })
    expect(feuille).toContain("@media (prefers-color-scheme: dark){:root:not([data-mode='clair']){")
    expect(feuille).toContain(":root[data-mode='sombre']{")
    expect(feuille).toContain('--accent:#4fd1c5;')
    expect(feuille).not.toContain('--font-sans')
  })
})

describe('thème Forêt', () => {
  it('garde un texte lisible (4,5:1) sur chaque fond, en clair comme en sombre (recette H.19)', () => {
    for (const sombre of [false, true]) {
      const base = sombre ? THEME_FORET.couleurs.sombre : THEME_FORET.couleurs.clair
      const p = paletteDuMode(base, sombre)
      const paires: [string, string][] = [
        ['encre-douce', 'surface'],
        ['encre-douce', 'fond'],
        ['encre-douce', 'creux'],
        ['encre-douce', 'accent-doux'],
        ['accent-texte', 'surface'],
        ['accent-texte', 'accent-doux'],
        ['sur-plein', 'accent'],
        ['sur-danger', 'danger'],
      ]
      for (const [texte, fond] of paires) {
        const t = p[texte as keyof typeof p]
        const f = p[fond as keyof typeof p]
        expect(
          contraste(t, f),
          `${texte} sur ${fond} (${sombre ? 'sombre' : 'clair'})`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('est fourni avec l’application, après « Standard », sans être gardé dans le compte', () => {
    const noms = tousLesThemes({ themeChoisi: ID_STANDARD, themes: [ARDOISE] }).map((t) => t.nom)
    expect(noms).toEqual(['Standard', 'Forêt', 'Ardoise'])
    expect(estThemeIntegre(THEME_FORET.id)).toBe(true)
    expect(estThemeIntegre('a1')).toBe(false)
  })

  it('peut être choisi, et un thème enregistré ne peut pas prendre sa place', () => {
    const lu = lireApparenceCompte({ theme_choisi: THEME_FORET.id, themes: [] })
    expect(themeChoisi(lu)).toBe(THEME_FORET)
    expect(
      lireApparenceCompte({
        themes: [{ ...versColonne({ themeChoisi: '', themes: [ARDOISE] }).themes[0], id: 'foret' }],
      }).themes,
    ).toEqual([])
  })

  it('refuse le nom « Forêt » pour un thème créé', () => {
    expect(validerNomTheme('forêt')).not.toBeNull()
  })

  it('a deux polices : Bricolage Grotesque pour les titres, Figtree pour le texte', () => {
    expect(THEME_FORET.policeTitres).toBe('bricolage')
    expect(THEME_FORET.police).toBe('figtree')
    const variables = variablesFormes(THEME_FORET)
    expect(variables['--font-titre']).toContain('Bricolage Grotesque Variable')
    expect(variables['--font-sans']).toContain('Figtree Variable')
    expect(resumeTheme(THEME_FORET)).toContain('Bricolage Grotesque et Figtree')
    expect(feuilleDuTheme(THEME_FORET)).toContain('--font-titre')
  })

  it('garde une seule police pour les thèmes qui n’en choisissent pas deux', () => {
    expect(familleTitres('atkinson', null)).toBe(familleTitres('atkinson'))
    expect(familleTitres('inter', null)).toBe(FAMILLE_TITRES_ORIGINE)
    expect(feuilleDuTheme(THEME_STANDARD)).toBe('')
    expect(resumeTheme(ARDOISE)).toMatch(/^Atkinson Hyperlegible ·/)
  })

  it('enregistre et relit la police des titres', () => {
    const colonne = versColonne({
      themeChoisi: 'a1',
      themes: [{ ...ARDOISE, policeTitres: 'lexend' }],
    })
    expect(lireApparenceCompte(colonne).themes[0]?.policeTitres).toBe('lexend')
    expect(
      lireApparenceCompte(versColonne({ themeChoisi: 'a1', themes: [ARDOISE] })).themes[0]
        ?.policeTitres,
    ).toBeNull()
  })

  for (const mode of ['clair', 'sombre'] as const) {
    describe(`en ${mode}`, () => {
      const palette = paletteDuMode(THEME_FORET.couleurs[mode], mode === 'sombre')

      it('juge lisibles toutes les couleurs modifiables', () => {
        for (const l of Object.values(lisibilites(palette))) expect(l.lisible).toBe(true)
      })

      it('lit chaque paire texte / fond à 4,5:1 au moins', () => {
        const paires = [
          ['encre', 'fond'],
          ['encre', 'surface'],
          ['encre', 'creux'],
          ['encre-douce', 'fond'],
          ['encre-douce', 'surface'],
          ['accent-texte', 'surface'],
          ['accent-texte', 'fond'],
          ['accent-texte', 'accent-doux'],
          ['accent-fort', 'accent-doux'],
          ['sur-plein', 'accent'],
          ['sur-inverse', 'inverse'],
          ['sur-inverse-doux', 'inverse'],
          ['sur-inverse', 'inverse-creux'],
          ['sur-inverse-doux', 'inverse-creux'],
          ['danger', 'fond'],
          ['succes', 'fond'],
          ['alerte', 'fond'],
          ['vendeur', 'fond'],
          ['acquereur', 'fond'],
          ['danger', 'surface'],
          ['danger', 'danger-doux'],
          ['succes', 'surface'],
          ['succes', 'succes-doux'],
          ['alerte', 'surface'],
          ['alerte', 'alerte-doux'],
          ['vendeur', 'vendeur-doux'],
          ['acquereur', 'acquereur-doux'],
          ['nouveau', 'nouveau-doux'],
        ] as const
        for (const [texte, fond] of paires) {
          expect(
            contraste(palette[texte], palette[fond]),
            `${texte} sur ${fond}`,
          ).toBeGreaterThanOrEqual(4.5)
        }
      })

      it('ne change ni le rouge, ni le vert, ni l’orange des états', () => {
        const origine = paletteDuMode(COULEURS_ORIGINE[mode], mode === 'sombre')
        for (const jeton of [
          'danger',
          'danger-doux',
          'succes',
          'succes-doux',
          'alerte',
          'alerte-doux',
        ] as const) {
          expect(palette[jeton]).toBe(origine[jeton])
        }
      })
    })
  }

  it('ne pose jamais l’accent vert clair en texte sur fond clair', () => {
    const palette = paletteDuMode(THEME_FORET.couleurs.clair, false)
    expect(palette.accent).toBe('#d4f25a')
    expect(palette['accent-texte']).not.toBe('#d4f25a')
    expect(contraste(palette['sur-plein'], palette.accent)).toBeGreaterThanOrEqual(4.5)
  })
})
