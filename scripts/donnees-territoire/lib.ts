/**
 * Les parties pures du script qui prépare les données de la couche des découpages (étape I.6) :
 * lecture d'un fichier CSV, simplification des contours, jointure des chiffres par code IRIS.
 * Aucune lecture de fichier ici : le script `preparer.ts` s'en charge.
 */

export type Position = [number, number]
export type Geometrie =
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] }

export type Entite = {
  type: 'Feature'
  properties: Record<string, unknown>
  geometry: Geometrie
}

export type CollectionEntites = { type: 'FeatureCollection'; features: Entite[] }

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

export type TableCsv = { colonnes: string[]; lignes: Record<string, string>[] }

/** Le séparateur le plus fréquent de la première ligne : point-virgule (INSEE) ou virgule. */
export function detecterSeparateur(premiereLigne: string): string {
  const points = (premiereLigne.match(/;/g) ?? []).length
  const virgules = (premiereLigne.match(/,/g) ?? []).length
  return points >= virgules ? ';' : ','
}

/** Lit un CSV (guillemets, séparateur détecté, BOM et fins de ligne Windows admis). */
export function lireCsv(texte: string): TableCsv {
  const brut = texte.replace(/^\uFEFF/, '')
  const separateur = detecterSeparateur(brut.split(/\r?\n/, 1)[0] ?? '')
  const lignes: string[][] = []
  let champ = ''
  let ligne: string[] = []
  let entreGuillemets = false
  for (let i = 0; i < brut.length; i += 1) {
    const c = brut[i] as string
    if (entreGuillemets) {
      if (c === '"' && brut[i + 1] === '"') {
        champ += '"'
        i += 1
      } else if (c === '"') entreGuillemets = false
      else champ += c
    } else if (c === '"') entreGuillemets = true
    else if (c === separateur) {
      ligne.push(champ)
      champ = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && brut[i + 1] === '\n') i += 1
      ligne.push(champ)
      champ = ''
      if (ligne.some((v) => v !== '')) lignes.push(ligne)
      ligne = []
    } else champ += c
  }
  ligne.push(champ)
  if (ligne.some((v) => v !== '')) lignes.push(ligne)
  const entete = lignes.shift() ?? []
  const colonnes = entete.map((c) => c.trim())
  return {
    colonnes,
    lignes: lignes.map((valeurs) =>
      Object.fromEntries(colonnes.map((nom, i) => [nom, (valeurs[i] ?? '').trim()])),
    ),
  }
}

/** Un nombre du CSV de l'INSEE (virgule décimale admise) ; `null` s'il manque ou est secret (« ns »). */
export function lireNombre(valeur: string | undefined): number | null {
  if (valeur === undefined || valeur.trim() === '') return null
  const nombre = Number(valeur.trim().replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(nombre) ? nombre : null
}

// ---------------------------------------------------------------------------
// Chiffres par IRIS
// ---------------------------------------------------------------------------

export type ColonnesInsee = {
  iris: string
  population: string
  residencesPrincipales: string
  proprietaires: string
}

/**
 * Les colonnes des bases infracommunales du recensement 2023 (classeurs « Population en 2023 »
 * et « Logement en 2023 », onglet IRIS_2023, relues le 20/12/2026). Elles portent des libellés,
 * pas des codes courts ; à relire pour un autre millésime.
 */
export const COLONNES_INSEE_2023: ColonnesInsee = {
  iris: 'Code géographique',
  population: 'Population (princ)',
  residencesPrincipales: 'Résid principales (princ)',
  proprietaires: 'Résid princ occupées Propriétaires (princ)',
}

/** Rassemble des tables de mêmes colonnes (onglet des IRIS et onglet des communes non irisées). */
export function reunirTables(tables: readonly TableCsv[]): TableCsv {
  const premiere = tables[0]
  if (premiere === undefined) return { colonnes: [], lignes: [] }
  return { colonnes: premiere.colonnes, lignes: tables.flatMap((t) => t.lignes) }
}

/**
 * Le code d'un IRIS : 9 caractères. Une commune non irisée porte son code de commune à 5
 * caractères dans l'onglet des communes non irisées ; son IRIS unique finit par 0000.
 */
export function codeIris(code: string): string {
  return code.length === 5 ? `${code}0000` : code
}

export type ChiffresIris = {
  habitants: number | null
  residencesPrincipales: number | null
  proprietaires: number | null
}

/** Une colonne attendue est-elle bien dans le fichier ? Sinon, un message qui liste celles qui y sont. */
export function verifierColonnes(table: TableCsv, attendues: readonly string[], fichier: string) {
  const absentes = attendues.filter((c) => !table.colonnes.includes(c))
  if (absentes.length > 0) {
    throw new Error(
      `Colonne(s) introuvable(s) dans ${fichier} : ${absentes.join(', ')}. ` +
        `Colonnes présentes : ${table.colonnes.slice(0, 40).join(', ')}` +
        `${table.colonnes.length > 40 ? ', …' : ''}. ` +
        'Indiquez les bons noms avec les options --col-… (voir --aide).',
    )
  }
}

/** Joint la table de population et celle du logement par code IRIS. */
export function chiffresParIris(
  population: TableCsv,
  logement: TableCsv,
  colonnes: ColonnesInsee,
): Map<string, ChiffresIris> {
  verifierColonnes(population, [colonnes.iris, colonnes.population], 'le fichier de population')
  verifierColonnes(
    logement,
    [colonnes.iris, colonnes.residencesPrincipales, colonnes.proprietaires],
    'le fichier de logement',
  )
  const chiffres = new Map<string, ChiffresIris>()
  const obtenir = (code: string): ChiffresIris => {
    let ligne = chiffres.get(code)
    if (ligne === undefined) {
      ligne = { habitants: null, residencesPrincipales: null, proprietaires: null }
      chiffres.set(code, ligne)
    }
    return ligne
  }
  for (const ligne of population.lignes) {
    const code = ligne[colonnes.iris]
    if (code === undefined || code === '') continue
    obtenir(codeIris(code)).habitants = lireNombre(ligne[colonnes.population])
  }
  for (const ligne of logement.lignes) {
    const code = ligne[colonnes.iris]
    if (code === undefined || code === '') continue
    const cible = obtenir(codeIris(code))
    cible.residencesPrincipales = lireNombre(ligne[colonnes.residencesPrincipales])
    cible.proprietaires = lireNombre(ligne[colonnes.proprietaires])
  }
  return chiffres
}

/** La part de propriétaires, en %, arrondie à l'entier ; `null` sans résidence principale connue. */
export function partProprietaires(
  proprietaires: number | null,
  residencesPrincipales: number | null,
): number | null {
  if (proprietaires === null || residencesPrincipales === null || residencesPrincipales <= 0) {
    return null
  }
  return Math.round((100 * proprietaires) / residencesPrincipales)
}

/** Un IRIS (9 caractères) appartient à la commune de ses 5 premiers caractères. */
export function communeDeIris(codeIris: string): string {
  return codeIris.slice(0, 5)
}

/** Les chiffres d'une commune : somme de ses IRIS ; `null` si un IRIS n'a pas son chiffre. */
export function chiffresParCommune(
  parIris: ReadonlyMap<string, ChiffresIris>,
): Map<string, ChiffresIris> {
  const communes = new Map<string, ChiffresIris>()
  const incomplets = new Set<string>()
  for (const [code, ligne] of parIris) {
    const commune = communeDeIris(code)
    const somme = communes.get(commune) ?? {
      habitants: 0,
      residencesPrincipales: 0,
      proprietaires: 0,
    }
    for (const cle of ['habitants', 'residencesPrincipales', 'proprietaires'] as const) {
      if (ligne[cle] === null) incomplets.add(`${commune}/${cle}`)
      else somme[cle] = (somme[cle] ?? 0) + ligne[cle]
    }
    communes.set(commune, somme)
  }
  for (const [commune, somme] of communes) {
    for (const cle of ['habitants', 'residencesPrincipales', 'proprietaires'] as const) {
      if (incomplets.has(`${commune}/${cle}`)) somme[cle] = null
    }
  }
  return communes
}

/** `code → [habitants arrondis, part de propriétaires en %]`, ce que lit le site. */
export function tableDesChiffres(
  chiffres: ReadonlyMap<string, ChiffresIris>,
  codesRetenus: ReadonlySet<string>,
): Record<string, [number | null, number | null]> {
  const table: Record<string, [number | null, number | null]> = {}
  for (const code of [...codesRetenus].sort()) {
    const ligne = chiffres.get(code)
    if (ligne === undefined) continue
    table[code] = [
      ligne.habitants === null ? null : Math.round(ligne.habitants),
      partProprietaires(ligne.proprietaires, ligne.residencesPrincipales),
    ]
  }
  return table
}

// ---------------------------------------------------------------------------
// Contours
// ---------------------------------------------------------------------------

/** Trouve la propriété d'une entité parmi des noms possibles, sans tenir compte de la casse. */
export function trouverPropriete(
  proprietes: Record<string, unknown>,
  candidats: readonly string[],
): string | null {
  const cles = Object.keys(proprietes)
  for (const candidat of candidats) {
    const trouvee = cles.find((c) => c.toLowerCase() === candidat.toLowerCase())
    if (trouvee !== undefined) {
      const valeur = proprietes[trouvee]
      if (typeof valeur === 'string' || typeof valeur === 'number') return String(valeur).trim()
    }
  }
  return null
}

const METRES_PAR_DEGRE = 111_320

/** Distance d'un point à un segment, en mètres (projection locale, assez juste sur quelques km). */
function distanceSegment(p: Position, a: Position, b: Position, cosLat: number): number {
  const x = (p[0] - a[0]) * cosLat * METRES_PAR_DEGRE
  const y = (p[1] - a[1]) * METRES_PAR_DEGRE
  const dx = (b[0] - a[0]) * cosLat * METRES_PAR_DEGRE
  const dy = (b[1] - a[1]) * METRES_PAR_DEGRE
  const carre = dx * dx + dy * dy
  if (carre === 0) return Math.hypot(x, y)
  const t = Math.max(0, Math.min(1, (x * dx + y * dy) / carre))
  return Math.hypot(x - t * dx, y - t * dy)
}

/** Douglas-Peucker sur un anneau fermé, tolérance en mètres. Garde au moins 4 positions ou rien. */
export function simplifierAnneau(anneau: readonly Position[], toleranceMetres: number): Position[] {
  if (anneau.length <= 4) return anneau.map((p) => [p[0], p[1]])
  const latitude = anneau.reduce((s, p) => s + p[1], 0) / anneau.length
  const cosLat = Math.cos((latitude * Math.PI) / 180)
  // L'anneau est coupé en deux à son point le plus éloigné du départ : chaque moitié est
  // simplifiée, ce qui évite de perdre la forme quand départ et arrivée sont confondus.
  const garde = new Array<boolean>(anneau.length).fill(false)
  garde[0] = true
  garde[anneau.length - 1] = true
  let milieu = 1
  let loin = -1
  for (let i = 1; i < anneau.length - 1; i += 1) {
    const d = distanceSegment(
      anneau[i] as Position,
      anneau[0] as Position,
      anneau[0] as Position,
      cosLat,
    )
    if (d > loin) {
      loin = d
      milieu = i
    }
  }
  garde[milieu] = true
  const pile: [number, number][] = [
    [0, milieu],
    [milieu, anneau.length - 1],
  ]
  while (pile.length > 0) {
    const [debut, fin] = pile.pop() as [number, number]
    let maximum = -1
    let indice = -1
    for (let i = debut + 1; i < fin; i += 1) {
      const d = distanceSegment(
        anneau[i] as Position,
        anneau[debut] as Position,
        anneau[fin] as Position,
        cosLat,
      )
      if (d > maximum) {
        maximum = d
        indice = i
      }
    }
    if (indice !== -1 && maximum > toleranceMetres) {
      garde[indice] = true
      pile.push([debut, indice], [indice, fin])
    }
  }
  const resultat = anneau.filter((_, i) => garde[i]).map((p): Position => [p[0], p[1]])
  return resultat.length >= 4 ? resultat : anneau.map((p): Position => [p[0], p[1]])
}

const arrondirCoordonnee = (v: number) => Math.round(v * 1e5) / 1e5

/** Simplifie une géométrie (tolérance en mètres) et arrondit ses coordonnées à 5 décimales (~1 m). */
export function simplifierGeometrie(
  geometrie: Geometrie,
  toleranceMetres: number,
): Geometrie | null {
  const traiterPolygone = (polygone: Position[][]): Position[][] | null => {
    const anneaux: Position[][] = []
    for (const anneau of polygone) {
      const simple = simplifierAnneau(anneau, toleranceMetres).map((p): Position => [
        arrondirCoordonnee(p[0]),
        arrondirCoordonnee(p[1]),
      ])
      // Un trou réduit à rien disparaît ; un contour extérieur réduit à rien fait disparaître l'entité.
      if (simple.length < 4) {
        if (anneaux.length === 0) return null
        continue
      }
      anneaux.push(simple)
    }
    return anneaux.length > 0 ? anneaux : null
  }
  if (geometrie.type === 'Polygon') {
    const polygone = traiterPolygone(geometrie.coordinates)
    return polygone === null ? null : { type: 'Polygon', coordinates: polygone }
  }
  const polygones = geometrie.coordinates
    .map(traiterPolygone)
    .filter((p): p is Position[][] => p !== null)
  return polygones.length === 0 ? null : { type: 'MultiPolygon', coordinates: polygones }
}

export type NomsPropriete = {
  code: readonly string[]
  nom: readonly string[]
  commune?: readonly string[]
}

/** Un fichier de contours devient une couche : code, nom, contour simplifié, rien d'autre. */
export function construireCouche(
  entrees: unknown,
  noms: NomsPropriete,
  toleranceMetres: number,
  retenir: (code: string, proprietes: Record<string, unknown>) => boolean = () => true,
): CollectionEntites {
  const fichier = entrees as { features?: unknown }
  if (!Array.isArray(fichier.features))
    throw new Error("Ce n'est pas un fichier GeoJSON de contours.")
  const entites: Entite[] = []
  for (const brut of fichier.features as Entite[]) {
    const proprietes = brut?.properties
    if (proprietes === undefined || proprietes === null || brut.geometry === null) continue
    const code = trouverPropriete(proprietes, noms.code)
    if (code === null || !retenir(code, proprietes)) continue
    if (brut.geometry.type !== 'Polygon' && brut.geometry.type !== 'MultiPolygon') continue
    const geometrie = simplifierGeometrie(brut.geometry, toleranceMetres)
    if (geometrie === null) continue
    const sortie: Record<string, unknown> = {
      code,
      nom: trouverPropriete(proprietes, noms.nom) ?? code,
    }
    const commune = noms.commune === undefined ? null : trouverPropriete(proprietes, noms.commune)
    if (commune !== null) sortie.commune = commune
    entites.push({ type: 'Feature', properties: sortie, geometry: geometrie })
  }
  entites.sort((a, b) => String(a.properties.code).localeCompare(String(b.properties.code)))
  return { type: 'FeatureCollection', features: entites }
}

/** Les contours écrits en une ligne par entité : lisibles dans un diff, sans espace inutile. */
export function ecrireCouche(couche: CollectionEntites): string {
  const lignes = couche.features.map((e) => JSON.stringify(e))
  return `{"type":"FeatureCollection","features":[\n${lignes.join(',\n')}\n]}\n`
}

// ---------------------------------------------------------------------------
// LISEZ-MOI et mention
// ---------------------------------------------------------------------------

export type ParametresLisezMoi = {
  millesime: string
  dateTelechargement: string
  couches: readonly ('communes' | 'quartiers' | 'iris')[]
  tailles: Readonly<Record<string, number>>
  toleranceMetres: number
  sourceQuartiers: string | null
}

/** La mention affichée dans l'attribution de la carte. */
export function mentionCarte(p: Pick<ParametresLisezMoi, 'millesime' | 'sourceQuartiers'>): string {
  const quartiers = p.sourceQuartiers === null ? '' : `, ${p.sourceQuartiers}`
  return (
    `Contours : Métropole de Lyon (Licence Ouverte 2.0)${quartiers} · ` +
    `Chiffres : Insee, recensement de la population ${p.millesime}, base infracommunale ` +
    '(calculs ImmoCRM, estimations)'
  )
}

function koOuMo(octets: number): string {
  return octets >= 1_000_000
    ? `${(octets / 1_000_000).toFixed(1).replace('.', ',')} Mo`
    : `${Math.max(1, Math.round(octets / 1000))} Ko`
}

/** Le texte de `public/donnees-territoire/LISEZ-MOI.md`, écrit par le script à chaque préparation. */
export function redigerLisezMoi(p: ParametresLisezMoi): string {
  const lignesTailles = Object.entries(p.tailles)
    .map(([fichier, octets]) => `| \`${fichier}\` | ${koOuMo(octets)} |`)
    .join('\n')
  const total = Object.values(p.tailles).reduce((s, n) => s + n, 0)
  const tableauTailles =
    lignesTailles === ''
      ? 'Les tailles seront écrites ici par le script (budget : moins de 5 Mo au total).'
      : `| Fichier | Taille |\n| --- | --- |\n${lignesTailles}\n| **Total** | **${koOuMo(total)}** |`
  const quartiers =
    p.sourceQuartiers === null
      ? '- **Quartiers** : aucun fichier (aucune source de quartiers choisie). Le sélecteur de la carte ne propose alors que Communes et IRIS.'
      : `- **Quartiers** : ${p.sourceQuartiers}.`
  return `# Données de la couche des découpages

Ces fichiers sont affichés **comme un fond de carte** (communes, quartiers, IRIS). Ils sont **préparés à la main** par \`scripts/donnees-territoire/preparer.ts\` ; ils ne sont jamais produits par la CI ni au chargement du site. **Ils ne contiennent aucune donnée personnelle et rien qui vienne des fiches d'ImmoCRM.** Une zone dessinée ne dépend pas de ces découpages : ils ne sont écrits nulle part en base.

## Sources et licences

- **Contours des communes et des IRIS** : Métropole de Lyon, service WFS de data.grandlyon.com, couches « Contours IRIS Grande Echelle de la Métropole de Lyon » (\`ter_territoire.teriris_ge_latest\`) et « Communes de la Métropole de Lyon et ses alentours (à partir de 2024) » (\`adr_voie_lieu.adrcommunes_2024\`, communes de la Métropole seulement, Lyon remplacée par ses neuf arrondissements). Licence : **Licence Ouverte / Open Licence version 2.0** (Etalab), d'après les fiches de ces jeux sur data.gouv.fr relues le 20/12/2026. La redistribution et l'adaptation sont permises, à condition de citer la source et la date de mise à jour.
${quartiers}
- **Population et part de propriétaires** : Insee, recensement de la population ${p.millesime}, base infracommunale, « Population en ${p.millesime} » et « Logement en ${p.millesime} » (classeurs xlsx, onglets des IRIS et des communes non irisées, géographie au 1er janvier 2025, mis en ligne le 15/10/2026). **Aucune licence n'est nommée sur ces fiches** ; les conditions générales de réutilisation de l'Insee demandent de citer la source et la date de mise à jour et de ne pas altérer les données. Pour cette raison, **le fichier brut de l'Insee n'est pas copié** : seuls deux chiffres calculés par IRIS (habitants, part de propriétaires) et leur somme par commune sont publiés. Ce sont des chiffres du recensement, non modifiés, regroupés par nous.

## Ce que contient ce dossier

${tableauTailles}

Chaque fichier ne se charge que quand la couche correspondante est choisie sur la carte (et le fichier des IRIS à l'ouverture de la fiche d'une zone, pour estimer ses habitants).

- \`communes.geojson\`, \`iris.geojson\` (et \`quartiers.geojson\` s'il existe) : contours simplifiés ; propriétés \`code\`, \`nom\` (et \`commune\` pour un IRIS).
- \`chiffres.json\` : \`code → [habitants, part des résidences principales occupées par leur propriétaire en %]\`, pour les IRIS et les communes. Un chiffre absent (secret statistique) est \`null\`.
- \`index.json\` : les couches disponibles, le millésime et la mention affichée sur la carte.

## Millésime et dates

- Recensement : **${p.millesime}**, géographie des IRIS au 1er janvier 2025.
- Fichiers téléchargés le **${p.dateTelechargement}**.
- Pour la date de dernière mise à jour de chaque jeu, voir sa fiche sur data.gouv.fr et sur insee.fr (à reporter ici à chaque préparation).

## Transformations

1. Les contours sont **simplifiés** (algorithme de Douglas-Peucker, tolérance ${p.toleranceMetres} m) et leurs coordonnées arrondies à 5 décimales (environ 1 m).
2. Seules les propriétés \`code\`, \`nom\` et \`commune\` sont gardées.
3. Les chiffres sont joints par **code IRIS** ; ceux d'une commune sont la **somme** de ses IRIS (part de propriétaires = propriétaires ÷ résidences principales de tous ses IRIS).
4. Les habitants et la part de propriétaires sont arrondis à l'entier (l'Insee les diffuse avec des décimales).

## Mention à afficher

La carte affiche, dans son attribution : « ${mentionCarte(p)} ».
Les estimations d'ImmoCRM (habitants d'une zone, nombre de biens dans une unité) sont signalées comme **estimées** et sont les nôtres, pas celles de l'Insee.

## Refaire la préparation

Voir \`scripts/donnees-territoire/LISEZ-MOI.md\`.
`
}
