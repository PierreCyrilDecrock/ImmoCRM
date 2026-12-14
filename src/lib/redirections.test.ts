import { describe, expect, it } from 'vitest'
import { adresseRedirigee } from './redirections'

describe('adresseRedirigee', () => {
  it('laisse les adresses qui n’ont pas changé', () => {
    for (const chemin of [
      '/',
      '/contacts',
      '/contacts/12',
      '/biens/3/modifier',
      '/taches',
      '/projets',
      '/ventes/4',
      '/journal',
      '/plusieurs',
      '/plus-tard',
    ]) {
      expect(adresseRedirigee(chemin)).toBeNull()
    }
  })

  it('mène chaque page de l’ancienne page Plus à sa nouvelle adresse', () => {
    const attendu: Record<string, string> = {
      '/plus': '/',
      '/plus/journal': '/journal',
      '/plus/tableau-de-bord': '/tableau-de-bord',
      '/plus/tableau-de-bord/vendeurs-sans-compte-rendu':
        '/tableau-de-bord/vendeurs-sans-compte-rendu',
      '/plus/tableau-de-bord/attente-acte': '/tableau-de-bord/attente-acte',
      '/plus/revue': '/revue',
      '/plus/revue/passees': '/revue/passees',
      '/plus/objectifs': '/objectifs',
      '/plus/activite': '/formation',
      '/plus/fiches-inactives': '/fiches-inactives',
      '/plus/finances': '/finances',
      '/plus/prospection': '/carte',
      '/plus/prospection/carte': '/carte',
      '/plus/prospection/zones': '/zones',
      '/plus/prospection/zones/z1': '/zones/z1',
      '/plus/prospection/campagnes': '/campagnes',
      '/plus/prospection/campagnes/c1': '/campagnes/c1',
      '/plus/prospection/campagnes/c1/terrain': '/campagnes/c1/terrain',
      '/plus/prospection/pige': '/pige',
      '/plus/prospection/pige/a1': '/pige/a1',
      '/plus/mandats': '/biens?vue=mandats',
      '/plus/mandats/m1': '/mandats/m1',
      '/plus/mandats/m1/compte-rendu': '/mandats/m1/compte-rendu',
      '/plus/reglages': '/reglages',
      '/plus/reglages/automatisations': '/reglages/automatisations',
      '/plus/reglages/modeles': '/reglages/modeles',
      '/plus/apparence': '/reglages/apparence',
      '/plus/apparence/themes/nouveau': '/reglages/apparence/themes/nouveau',
      '/plus/apparence/themes/t1': '/reglages/apparence/themes/t1',
      '/plus/composants': '/composants',
    }
    for (const [ancienne, nouvelle] of Object.entries(attendu)) {
      expect(adresseRedirigee(ancienne), ancienne).toBe(nouvelle)
    }
  })

  it('mène les pipelines aux projets et aux ventes', () => {
    expect(adresseRedirigee('/pipelines')).toBe('/projets')
    expect(adresseRedirigee('/pipelines/vendeurs/P3')).toBe('/projets/vendeurs/P3')
    expect(adresseRedirigee('/pipelines/acquereurs/A4')).toBe('/projets/acquereurs/A4')
    expect(adresseRedirigee('/pipelines/transactions/V2')).toBe('/ventes/V2')
    expect(adresseRedirigee('/pipelines/transactions')).toBe('/ventes')
  })

  it('mène /mandats à la vue Mandats de Biens', () => {
    expect(adresseRedirigee('/mandats')).toBe('/biens?vue=mandats')
    expect(adresseRedirigee('/mandats/')).toBe('/biens?vue=mandats')
  })

  it('garde les paramètres de l’ancienne adresse', () => {
    expect(adresseRedirigee('/plus/tableau-de-bord', '?periode=6m')).toBe(
      '/tableau-de-bord?periode=6m',
    )
    expect(adresseRedirigee('/plus/tableau-de-bord/attente-acte', 'periode=12m')).toBe(
      '/tableau-de-bord/attente-acte?periode=12m',
    )
    expect(adresseRedirigee('/plus/finances', '?vue=trajets&annee=2026')).toBe(
      '/finances?vue=trajets&annee=2026',
    )
    expect(adresseRedirigee('/plus/activite', '?annee=2025')).toBe('/formation?annee=2025')
    expect(adresseRedirigee('/plus/reglages', '?champ=mention_agent')).toBe(
      '/reglages?champ=mention_agent',
    )
    expect(adresseRedirigee('/pipelines/vendeurs/P3', '?onglet=details')).toBe(
      '/projets/vendeurs/P3?onglet=details',
    )
  })

  it('impose la vue Mandats sans perdre les autres paramètres', () => {
    expect(adresseRedirigee('/plus/mandats', '?vue=biens&tri=fin')).toBe(
      '/biens?vue=mandats&tri=fin',
    )
  })

  it('ignore le « / » final', () => {
    expect(adresseRedirigee('/plus/journal/')).toBe('/journal')
    expect(adresseRedirigee('/plus/')).toBe('/')
  })

  it('ne connaît pas les anciennes adresses inventées', () => {
    expect(adresseRedirigee('/plus/inconnue')).toBeNull()
    expect(adresseRedirigee('/plus/revues')).toBeNull()
    expect(adresseRedirigee('/pipelines/autre/1')).toBeNull()
  })
})

describe('liens de l’agenda du téléphone', () => {
  it('gardent leur adresse : biens, contacts, tâches ne redirigent pas', () => {
    expect(adresseRedirigee('/biens/b1')).toBeNull()
    expect(adresseRedirigee('/contacts/c1')).toBeNull()
    expect(adresseRedirigee('/taches')).toBeNull()
  })
})
