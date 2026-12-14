import { useState } from 'react'
import type { ListePaginee } from '../lib/liste-paginee'
import { libelleSuivants, pageAffichee } from './pagination'

/** Les deux formes de la pagination (maquettes a00 et c01). */
export type FormePagination = 'suivants' | 'pages'

export type PaginationListe<L> = {
  forme: FormePagination
  /** Les lignes à montrer, prises dans celles lues par `useListePaginee`. */
  lignes: L[]
  /** « 1 à 8 sur 248 » (forme `pages`), le bouton « Afficher les 10 suivants » (forme `suivants`). */
  libelle: string | null
  aPrecedente: boolean
  aSuivante: boolean
  precedente: () => void
  suivante: () => void
  /** La base lit la suite. */
  enCours: boolean
  erreur: string | null
}

/**
 * Branche une pagination sur une liste lue par `useListePaginee` : choisit les lignes à
 * montrer et lit la suite à la base quand il le faut. Repart du début quand la recherche
 * change (`liste.cle`). `feminin` : « Afficher les 10 suivantes ».
 */
export function usePaginationListe<L extends { id: string }>(
  liste: ListePaginee<L>,
  taille: number,
  forme: FormePagination,
  feminin = false,
): PaginationListe<L> {
  // L'état est rangé avec la recherche à laquelle il répond : une autre recherche repart à 0.
  const [etat, setEtat] = useState<{ cle: string | null; rang: number }>({
    cle: liste.cle,
    rang: 0,
  })
  const rang = etat.cle === liste.cle ? etat.rang : 0
  const lecture = { lues: liste.lignes.length, total: liste.total, resteALire: liste.resteALire }
  const changer = (nouveau: number) => setEtat({ cle: liste.cle, rang: Math.max(0, nouveau) })
  const commun = {
    forme,
    enCours: liste.suiteEnCours,
    erreur: liste.erreurSuite,
  }

  if (forme === 'pages') {
    const page = pageAffichee(rang, taille, lecture)
    return {
      ...commun,
      lignes: liste.lignes.slice(page.debut, page.debut + taille),
      libelle: liste.chargement ? null : page.libelle,
      aPrecedente: page.aPrecedente,
      aSuivante: page.aSuivante,
      precedente: () => changer(page.debut - taille),
      suivante: () => {
        if (page.lireJusqua !== null) liste.chargerJusqua(page.lireJusqua)
        changer(page.debut + taille)
      },
    }
  }

  // Forme « suivants » : `rang` compte les pages ajoutées sous la première.
  const montrees = Math.min(liste.lignes.length, (rang + 1) * taille)
  const libelle = liste.chargement ? null : libelleSuivants(montrees, taille, lecture, feminin)
  return {
    ...commun,
    lignes: liste.lignes.slice(0, montrees),
    libelle,
    aPrecedente: false,
    aSuivante: libelle !== null,
    precedente: () => {},
    suivante: () => {
      const voulues = (rang + 2) * taille
      if (voulues > liste.lignes.length && liste.resteALire) liste.chargerJusqua(voulues - 1)
      changer(rang + 1)
    },
  }
}
