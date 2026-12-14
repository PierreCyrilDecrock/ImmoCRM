import { useEffect, useState } from 'react'
import type { Filtre } from '../../lib/donnees'
import { useListePaginee, type LecteurPage, type ListePaginee } from '../../lib/liste-paginee'
import { exigerSupabase } from '../../lib/supabase'
import { chercherBiens, TAILLE_PAGE_BIENS, type Bien } from './biens'
import { conditionsBiens, type FiltresBiens } from './filtres'
import { compterMandatsActifs } from '../mandats/mandats'

/**
 * Lit une page de 50 biens à partir du rang `debut`, pour la recherche décrite par `cle`
 * (celle de `useListeBiens`). Sert aussi à la fiche pour trouver le bien suivant.
 */
export const lirePageBiens: LecteurPage<Bien> = (cle, debut, compter) => {
  const [conditions, archives] = JSON.parse(cle) as [Filtre<'biens'>[], boolean]
  return chercherBiens(exigerSupabase(), { conditions, archives, debut, compter })
}

/**
 * Liste des biens à défilement progressif : 50 fiches à la fois, cherchées, filtrées et
 * triées par la base. Change de recherche ou de filtre : la liste repart du début.
 */
export function useListeBiens(filtres: FiltresBiens, archives: boolean): ListePaginee<Bien> {
  return useListePaginee(
    JSON.stringify([conditionsBiens(filtres), archives]),
    lirePageBiens,
    TAILLE_PAGE_BIENS,
  )
}

/** Les compteurs des onglets Biens et Mandats ; `null` tant qu'ils ne sont pas lus. */
export type CompteursBiens = { biens: number | null; mandats: number | null }

/**
 * Compte les biens en cours et les mandats actifs (onglets de la page Biens et mandats,
 * étape H.9) : deux petites lectures comptées, une fois par visite de la page. Si l'une
 * échoue, son onglet s'affiche sans nombre.
 */
export function useCompteursBiens(): CompteursBiens {
  const [compteurs, setCompteurs] = useState<CompteursBiens>({ biens: null, mandats: null })
  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void chercherBiens(client, { taille: 1, compter: true }).then((resultat) => {
      if (actif && resultat.ok && resultat.donnees.total !== null) {
        const biens = resultat.donnees.total
        setCompteurs((actuels) => ({ ...actuels, biens }))
      }
    })
    void compterMandatsActifs(client).then((resultat) => {
      if (actif && resultat.ok) {
        const mandats = resultat.donnees
        setCompteurs((actuels) => ({ ...actuels, mandats }))
      }
    })
    return () => {
      actif = false
    }
  }, [])
  return compteurs
}
