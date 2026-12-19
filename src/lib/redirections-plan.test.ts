import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { adresseRedirigee } from './redirections'

/**
 * Étape H.19 : le plan des adresses de `docs/nouvelle-interface.md` est la référence. Ce test
 * lit son tableau « Pages de l'application » et vérifie, ligne par ligne, que la fonction de
 * correspondance mène chaque ancienne adresse à la nouvelle (avec ses paramètres).
 */

const PLAN = readFileSync(new URL('../../docs/nouvelle-interface.md', import.meta.url), 'utf8')

type LignePlan = { ancienne: string; nouvelle: string; redirection: string }

/** Les lignes du tableau « Pages de l'application, une fois connecté ». */
function lignesDuPlan(): LignePlan[] {
  const debut = PLAN.indexOf("### Pages de l'application, une fois connecté")
  const fin = PLAN.indexOf('Adresses nouvelles, sans ancienne page')
  expect(debut).toBeGreaterThan(-1)
  expect(fin).toBeGreaterThan(debut)
  const lignes: LignePlan[] = []
  for (const texte of PLAN.slice(debut, fin).split('\n')) {
    if (!texte.startsWith('| `')) continue
    const cellules = texte.split('|').map((c) => c.trim())
    // ['', ancienne, page, nouvelle, écran, redirection, '']
    const [, ancienne = '', , nouvelle = '', , redirection = ''] = cellules
    lignes.push({ ancienne, nouvelle, redirection })
  }
  return lignes
}

/** Remplace les paramètres de chemin (`:id`, `:cle`) par des valeurs d'essai. */
function avecValeurs(chemin: string): string {
  return chemin.replace(/:[A-Za-z]+/g, 'X7')
}

/** Le premier morceau « entre accents graves » d'une cellule, sans les « ` ». */
function premierCode(cellule: string): string {
  return /`([^`]+)`/.exec(cellule)?.[1] ?? ''
}

describe('plan des adresses de docs/nouvelle-interface.md', () => {
  const lignes = lignesDuPlan()
  const aRediriger = lignes.filter((l) => l.redirection.includes('→'))
  const inchangees = lignes.filter((l) => l.redirection === 'Aucune')

  it('décrit les routes de l’ancienne application (44 lignes)', () => {
    expect(lignes.length).toBe(44)
  })

  it('mène chaque redirection à une vraie route de src/App.tsx', () => {
    const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8')
    const routes = [...app.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1] ?? '')
    const motifs = routes
      .filter((r) => r !== '*')
      .map((r) => new RegExp(`^${r.replace(/:[A-Za-z]+/g, '[^/]+')}$`))
    for (const l of aRediriger) {
      const vers = avecValeurs(premierCode(l.redirection.split('→')[1] ?? '')).split('?')[0] ?? ''
      expect(
        motifs.some((m) => m.test(vers)),
        `${l.ancienne} → ${vers}`,
      ).toBe(true)
    }
  })

  it('compte les redirections à poser', () => {
    expect(aRediriger.length).toBeGreaterThanOrEqual(30)
    expect(aRediriger.length + inchangees.length).toBeLessThanOrEqual(lignes.length)
  })

  it.each(aRediriger.map((l) => [l.ancienne, l.redirection] as const))(
    'redirige %s (%s)',
    (ancienne, redirection) => {
      // « `/plus/x` → `/y` (avec `?periode=`) » : le premier et le deuxième code.
      const [gauche = '', droite = ''] = redirection.split('→')
      const de = avecValeurs(premierCode(gauche))
      const vers = avecValeurs(premierCode(droite))
      expect(de, ancienne).not.toBe('')
      expect(vers, ancienne).not.toBe('')
      // Sans paramètre : le chemin attendu est exact.
      expect(adresseRedirigee(de.split('?')[0] ?? de)).toBe(vers)
      // Avec les paramètres que le plan annonce gardés : ils suivent.
      for (const p of ['periode', 'annee', 'vue', 'champ', 'onglet']) {
        if (!redirection.includes(`?${p}=`) || vers.includes('?')) continue
        const sortie = adresseRedirigee(de.split('?')[0] ?? de, `?${p}=essai`)
        expect(sortie, `${ancienne} garde ?${p}=`).toContain(`${p}=essai`)
      }
    },
  )

  it.each(inchangees.map((l) => [l.ancienne] as const))('laisse %s à sa place', (ancienne) => {
    const chemin = avecValeurs(premierCode(ancienne))
    expect(adresseRedirigee(chemin)).toBeNull()
  })

  it('ne laisse aucune ligne sans règle', () => {
    for (const l of lignes) {
      const decidee =
        l.redirection === 'Aucune' ||
        l.redirection.includes('→') ||
        /Toute adresse/.test(l.redirection)
      expect(decidee, l.ancienne).toBe(true)
    }
  })

  it('mène toute adresse inconnue à Aujourd’hui (aucune redirection : la route de secours)', () => {
    expect(adresseRedirigee('/plus/nimporte-quoi')).toBeNull()
    expect(adresseRedirigee('/pipelines/rien/3')).toBeNull()
  })

  it('les nouvelles adresses ne sont plus redirigées une seconde fois', () => {
    for (const l of aRediriger) {
      const vers = avecValeurs(premierCode(l.redirection.split('→')[1] ?? '')).split('?')[0] ?? ''
      if (vers === '/mandats' || vers === '') continue
      expect(adresseRedirigee(vers), vers).toBeNull()
    }
  })
})
