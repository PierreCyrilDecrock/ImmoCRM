/**
 * Les thèmes du compte (page Apparence) : couleurs, police, taille du texte et arrondis.
 * Ils sont enregistrés dans les réglages du compte (colonne `apparence`), donc partagés entre
 * le téléphone, la tablette et l'ordinateur. Fonctions pures, sans accès à la page.
 */
import {
  CLES_COULEURS,
  COULEURS_ORIGINE,
  estCouleur,
  JETONS,
  memesCouleurs,
  paletteDuMode,
  type CouleursBase,
  type Palette,
} from './couleurs'

// ---------------------------------------------------------------------------
// Police, taille du texte, arrondis
// ---------------------------------------------------------------------------

export type IdPolice = 'inter' | 'atkinson' | 'lexend' | 'literata' | 'bricolage' | 'figtree'

export type Police = {
  id: IdPolice
  nom: string
  /** Pile de polices CSS (`font-family`). */
  famille: string
  description: string
}

/** Les six polices proposées, servies avec le site (paquets `@fontsource-variable/…`). */
export const POLICES: readonly Police[] = [
  {
    id: 'inter',
    nom: 'Inter',
    famille:
      "'Inter Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    description: 'Nette et compacte : celle d’origine.',
  },
  {
    id: 'atkinson',
    nom: 'Atkinson Hyperlegible',
    famille: "'Atkinson Hyperlegible Next Variable', ui-sans-serif, system-ui, sans-serif",
    description: '1, l et I ne se confondent pas.',
  },
  {
    id: 'lexend',
    nom: 'Lexend',
    famille: "'Lexend Variable', ui-sans-serif, system-ui, sans-serif",
    description: 'Ronde et large, très aérée : se lit sans effort.',
  },
  {
    id: 'literata',
    nom: 'Literata',
    famille: "'Literata Variable', Georgia, ui-serif, serif",
    description: 'Avec empattements, comme un livre : plus classique.',
  },
  {
    id: 'bricolage',
    nom: 'Bricolage Grotesque',
    famille: "'Bricolage Grotesque Variable', ui-sans-serif, system-ui, sans-serif",
    description: 'Caractère affirmé, pensée pour les titres.',
  },
  {
    id: 'figtree',
    nom: 'Figtree',
    famille: "'Figtree Variable', ui-sans-serif, system-ui, sans-serif",
    description: 'Géométrique et chaleureuse, claire en petit corps.',
  },
]

/**
 * Police des titres du thème d'origine (nouvelle interface, étape H.1) : Manrope, servie avec
 * le site. Un thème qui choisit une autre police l'emploie aussi pour les titres.
 */
export const FAMILLE_TITRES_ORIGINE =
  "'Manrope Variable', 'Inter Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

/**
 * La police des titres d'un thème : celle choisie pour les titres ; sans choix (`null`, les
 * thèmes d'avant H.18), la police du texte, avec Manrope à la place d'Inter.
 */
export function familleTitres(texte: IdPolice, titres: IdPolice | null = null): string {
  const id = titres ?? texte
  return id === 'inter' ? FAMILLE_TITRES_ORIGINE : police(id).famille
}

export type IdTaille = 'tres-petite' | 'petite' | 'normale' | 'grande' | 'tres-grande'

export type Taille = {
  id: IdTaille
  /** Libellé sur deux lignes au plus, pour les choix en colonnes (« Très\npetite »). */
  libelle: string
  nom: string
  /** Accordé avec « texte », pour le résumé d'un thème (« texte grand »). */
  adjectif: string
  /** Multiplie toutes les tailles de texte. */
  echelle: number
}

export const TAILLES: readonly Taille[] = [
  {
    id: 'tres-petite',
    libelle: 'Très\npetite',
    nom: 'Très petite',
    adjectif: 'très petit',
    echelle: 0.875,
  },
  { id: 'petite', libelle: 'Petite', nom: 'Petite', adjectif: 'petit', echelle: 0.9375 },
  { id: 'normale', libelle: 'Normale', nom: 'Normale', adjectif: 'normal', echelle: 1 },
  { id: 'grande', libelle: 'Grande', nom: 'Grande', adjectif: 'grand', echelle: 1.125 },
  {
    id: 'tres-grande',
    libelle: 'Très\ngrande',
    nom: 'Très grande',
    adjectif: 'très grand',
    echelle: 1.25,
  },
]

export type IdArrondi = 'carres' | 'nets' | 'doux' | 'ronds' | 'tres-ronds'

export type Arrondi = {
  id: IdArrondi
  libelle: string
  nom: string
  /** Rayons en rem des classes `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-3xl`. */
  rayons: { lg: number; xl: number; '2xl': number; '3xl': number }
}

export const ARRONDIS: readonly Arrondi[] = [
  {
    id: 'carres',
    libelle: 'Carrés',
    nom: 'Carrés',
    rayons: { lg: 0.1875, xl: 0.25, '2xl': 0.375, '3xl': 0.5 },
  },
  {
    id: 'nets',
    libelle: 'Nets',
    nom: 'Nets',
    rayons: { lg: 0.375, xl: 0.5, '2xl': 0.625, '3xl': 0.875 },
  },
  {
    id: 'doux',
    libelle: 'Doux',
    nom: 'Doux',
    rayons: { lg: 0.625, xl: 0.75, '2xl': 0.875, '3xl': 1.25 },
  },
  {
    id: 'ronds',
    libelle: 'Ronds',
    nom: 'Ronds',
    rayons: { lg: 1, xl: 1.375, '2xl': 1.75, '3xl': 2.25 },
  },
  {
    id: 'tres-ronds',
    libelle: 'Très\nronds',
    nom: 'Très ronds',
    rayons: { lg: 1.375, xl: 1.75, '2xl': 2.25, '3xl': 2.75 },
  },
]

/** Les tailles de texte de Tailwind et du projet (`src/index.css`), en rem, à l'échelle 1. */
export const TAILLES_TEXTE: Readonly<Record<string, number>> = {
  micro: 0.625,
  mini: 0.6875,
  xs: 0.75,
  petit: 0.8125,
  sm: 0.875,
  moyen: 0.9375,
  base: 1,
  lg: 1.125,
  xl: 1.25,
  'titre-fiche': 1.375,
  '2xl': 1.5,
  titre: 1.75,
  '3xl': 1.875,
  '4xl': 2.25,
}

/**
 * Sur ordinateur (1024 px et plus), le texte courant passe à 14 px et le texte secondaire à
 * 13 px (étape H.1) ; recopié du bloc `@media (min-width: 1024px)` de `src/index.css`.
 */
export const TAILLES_TEXTE_ORDINATEUR: Readonly<Record<string, number>> = {
  base: 0.875,
  sm: 0.8125,
}

/** Largeur à partir de laquelle valent `TAILLES_TEXTE_ORDINATEUR` (classes `lg:`). */
export const LARGEUR_ORDINATEUR = 1024

// ---------------------------------------------------------------------------
// Thèmes
// ---------------------------------------------------------------------------

export type Theme = {
  id: string
  nom: string
  couleurs: { clair: CouleursBase; sombre: CouleursBase }
  /** Police du texte. */
  police: IdPolice
  /** Police des titres ; `null` : la même que le texte (thèmes d'avant H.18). */
  policeTitres: IdPolice | null
  taille: IdTaille
  arrondi: IdArrondi
}

export const ID_STANDARD = 'standard'

/** Le thème d'origine : toujours là, jamais modifié. */
export const THEME_STANDARD: Theme = {
  id: ID_STANDARD,
  nom: 'Standard',
  couleurs: { clair: COULEURS_ORIGINE.clair, sombre: COULEURS_ORIGINE.sombre },
  police: 'inter',
  policeTitres: null,
  taille: 'normale',
  arrondi: 'doux',
}

export const ID_FORET = 'foret'

/**
 * Le thème Forêt (étape H.18), fourni avec l'application : vert très sombre, crème et vert
 * anis, Bricolage Grotesque pour les titres et Figtree pour le texte, arrondis de 12 px.
 * Le vert anis ne sert qu'en fond (boutons, onglet actif), avec un texte foncé : le texte
 * d'action des cartes prend un vert plus profond (`accent-texte`, voir `couleurs.ts`).
 * Il ne se modifie pas et n'est pas gardé dans le compte : seul son choix l'est.
 */
export const THEME_FORET: Theme = {
  id: ID_FORET,
  nom: 'Forêt',
  couleurs: {
    clair: {
      accent: '#d4f25a',
      fond: '#efeae0',
      surface: '#fffcf6',
      encre: '#0f2e27',
      inverse: '#0f2e27',
    },
    sombre: {
      accent: '#d4f25a',
      fond: '#0a1a16',
      surface: '#12281f',
      encre: '#efeae0',
      inverse: '#1c4036',
    },
  },
  police: 'figtree',
  policeTitres: 'bricolage',
  taille: 'normale',
  arrondi: 'doux',
}

/** Les thèmes fournis avec l'application, dans l'ordre de la liste (jamais modifiés). */
export const THEMES_INTEGRES: readonly Theme[] = [THEME_STANDARD, THEME_FORET]

/** Vrai pour un thème fourni (« Standard », « Forêt ») : il ne se modifie pas. */
export function estThemeIntegre(id: string): boolean {
  return THEMES_INTEGRES.some((t) => t.id === id)
}

/** Ce que le compte garde : le thème choisi et les thèmes créés (« Standard » n'y est pas). */
export type ApparenceCompte = {
  themeChoisi: string
  themes: Theme[]
}

export const APPARENCE_PAR_DEFAUT: ApparenceCompte = { themeChoisi: ID_STANDARD, themes: [] }

export const LONGUEUR_MAX_NOM_THEME = 40
/** Au-delà, la colonne de la base (64 Ko) pourrait déborder. */
export const NOMBRE_MAX_THEMES = 30

export function police(id: IdPolice): Police {
  return POLICES.find((p) => p.id === id) ?? (POLICES[0] as Police)
}

export function taille(id: IdTaille): Taille {
  return TAILLES.find((t) => t.id === id) ?? (TAILLES[2] as Taille)
}

export function arrondi(id: IdArrondi): Arrondi {
  return ARRONDIS.find((a) => a.id === id) ?? (ARRONDIS[2] as Arrondi)
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function lireCouleurs(valeur: unknown, origine: CouleursBase): CouleursBase {
  const objet = estObjet(valeur) ? valeur : {}
  const resultat = { ...origine }
  for (const cle of CLES_COULEURS) {
    const couleur = objet[cle]
    if (estCouleur(couleur)) resultat[cle] = couleur.toLowerCase()
  }
  return resultat
}

function lireParmi<T extends string>(valeur: unknown, ids: readonly T[], defaut: T): T {
  return ids.find((id) => id === valeur) ?? defaut
}

function lirePoliceTitres(valeur: unknown): IdPolice | null {
  return POLICES.find((p) => p.id === valeur)?.id ?? null
}

/** Un thème lu dans la base ; `null` s'il est inutilisable (sans identifiant). */
export function lireTheme(valeur: unknown): Theme | null {
  if (!estObjet(valeur)) return null
  const id = valeur.id
  if (typeof id !== 'string' || id.length === 0 || estThemeIntegre(id)) return null
  const nom =
    typeof valeur.nom === 'string' ? valeur.nom.trim().slice(0, LONGUEUR_MAX_NOM_THEME) : ''
  const couleurs = estObjet(valeur.couleurs) ? valeur.couleurs : {}
  return {
    id,
    nom: nom.length > 0 ? nom : 'Thème sans nom',
    couleurs: {
      clair: lireCouleurs(couleurs.clair, COULEURS_ORIGINE.clair),
      sombre: lireCouleurs(couleurs.sombre, COULEURS_ORIGINE.sombre),
    },
    police: lireParmi(
      valeur.police,
      POLICES.map((p) => p.id),
      'inter',
    ),
    policeTitres: lirePoliceTitres(valeur.police_titres ?? valeur.policeTitres),
    taille: lireParmi(
      valeur.taille,
      TAILLES.map((t) => t.id),
      'normale',
    ),
    arrondi: lireParmi(
      valeur.arrondi,
      ARRONDIS.map((a) => a.id),
      'doux',
    ),
  }
}

/**
 * Les thèmes du compte, depuis la colonne `apparence`. Toute valeur inconnue ou abîmée est
 * remplacée par celle d'origine ; un thème choisi qui n'existe plus ramène à « Standard ».
 */
export function lireApparenceCompte(valeur: unknown): ApparenceCompte {
  if (!estObjet(valeur)) return APPARENCE_PAR_DEFAUT
  const themes: Theme[] = []
  if (Array.isArray(valeur.themes)) {
    for (const element of valeur.themes) {
      const theme = lireTheme(element)
      if (theme !== null && !themes.some((t) => t.id === theme.id)) themes.push(theme)
    }
  }
  const choisi = valeur.theme_choisi
  const themeChoisi =
    typeof choisi === 'string' && (estThemeIntegre(choisi) || themes.some((t) => t.id === choisi))
      ? choisi
      : ID_STANDARD
  return { themeChoisi, themes: themes.slice(0, NOMBRE_MAX_THEMES) }
}

/** Ce qui s'enregistre dans la colonne `apparence`. */
export function versColonne(apparence: ApparenceCompte): {
  theme_choisi: string
  themes: {
    id: string
    nom: string
    couleurs: { clair: CouleursBase; sombre: CouleursBase }
    police: IdPolice
    police_titres: IdPolice | null
    taille: IdTaille
    arrondi: IdArrondi
  }[]
} {
  return {
    theme_choisi: apparence.themeChoisi,
    themes: apparence.themes.map((t) => ({
      id: t.id,
      nom: t.nom,
      couleurs: { clair: { ...t.couleurs.clair }, sombre: { ...t.couleurs.sombre } },
      police: t.police,
      police_titres: t.policeTitres,
      taille: t.taille,
      arrondi: t.arrondi,
    })),
  }
}

/** Les thèmes fournis d'abord (« Standard », « Forêt »), puis les thèmes créés. */
export function tousLesThemes(apparence: ApparenceCompte): Theme[] {
  return [...THEMES_INTEGRES, ...apparence.themes]
}

/** Le thème en service. */
export function themeChoisi(apparence: ApparenceCompte): Theme {
  return (
    THEMES_INTEGRES.find((t) => t.id === apparence.themeChoisi) ??
    apparence.themes.find((t) => t.id === apparence.themeChoisi) ??
    THEME_STANDARD
  )
}

/** Un nouveau thème, aux réglages d'origine. */
export function nouveauTheme(id: string, nom: string): Theme {
  return { ...THEME_STANDARD, id, nom, couleurs: { ...THEME_STANDARD.couleurs } }
}

/** « Mon thème », puis « Mon thème 2 », « Mon thème 3 »… selon les noms déjà pris. */
export function nomLibre(themes: readonly Theme[]): string {
  const pris = new Set(themes.map((t) => t.nom.toLowerCase()))
  if (!pris.has('mon thème')) return 'Mon thème'
  let rang = 2
  while (pris.has(`mon thème ${rang}`)) rang += 1
  return `Mon thème ${rang}`
}

/** Vérifie le nom saisi. Renvoie un message, ou `null` si tout va bien. */
export function validerNomTheme(nom: string): string | null {
  const propre = nom.trim()
  if (propre.length === 0) return 'Donnez un nom au thème.'
  if (propre.length > LONGUEUR_MAX_NOM_THEME) {
    return `Le nom ne peut pas dépasser ${LONGUEUR_MAX_NOM_THEME} caractères.`
  }
  if (propre.toLowerCase() === THEME_STANDARD.nom.toLowerCase()) {
    return '« Standard » est le nom du thème d’origine : choisissez-en un autre.'
  }
  if (propre.toLowerCase() === THEME_FORET.nom.toLowerCase()) {
    return '« Forêt » est le nom d’un thème fourni : choisissez-en un autre.'
  }
  return null
}

/** Ajoute ou remplace un thème du compte. */
export function avecTheme(apparence: ApparenceCompte, theme: Theme): ApparenceCompte {
  const existe = apparence.themes.some((t) => t.id === theme.id)
  return {
    ...apparence,
    themes: existe
      ? apparence.themes.map((t) => (t.id === theme.id ? theme : t))
      : [...apparence.themes, theme],
  }
}

/** Retire un thème du compte ; s'il était choisi, « Standard » reprend la place. */
export function sansTheme(apparence: ApparenceCompte, id: string): ApparenceCompte {
  return {
    themeChoisi: apparence.themeChoisi === id ? ID_STANDARD : apparence.themeChoisi,
    themes: apparence.themes.filter((t) => t.id !== id),
  }
}

/** Deux thèmes disent la même chose (pour savoir si un brouillon a changé). */
export function memesThemes(a: Theme, b: Theme): boolean {
  return (
    a.nom.trim() === b.nom.trim() &&
    a.police === b.police &&
    a.policeTitres === b.policeTitres &&
    a.taille === b.taille &&
    a.arrondi === b.arrondi &&
    memesCouleurs(a.couleurs.clair, b.couleurs.clair) &&
    memesCouleurs(a.couleurs.sombre, b.couleurs.sombre)
  )
}

/** « Lexend · texte grand · arrondis doux » ; « Bricolage Grotesque et Figtree · … » si deux polices. */
export function resumeTheme(theme: Theme): string {
  const titres = theme.policeTitres
  const polices =
    titres !== null && titres !== theme.police
      ? `${police(titres).nom} et ${police(theme.police).nom}`
      : police(theme.police).nom
  return `${polices} · texte ${taille(theme.taille).adjectif} · arrondis ${arrondi(theme.arrondi).nom.toLowerCase()}`
}

// ---------------------------------------------------------------------------
// Traduction en variables CSS
// ---------------------------------------------------------------------------

function arrondir(valeur: number): string {
  return `${Math.round(valeur * 10000) / 10000}rem`
}

/** Police, tailles de texte et arrondis d'un thème, en variables CSS. */
export function variablesFormes(theme: Theme): Record<string, string> {
  const variables: Record<string, string> = {
    '--font-sans': police(theme.police).famille,
    '--font-titre': familleTitres(theme.police, theme.policeTitres),
  }
  const echelle = taille(theme.taille).echelle
  for (const [nom, rem] of Object.entries(TAILLES_TEXTE)) {
    variables[`--text-${nom}`] = arrondir(rem * echelle)
  }
  const rayons = arrondi(theme.arrondi).rayons
  for (const [nom, rem] of Object.entries(rayons)) variables[`--radius-${nom}`] = arrondir(rem)
  return variables
}

/** Les tailles de texte d'un thème sur ordinateur, à son échelle (`TAILLES_TEXTE_ORDINATEUR`). */
export function variablesFormesOrdinateur(theme: Theme): Record<string, string> {
  const echelle = taille(theme.taille).echelle
  const variables: Record<string, string> = {}
  for (const [nom, rem] of Object.entries(TAILLES_TEXTE_ORDINATEUR)) {
    variables[`--text-${nom}`] = arrondir(rem * echelle)
  }
  return variables
}

/** Les couleurs d'un mode, en variables CSS (`--fond`, `--bord-fort`…). */
export function variablesCouleurs(palette: Palette): Record<string, string> {
  const variables: Record<string, string> = {}
  for (const jeton of JETONS) variables[`--${jeton}`] = palette[jeton]
  return variables
}

/**
 * Toutes les variables d'un thème dans un mode : pour un aperçu posé dans la page.
 * `ordinateur` : les tailles de texte de l'ordinateur (14 px pour le texte courant).
 */
export function variablesApercu(
  theme: Theme,
  sombre: boolean,
  ordinateur = false,
): Record<string, string> {
  const base = sombre ? theme.couleurs.sombre : theme.couleurs.clair
  return {
    ...variablesCouleurs(paletteDuMode(base, sombre)),
    ...variablesFormes(theme),
    ...(ordinateur ? variablesFormesOrdinateur(theme) : {}),
  }
}

function bloc(selecteur: string, variables: Record<string, string>): string {
  const lignes = Object.entries(variables).map(([nom, valeur]) => `${nom}:${valeur};`)
  return `${selecteur}{${lignes.join('')}}`
}

/**
 * La feuille de style d'un thème, posée par-dessus `src/index.css`. Vide pour « Standard » :
 * seul ce qui diffère de l'origine est écrit. Le mode sombre suit le réglage de l'appareil
 * (`prefers-color-scheme`), sauf si le mode est imposé (`data-mode` sur `<html>`).
 */
export function feuilleDuTheme(theme: Theme): string {
  const regles: string[] = []
  const formesOrigine =
    theme.police === THEME_STANDARD.police &&
    theme.policeTitres === THEME_STANDARD.policeTitres &&
    theme.taille === THEME_STANDARD.taille &&
    theme.arrondi === THEME_STANDARD.arrondi
  if (!formesOrigine) {
    regles.push(bloc(':root', variablesFormes(theme)))
    regles.push(
      `@media (min-width: ${LARGEUR_ORDINATEUR}px){${bloc(':root', variablesFormesOrdinateur(theme))}}`,
    )
  }
  if (!memesCouleurs(theme.couleurs.clair, COULEURS_ORIGINE.clair)) {
    regles.push(bloc(':root', variablesCouleurs(paletteDuMode(theme.couleurs.clair, false))))
  }
  if (!memesCouleurs(theme.couleurs.sombre, COULEURS_ORIGINE.sombre)) {
    const sombre = variablesCouleurs(paletteDuMode(theme.couleurs.sombre, true))
    regles.push(
      `@media (prefers-color-scheme: dark){${bloc(":root:not([data-mode='clair'])", sombre)}}`,
    )
    regles.push(bloc(":root[data-mode='sombre']", sombre))
  }
  return regles.join('\n')
}
