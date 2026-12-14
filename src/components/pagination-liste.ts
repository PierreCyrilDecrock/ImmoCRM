import { useEffect, useState } from 'react'
import type { ListePaginee } from '../lib/liste-paginee'
import { libelleSuivants, pageAffichee, type EtatLecture } from './pagination'

/** Rang qui suit la dernière ligne de la page commençant à `debut`, total compris. */
function finAttendue(debut: number, taille: number, lecture: EtatLecture): number {
  return lecture.total === null ? debut + taille : Math.min(debut + taille, lecture.total)
}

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
 * Pour la forme `pages`, la page peut être tenue par la page qui l'affiche (gardée dans
 * l'adresse, étape H.7) : `debut` est le rang de sa première ligne, `changer` le reçoit. La
 * page qui la tient la ramène au début quand la recherche change.
 */
export type ControlePagination = { debut: number; changer: (debut: number) => void }

/**
 * Branche une pagination sur une liste lue par `useListePaginee` : choisit les lignes à
 * montrer et lit la suite à la base quand il le faut. Repart du début quand la recherche
 * change (`liste.cle`). `feminin` : « Afficher les 10 suivantes ». `controle` : la page est
 * tenue ailleurs (forme `pages`) ; une page pas encore lue (retour d'une fiche sur la page 3)
 * est lue d'un coup, jusqu'à sa dernière ligne.
 */
export function usePaginationListe<L extends { id: string }>(
  liste: ListePaginee<L>,
  taille: number,
  forme: FormePagination,
  feminin = false,
  controle?: ControlePagination,
): PaginationListe<L> {
  // L'état est rangé avec la recherche à laquelle il répond : une autre recherche repart à 0.
  const [etat, setEtat] = useState<{ cle: string | null; rang: number }>({
    cle: liste.cle,
    rang: 0,
  })
  const rang =
    controle !== undefined && forme === 'pages'
      ? controle.debut
      : etat.cle === liste.cle
        ? etat.rang
        : 0
  const lecture = { lues: liste.lignes.length, total: liste.total, resteALire: liste.resteALire }
  const changer = (nouveau: number) => {
    if (controle !== undefined && forme === 'pages') controle.changer(Math.max(0, nouveau))
    else setEtat({ cle: liste.cle, rang: Math.max(0, nouveau) })
  }
  const commun = {
    forme,
    enCours: liste.suiteEnCours,
    erreur: liste.erreurSuite,
  }
  const page = pageAffichee(rang, taille, lecture)
  // La page voulue n'est pas encore lue en entier : on la lit (une lecture, 1 000 lignes au
  // plus ; au-delà, la suivante part quand la première est arrivée).
  const manque =
    forme === 'pages' && liste.resteALire && lecture.lues < finAttendue(page.debut, taille, lecture)
      ? finAttendue(page.debut, taille, lecture) - 1
      : null
  const { suiteEnCours, erreurSuite, chargerJusqua } = liste
  useEffect(() => {
    if (manque !== null && !suiteEnCours && erreurSuite === null) chargerJusqua(manque)
  }, [manque, suiteEnCours, erreurSuite, chargerJusqua])

  if (forme === 'pages') {
    return {
      ...commun,
      enCours: commun.enCours || manque !== null,
      lignes: manque !== null ? [] : liste.lignes.slice(page.debut, page.debut + taille),
      libelle: liste.chargement || manque !== null ? null : page.libelle,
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
