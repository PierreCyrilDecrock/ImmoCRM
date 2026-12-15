import { describe, expect, it } from 'vitest'
import { validerAutomatisations } from '../automatisations/regles'
import { REGLAGES_PAR_DEFAUT } from './reglages'
import { reglagesGeneraux, versSaisieGenerale } from './reglages-generaux'

describe('onglet Général', () => {
  it('montre les valeurs conseillées sur un compte neuf', () => {
    expect(versSaisieGenerale(REGLAGES_PAR_DEFAUT)).toEqual({
      nom: '',
      mention: '',
      marge: '5',
      mois: '36',
    })
  })

  it('reporte la marge saisie dans la règle de rapprochement, sans toucher aux autres', () => {
    const saisie = { ...versSaisieGenerale(REGLAGES_PAR_DEFAUT), marge: '10', mois: '24' }
    const { automatisations, mois } = reglagesGeneraux(REGLAGES_PAR_DEFAUT, saisie)
    expect(automatisations.rapprochement.delais.marge).toBe(10)
    expect(automatisations.rapprochement.delais.jours).toBe(
      REGLAGES_PAR_DEFAUT.automatisations.rapprochement.delais.jours,
    )
    expect(automatisations.acte_signe).toEqual(REGLAGES_PAR_DEFAUT.automatisations.acte_signe)
    expect(mois).toBe(24)
  })

  it('refuse une marge vide ou hors limites', () => {
    for (const marge of ['', '45', '-1']) {
      const saisie = { ...versSaisieGenerale(REGLAGES_PAR_DEFAUT), marge }
      const { automatisations } = reglagesGeneraux(REGLAGES_PAR_DEFAUT, saisie)
      expect(validerAutomatisations(automatisations).rapprochement?.marge).toBeDefined()
    }
  })
})
