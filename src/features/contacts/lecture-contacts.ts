import { useEffect, useRef, useState } from 'react'
import type { Filtre } from '../../lib/donnees'
import { useListePaginee, type LecteurPage, type ListePaginee } from '../../lib/liste-paginee'
import { exigerSupabase } from '../../lib/supabase'
import { chercherContacts, TAILLE_PAGE_CONTACTS, type Contact } from './contacts'
import {
  conditionsContacts,
  type FiltresContacts,
  type TriContacts,
  type VueContacts,
} from './filtres'
import { lireDerniersEchanges, MAX_PAR_LECTURE } from './jamais-contactes'
import { indexDesLettres, indexDesLignes, LETTRES, type EntreeIndex } from './liste-contacts'

export type ListeContacts = ListePaginee<Contact> & { contacts: Contact[] }

/**
 * Lit une page de 50 contacts à partir du rang `debut`, pour la recherche décrite par `cle`
 * (celle de `useListeContacts`). Sert aussi à la fiche pour trouver le contact suivant.
 */
export const lirePageContacts: LecteurPage<Contact> = (cle, debut, compter, taille) => {
  // Le tri est le troisième élément depuis l'étape H.7 ; une clé plus ancienne n'en a pas.
  const [conditions, archives, tri] = JSON.parse(cle) as [
    Filtre<'contacts'>[],
    boolean,
    TriContacts | undefined,
  ]
  return chercherContacts(exigerSupabase(), { conditions, archives, debut, compter, taille, tri })
}

/**
 * Liste des contacts lue 50 fiches à la fois, cherchées, filtrées et triées par la base.
 * Change de recherche, de filtre, d'onglet ou d'ordre : la liste repart du début.
 */
export function useListeContacts(
  filtres: FiltresContacts,
  vue: VueContacts,
  tri: TriContacts,
): ListeContacts {
  const { lignes, ...liste } = useListePaginee(
    JSON.stringify([conditionsContacts(filtres, vue), vue === 'archives', tri]),
    lirePageContacts,
    TAILLE_PAGE_CONTACTS,
  )
  return { ...liste, lignes, contacts: lignes }
}

/**
 * L'index des lettres de la liste alphabétique (téléphone et tablette ; `actif`). Liste toute
 * lue : les lettres viennent des lignes, sans lecture. Sinon, une lecture comptée par lettre
 * (« combien de noms à partir de M ? »), une fois par recherche : on sait ainsi quelles
 * lettres existent et à quel rang commence chacune, avant d'avoir lu ses noms. `null` tant
 * que la réponse manque, ou si une lecture échoue (les lettres de la liste restent).
 */
export function useIndexLettres(options: {
  actif: boolean
  archives: boolean
  total: number | null
  /** La liste est toute lue. */
  complete: boolean
  contacts: readonly Contact[]
}): EntreeIndex[] | null {
  const { actif, archives, total, complete, contacts } = options
  const [lu, setLu] = useState<{ cle: string; entrees: EntreeIndex[] | null } | null>(null)
  const cle = JSON.stringify([archives, total])
  const lire = actif && !complete && total !== null

  useEffect(() => {
    if (!lire || total === null) return
    let actuel = true
    const client = exigerSupabase()
    void Promise.all(
      LETTRES.map((lettre) =>
        chercherContacts(client, {
          conditions: [{ colonne: 'nom_tri', genre: 'min', valeur: lettre.toLowerCase() }],
          archives,
          taille: 1,
          compter: true,
        }),
      ),
    ).then((resultats) => {
      if (!actuel) return
      const rangs = new Map<string, number>()
      for (const [rang, resultat] of resultats.entries()) {
        const lettre = LETTRES[rang]
        if (!resultat.ok || resultat.donnees.total === null || lettre === undefined) {
          setLu({ cle, entrees: null })
          return
        }
        rangs.set(lettre, total - resultat.donnees.total)
      }
      setLu({ cle, entrees: indexDesLettres(total, rangs) })
    })
    return () => {
      actuel = false
    }
  }, [lire, cle, archives, total])

  if (!actif) return null
  if (complete) return indexDesLignes(contacts)
  return lu !== null && lu.cle === cle ? lu.entrees : null
}

/**
 * Liste des contacts : la date du dernier échange de chaque fiche affichée, lue au journal
 * (`null` : jamais contactée). Une lecture par page de la liste ; une fiche n'est redemandée
 * que si elle a changé (un échange consigné la met à jour). Une lecture en échec ne dit rien
 * (la fiche reste sans réponse) : la ligne n'affiche alors pas le dernier échange.
 */
export function useDerniersEchanges(
  contacts: readonly Contact[],
): ReadonlyMap<string, string | null> {
  const [connus, setConnus] = useState<ReadonlyMap<string, string | null>>(() => new Map())
  // Versions de fiche déjà demandées (réponse reçue, en attente ou en échec).
  const demandees = useRef(new Set<string>())
  const versions = contacts.map((contact) => `${contact.id}@${contact.updated_at}`).join(',')

  useEffect(() => {
    const nouvelles = versions
      .split(',')
      .filter((version) => version !== '' && !demandees.current.has(version))
    for (const version of nouvelles) demandees.current.add(version)
    // Par paquets : aller d'un coup à une lettre peut ajouter des centaines de fiches.
    for (let debut = 0; debut < nouvelles.length; debut += MAX_PAR_LECTURE) {
      const ids = nouvelles
        .slice(debut, debut + MAX_PAR_LECTURE)
        .map((version) => version.slice(0, version.indexOf('@')))
      // Pas d'abandon si la liste s'allonge entre-temps : la réponse vaut toujours.
      void lireDerniersEchanges(exigerSupabase(), ids).then((resultat) => {
        if (resultat.ok) setConnus((avant) => new Map([...avant, ...resultat.donnees]))
      })
    }
  }, [versions])

  return connus
}
