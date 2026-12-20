/**
 * Prépare les données de la couche des découpages (étape I.6).
 *
 * À lancer À LA MAIN, depuis la racine du dépôt (jamais en CI, jamais par le site) :
 *   node scripts/donnees-territoire/preparer.ts --aide
 * Demande Node 22.18 ou plus récent (il lit le TypeScript directement).
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import {
  chiffresParCommune,
  chiffresParIris,
  COLONNES_INSEE_2023,
  construireCouche,
  ecrireCouche,
  lireCsv,
  reunirTables,
  mentionCarte,
  redigerLisezMoi,
  tableDesChiffres,
  type NomsPropriete,
} from './lib.ts'

const AIDE = `Prépare public/donnees-territoire/ à partir des fichiers téléchargés.

Fichiers à fournir (téléchargés à la main, voir scripts/donnees-territoire/LISEZ-MOI.md) :
  --communes <fichier.geojson>   contours des communes
  --iris <fichier.geojson>       contours des IRIS
  --population <fichier.csv>     base infracommunale INSEE, population (onglet IRIS_2023 en CSV ;
                                 plusieurs fichiers séparés par des virgules : ajouter l'onglet
                                 COM_2023_non_irisees pour les communes non découpées en IRIS)
  --logement <fichier.csv>       idem, pour le logement
Facultatifs :
  --quartiers <fichier.geojson>  contours des quartiers (sans lui, pas de couche Quartiers)
  --source-quartiers <texte>     mention de la source des quartiers (obligatoire avec --quartiers)
  --sortie <dossier>             défaut : public/donnees-territoire
  --millesime <année>            défaut : 2023
  --telechargement <jj/mm/aaaa>  date de téléchargement, pour le LISEZ-MOI (défaut : aujourd'hui)
  --tolerance <mètres>           simplification des contours (défaut : 5)
  --filtre-communes <prop>=<val> ne garde que les communes dont cette propriété vaut <val>
                                 (Métropole de Lyon : communegl=true)
  --exclure-communes <codes>     codes de commune à écarter, séparés par des virgules
                                 (Lyon 69123, doublon de ses neuf arrondissements)
Noms des colonnes de l'INSEE (défauts du recensement 2023 ; à relire dans la documentation) :
  --col-iris "Code géographique"  --col-pop "Population (princ)"
  --col-rp "Résid principales (princ)"  --col-prop "Résid princ occupées Propriétaires (princ)"
Noms des propriétés des contours (liste séparée par des virgules, la première trouvée sert) :
  --prop-code-iris, --prop-nom-iris, --prop-commune-iris, --prop-code-commune, --prop-nom-commune,
  --prop-code-quartier, --prop-nom-quartier
`

const { values: o } = parseArgs({
  options: {
    aide: { type: 'boolean' },
    communes: { type: 'string' },
    iris: { type: 'string' },
    quartiers: { type: 'string' },
    'source-quartiers': { type: 'string' },
    population: { type: 'string' },
    logement: { type: 'string' },
    sortie: { type: 'string', default: 'public/donnees-territoire' },
    millesime: { type: 'string', default: '2023' },
    telechargement: { type: 'string' },
    tolerance: { type: 'string', default: '5' },
    'filtre-communes': { type: 'string' },
    'exclure-communes': { type: 'string' },
    'col-iris': { type: 'string', default: COLONNES_INSEE_2023.iris },
    'col-pop': { type: 'string', default: COLONNES_INSEE_2023.population },
    'col-rp': { type: 'string', default: COLONNES_INSEE_2023.residencesPrincipales },
    'col-prop': { type: 'string', default: COLONNES_INSEE_2023.proprietaires },
    'prop-code-iris': { type: 'string', default: 'code_iris,codeiris,iris,insee_iris,cod_iris' },
    'prop-nom-iris': { type: 'string', default: 'nom_iris,nomiris,libelle,nom' },
    'prop-commune-iris': { type: 'string', default: 'nom_com,commune,nom_commune,libcom' },
    'prop-code-commune': { type: 'string', default: 'insee,code_insee,insee_com,codgeo,code' },
    'prop-nom-commune': { type: 'string', default: 'nom,nom_com,libelle,libgeo' },
    'prop-code-quartier': { type: 'string', default: 'code,id,code_quartier' },
    'prop-nom-quartier': { type: 'string', default: 'nom,nom_quartier,libelle' },
  },
})

function liste(valeur: string | undefined): string[] {
  return (valeur ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v !== '')
}

function exiger(valeur: string | undefined, option: string): string {
  if (valeur === undefined) throw new Error(`L'option --${option} est obligatoire (voir --aide).`)
  return valeur
}

function lireTables(fichiers: string) {
  return reunirTables(liste(fichiers).map((f) => lireCsv(readFileSync(f, 'utf8'))))
}

function lireJson(chemin: string): unknown {
  return JSON.parse(readFileSync(chemin, 'utf8')) as unknown
}

function principal() {
  if (o.aide === true) {
    process.stdout.write(AIDE)
    return
  }
  const tolerance = Number(o.tolerance)
  if (!Number.isFinite(tolerance) || tolerance < 0)
    throw new Error('--tolerance : un nombre de mètres.')
  if (o.quartiers !== undefined && o['source-quartiers'] === undefined) {
    throw new Error('--source-quartiers est obligatoire avec --quartiers (mention de la source).')
  }
  const sortie = exiger(o.sortie, 'sortie')

  // 1. Chiffres : INSEE, par code IRIS.
  const parIris = chiffresParIris(
    lireTables(exiger(o.population, 'population')),
    lireTables(exiger(o.logement, 'logement')),
    {
      iris: o['col-iris'] as string,
      population: o['col-pop'] as string,
      residencesPrincipales: o['col-rp'] as string,
      proprietaires: o['col-prop'] as string,
    },
  )
  const parCommune = chiffresParCommune(parIris)

  // 2. Contours.
  const nomsCommune: NomsPropriete = {
    code: liste(o['prop-code-commune']),
    nom: liste(o['prop-nom-commune']),
  }
  const nomsIris: NomsPropriete = {
    code: liste(o['prop-code-iris']),
    nom: liste(o['prop-nom-iris']),
    commune: liste(o['prop-commune-iris']),
  }
  const [propFiltre, valeurFiltre] = (o['filtre-communes'] ?? '').split('=')
  const exclues = new Set(liste(o['exclure-communes']))
  const communes = construireCouche(
    lireJson(exiger(o.communes, 'communes')),
    nomsCommune,
    tolerance,
    (code, proprietes) => {
      if (exclues.has(code)) return false
      if (propFiltre === undefined || propFiltre === '' || valeurFiltre === undefined) return true
      const cle = Object.keys(proprietes).find((c) => c.toLowerCase() === propFiltre.toLowerCase())
      return (
        cle !== undefined && String(proprietes[cle]).toLowerCase() === valeurFiltre.toLowerCase()
      )
    },
  )
  const iris = construireCouche(lireJson(exiger(o.iris, 'iris')), nomsIris, tolerance)
  if (communes.features.length === 0 || iris.features.length === 0) {
    throw new Error(
      'Aucune unité lue dans les contours : vérifiez les options --prop-code-… (noms des propriétés du fichier).',
    )
  }
  const couches: ('communes' | 'quartiers' | 'iris')[] = ['communes']
  const fichiers: Record<string, string> = {
    'communes.geojson': ecrireCouche(communes),
    'iris.geojson': ecrireCouche(iris),
  }
  if (o.quartiers !== undefined) {
    const quartiers = construireCouche(
      lireJson(o.quartiers),
      { code: liste(o['prop-code-quartier']), nom: liste(o['prop-nom-quartier']) },
      tolerance,
    )
    if (quartiers.features.length === 0)
      throw new Error('Aucun quartier lu : vérifiez --prop-code-quartier.')
    fichiers['quartiers.geojson'] = ecrireCouche(quartiers)
    couches.push('quartiers')
  }
  couches.push('iris')

  const codesIris = new Set(iris.features.map((e) => String(e.properties.code)))
  const codesCommunes = new Set(communes.features.map((e) => String(e.properties.code)))
  const sansChiffre = [...codesIris].filter((c) => !parIris.has(c))
  const chiffres = {
    millesime: o.millesime,
    communes: tableDesChiffres(parCommune, codesCommunes),
    iris: tableDesChiffres(parIris, codesIris),
  }
  fichiers['chiffres.json'] = `${JSON.stringify(chiffres)}\n`

  const aujourdhui = new Date().toLocaleDateString('fr-FR')
  const millesime = o.millesime as string
  const sourceQuartiers = o['source-quartiers'] ?? null
  const index = {
    couches,
    millesime,
    mention: mentionCarte({ millesime, sourceQuartiers }),
  }
  fichiers['index.json'] = `${JSON.stringify(index)}\n`

  mkdirSync(sortie, { recursive: true })
  const tailles: Record<string, number> = {}
  for (const [nom, contenu] of Object.entries(fichiers)) {
    writeFileSync(join(sortie, nom), contenu)
    tailles[nom] = statSync(join(sortie, nom)).size
  }
  writeFileSync(
    join(sortie, 'LISEZ-MOI.md'),
    redigerLisezMoi({
      millesime,
      dateTelechargement: o.telechargement ?? aujourdhui,
      couches,
      tailles,
      toleranceMetres: tolerance,
      sourceQuartiers,
    }),
  )

  process.stdout.write(`Écrit dans ${sortie} :\n`)
  for (const [nom, octets] of Object.entries(tailles)) {
    process.stdout.write(`  ${nom.padEnd(20)} ${(octets / 1000).toFixed(0).padStart(6)} Ko\n`)
  }
  const total = Object.values(tailles).reduce((s, n) => s + n, 0)
  process.stdout.write(`  ${'Total'.padEnd(20)} ${(total / 1000).toFixed(0).padStart(6)} Ko\n`)
  process.stdout.write(
    `${communes.features.length} communes, ${iris.features.length} IRIS` +
      `${couches.includes('quartiers') ? ', quartiers inclus' : ', pas de quartiers'}.\n`,
  )
  if (sansChiffre.length > 0) {
    process.stdout.write(
      `Attention : ${sansChiffre.length} IRIS sans chiffres INSEE (ex. ${sansChiffre.slice(0, 3).join(', ')}) : ` +
        'vérifiez que les contours et la base INSEE sont de la même géographie.\n',
    )
  }
  if (total > 5_000_000) {
    process.stdout.write(
      'Attention : plus de 5 Mo au total. Préparez un département à la fois ou augmentez --tolerance.\n',
    )
  }
}

try {
  principal()
} catch (erreur) {
  process.stderr.write(`Erreur : ${erreur instanceof Error ? erreur.message : String(erreur)}\n`)
  process.exitCode = 1
}
