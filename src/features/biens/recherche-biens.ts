import { useEffect, useState } from 'react'
import { useValeurDifferee } from '../../lib/differer'
import { exigerSupabase } from '../../lib/supabase'
import { chercherBiens, type Bien } from './biens'
import { conditionsBiens, FILTRES_BIENS_VIDES, termesAdresse } from './filtres'

export type EtatRechercheBiens =
  | { phase: 'vide' }
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; biens: Bien[]; total: number }

type Reponse = { cle: string; etat: EtatRechercheBiens }

/**
 * Recherche de biens par un morceau d'adresse, au fil de la frappe (choix d'un bien, recherche
 * ⌘K). Bornée à `taille` fiches, lues par la base (`chercherBiens`) : chaque mot doit figurer
 * dans l'adresse, sans accent ni majuscule. Attend la fin de la frappe et ignore les réponses
 * arrivées trop tard. `actif` à faux : rien n'est cherché (la saisie est un téléphone).
 */
export function useRechercheBiens(
  saisie: string,
  options: { taille?: number; actif?: boolean } = {},
): EtatRechercheBiens {
  const { taille = 6, actif = true } = options
  const cle = actif ? termesAdresse(saisie).join(' ') : ''
  const cleDifferee = useValeurDifferee(cle)
  const [reponse, setReponse] = useState<Reponse | null>(null)

  useEffect(() => {
    if (cleDifferee === '') return
    let enCours = true
    void chercherBiens(exigerSupabase(), {
      conditions: conditionsBiens({ ...FILTRES_BIENS_VIDES, recherche: cleDifferee }),
      taille,
      compter: true,
    }).then((resultat) => {
      if (!enCours) return
      setReponse({
        cle: cleDifferee,
        etat: resultat.ok
          ? {
              phase: 'pret',
              biens: resultat.donnees.lignes,
              total: resultat.donnees.total ?? resultat.donnees.lignes.length,
            }
          : { phase: 'erreur', message: resultat.erreur.message },
      })
    })
    return () => {
      enCours = false
    }
  }, [cleDifferee, taille])

  if (cle === '') return { phase: 'vide' }
  if (reponse === null || reponse.cle !== cle) return { phase: 'chargement' }
  return reponse.etat
}
