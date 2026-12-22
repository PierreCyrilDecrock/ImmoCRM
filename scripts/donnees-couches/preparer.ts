/**
 * Prépare les jeux de données supplémentaires de la carte « Données et statistiques ».
 *
 * À lancer À LA MAIN, depuis la racine du dépôt (jamais en CI, jamais par le site) :
 *   node scripts/donnees-couches/preparer.ts --aide
 * Demande Node 22.18 ou plus récent. Ne publie que des agrégats (voir lib.ts).
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { lireCsv, type CollectionEntites } from '../donnees-territoire/lib.ts'
import {
  additionner,
  alleger,
  ecrireParcelles,
  agregerVentes,
  colonneDpe,
  COLONNES_LOGEMENT,
  ecrireJeu,
  indexerUnites,
  indicateursLogement,
  sommesLogement,
  uniteDuPoint,
  ventesDuFichier,
  type FichierJeu,
  type SommesLogement,
} from './lib.ts'

const AIDE = `Prépare public/donnees-couches/<jeu>.json (un fichier léger par jeu de données).

Usage : node scripts/donnees-couches/preparer.ts <jeu> [options]

Jeux :
  dvf        Ventes passées (DVF) : prix médian au m² et nombre de ventes par IRIS et commune.
             --dvf <dossier>   dossier contenant un dossier par année, avec un fichier
                               <code commune>.csv par commune (geo-dvf, files.data.gouv.fr)
  logement   Indicateurs de logement (Insee, base infracommunale « Logement »).
             --logement <fichiers.csv>   onglets IRIS_2023 (et COM_2023_non_irisees), en CSV
  parcelles  Parcelles cadastrales d'une commune (Plan cadastral, Etalab).
             --parcelles <fichier.json>  fichier des parcelles de la commune (GeoJSON, décompressé)
             --commune <code INSEE>      ex. 69149 ; écrit parcelles/<code>.json
             --tolerance <mètres>        défaut : 1
  dpe        Passoires thermiques par commune (agrégats DPE, ADEME).
             --dpe <fichier.csv>

Communs :
  --iris <iris.geojson>        défaut : public/donnees-territoire/iris.geojson
  --communes <communes.geojson> défaut : public/donnees-territoire/communes.geojson
  --sortie <dossier>           défaut : public/donnees-couches
  --millesime <texte>          défaut : selon le jeu (ex. 2023-2025 pour dvf)
`

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    aide: { type: 'boolean' },
    dvf: { type: 'string' },
    logement: { type: 'string' },
    dpe: { type: 'string' },
    parcelles: { type: 'string' },
    commune: { type: 'string' },
    tolerance: { type: 'string', default: '1' },
    iris: { type: 'string', default: 'public/donnees-territoire/iris.geojson' },
    communes: { type: 'string', default: 'public/donnees-territoire/communes.geojson' },
    sortie: { type: 'string', default: 'public/donnees-couches' },
    millesime: { type: 'string' },
  },
})

function lireJson<T>(chemin: string): T {
  return JSON.parse(readFileSync(chemin, 'utf8')) as T
}

function exiger(valeur: string | undefined, option: string): string {
  if (valeur === undefined) throw new Error(`L'option --${option} est obligatoire (voir --aide).`)
  return valeur
}

function ecrire(jeu: FichierJeu): void {
  const sortie = exiger(o.sortie, 'sortie')
  mkdirSync(sortie, { recursive: true })
  const chemin = join(sortie, `${jeu.id}.json`)
  writeFileSync(chemin, ecrireJeu(jeu))
  process.stdout.write(
    `Écrit ${chemin} : ${(statSync(chemin).size / 1000).toFixed(0)} Ko, ` +
      `${Object.keys(jeu.communes).length} communes, ${Object.keys(jeu.iris).length} IRIS.\n`,
  )
}

function preparerDvf(): void {
  const racine = exiger(o.dvf, 'dvf')
  const iris = indexerUnites(lireJson<CollectionEntites>(exiger(o.iris, 'iris')))
  const annees = readdirSync(racine)
    .filter((d) => /^\d{4}$/.test(d))
    .sort()
  if (annees.length === 0) throw new Error(`Aucun dossier d'année dans ${racine}.`)
  const parIris: { type: 'appartement' | 'maison'; prixM2: number; unite: string }[] = []
  const parCommune: typeof parIris = []
  let lues = 0
  let sansIris = 0
  for (const annee of annees) {
    for (const fichier of readdirSync(join(racine, annee)).filter((f) => f.endsWith('.csv'))) {
      const commune = fichier.replace('.csv', '')
      const ventes = ventesDuFichier(lireCsv(readFileSync(join(racine, annee, fichier), 'utf8')))
      for (const v of ventes) {
        lues += 1
        parCommune.push({ type: v.type, prixM2: v.prixM2, unite: commune })
        const code = uniteDuPoint(v.longitude, v.latitude, iris)
        if (code === null) sansIris += 1
        else parIris.push({ type: v.type, prixM2: v.prixM2, unite: code })
      }
    }
  }
  process.stdout.write(
    `${lues} ventes retenues (${sansIris} hors de tout IRIS), ${annees.join(', ')}.\n`,
  )
  const pack = (m: Map<string, [number | null, number | null, number]>) =>
    Object.fromEntries([...m].map(([code, v]) => [code, v as (number | null)[]]))
  ecrire({
    id: 'dvf',
    millesime: o.millesime ?? `${annees[0]}-${annees[annees.length - 1]}`,
    indicateurs: ['prixAppartement', 'prixMaison', 'ventes'],
    communes: pack(agregerVentes(parCommune)),
    iris: pack(agregerVentes(parIris)),
  })
}

function preparerLogement(): void {
  const fichiers = exiger(o.logement, 'logement')
    .split(',')
    .map((f) => f.trim())
    .filter((f) => f !== '')
  const lignes = fichiers.flatMap((f) => lireCsv(readFileSync(f, 'utf8')).lignes)
  const colonne = COLONNES_LOGEMENT.iris
  const parIris = new Map<string, SommesLogement>()
  for (const ligne of lignes) {
    const brut = ligne[colonne]
    if (brut === undefined || brut === '') continue
    const code = brut.length === 5 ? `${brut}0000` : brut
    if (!code.startsWith('69')) continue
    parIris.set(code, sommesLogement(ligne))
  }
  if (parIris.size === 0) {
    throw new Error(`Aucun IRIS du Rhône lu : la colonne « ${colonne} » existe-t-elle ?`)
  }
  const codesIris = new Set(
    lireJson<CollectionEntites>(exiger(o.iris, 'iris')).features.map((e) =>
      String(e.properties.code),
    ),
  )
  const codesCommunes = new Set(
    lireJson<CollectionEntites>(exiger(o.communes, 'communes')).features.map((e) =>
      String(e.properties.code),
    ),
  )
  const iris: Record<string, (number | null)[]> = {}
  const parCommune = new Map<string, SommesLogement[]>()
  for (const code of codesIris) {
    const s = parIris.get(code)
    if (s === undefined) continue
    iris[code] = indicateursLogement(s)
    const commune = code.slice(0, 5)
    parCommune.set(commune, [...(parCommune.get(commune) ?? []), s])
  }
  const communes: Record<string, (number | null)[]> = {}
  for (const code of codesCommunes) {
    const liste = parCommune.get(code)
    if (liste !== undefined) communes[code] = indicateursLogement(additionner(liste))
  }
  ecrire({
    id: 'logement',
    millesime: o.millesime ?? '2023',
    indicateurs: ['vacants', 'maisons', 'ancien', 'stables', 'fioul'],
    communes,
    iris,
  })
}

function preparerParcelles(): void {
  const commune = exiger(o.commune, 'commune')
  if (!/^\d{5}$/.test(commune)) throw new Error('--commune : un code INSEE à 5 chiffres.')
  const tolerance = Number(o.tolerance)
  if (!Number.isFinite(tolerance) || tolerance < 0) throw new Error('--tolerance : des mètres.')
  const couche = alleger(lireJson<CollectionEntites>(exiger(o.parcelles, 'parcelles')), tolerance)
  if (couche.features.length === 0) throw new Error('Aucune parcelle lue.')
  const dossier = join(exiger(o.sortie, 'sortie'), 'parcelles')
  mkdirSync(dossier, { recursive: true })
  const chemin = join(dossier, `${commune}.json`)
  writeFileSync(chemin, ecrireParcelles(couche))
  process.stdout.write(
    `Écrit ${chemin} : ${(statSync(chemin).size / 1000).toFixed(0)} Ko, ${couche.features.length} parcelles.\n`,
  )
  // L'index des communes disponibles, que lit le site pour proposer le choix.
  const communes = lireJson<CollectionEntites>(exiger(o.communes, 'communes'))
  const nom = communes.features.find((e) => String(e.properties.code) === commune)?.properties.nom
  const cheminIndex = join(dossier, 'index.json')
  let existantes: { code: string; nom: string }[] = []
  try {
    existantes = lireJson<{ communes: { code: string; nom: string }[] }>(cheminIndex).communes
  } catch {
    // Pas encore d'index : on le crée.
  }
  const toutes = [
    ...existantes.filter((c) => c.code !== commune),
    { code: commune, nom: typeof nom === 'string' ? nom : commune },
  ].sort((a, b) => a.code.localeCompare(b.code))
  writeFileSync(cheminIndex, `${JSON.stringify({ communes: toutes })}\n`)
}

function preparerDpe(): void {
  const table = lireCsv(readFileSync(exiger(o.dpe, 'dpe'), 'utf8'))
  const cCode = colonneDpe(table, ['code_commune', 'code_insee', 'insee', 'code'])
  const cNb = colonneDpe(table, ['nb_dpe', 'nombre_dpe'])
  const cFg = colonneDpe(table, [
    'pct_passoires_fg',
    'part_fg',
    'part_passoires',
    'pct_fg',
    'part_passoires_fg',
    'taux_fg',
  ])
  const cEfg = colonneDpe(table, [
    'pct_concernes_efg',
    'part_efg',
    'pct_efg',
    'part_e_f_g',
    'taux_efg',
  ])
  const codes = new Set(
    lireJson<CollectionEntites>(exiger(o.communes, 'communes')).features.map((e) =>
      String(e.properties.code),
    ),
  )
  const communes: Record<string, (number | null)[]> = {}
  const nombre = (v: string | undefined) => {
    const n = Number((v ?? '').replace(',', '.'))
    return v === undefined || v === '' || !Number.isFinite(n) ? null : n
  }
  for (const ligne of table.lignes) {
    const code = ligne[cCode] ?? ''
    if (!codes.has(code)) continue
    const nb = nombre(ligne[cNb])
    const fg = nombre(ligne[cFg])
    const efg = nombre(ligne[cEfg])
    communes[code] = [
      fg === null ? null : Math.round(fg),
      efg === null ? null : Math.round(efg),
      nb,
    ]
  }
  ecrire({
    id: 'dpe',
    millesime: o.millesime ?? '2026',
    indicateurs: ['passoires', 'efg', 'nbDpe'],
    communes,
    iris: {},
  })
}

try {
  if (o.aide === true || positionals.length === 0) {
    process.stdout.write(AIDE)
  } else if (positionals[0] === 'dvf') preparerDvf()
  else if (positionals[0] === 'logement') preparerLogement()
  else if (positionals[0] === 'dpe') preparerDpe()
  else if (positionals[0] === 'parcelles') preparerParcelles()
  else throw new Error(`Jeu inconnu : ${positionals[0]} (voir --aide).`)
} catch (erreur) {
  process.stderr.write(`Erreur : ${erreur instanceof Error ? erreur.message : String(erreur)}\n`)
  process.exitCode = 1
}
