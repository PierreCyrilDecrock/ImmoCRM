import { useEffect, useRef, type ReactNode } from 'react'
import EtatChargement from '../../components/EtatChargement'
import Message from '../../components/Message'
import Pagination from '../../components/Pagination'
import { usePaginationListe } from '../../components/pagination-liste'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { exigerSupabase } from '../../lib/supabase'
import type { Tranche, Vue } from './echeances'
import ListeTaches from './ListeTaches'
import { lirePageTaches, TAILLE_PAGE_TACHES, type TacheAffichee } from './taches'

/** Les lignes montrées d'abord, puis « Afficher les 10 suivantes » (règle 1 des maquettes). */
export const TAILLE_AFFICHEE_TACHES = 10

/** Lit une page de la vue ou de la tranche décrite par la clé (source, jour, relecture). */
const lirePage: LecteurPage<TacheAffichee> = (cle, debut, compter) => {
  const [source, aujourdhui] = JSON.parse(cle) as [Vue | Tranche, string, number]
  return lirePageTaches(exigerSupabase(), { vue: source, aujourdhui, debut, compter })
}

type Props = {
  /** Ce que montre le bloc : un onglet de la liste, ou une rubrique d'« À faire ». */
  source: Vue | Tranche
  aujourdhui: string
  /** Change quand la page demande une relecture (après un geste ou un ajout). */
  version: number
  /** L'onglet affiché, pour l'écriture des lignes (le jour qui ne se répète pas). */
  vue: Vue
  /**
   * L'en-tête de la carte (« En retard · 3, la plus ancienne en tête ») ; il reçoit le total
   * et les lignes lues. Absent : une carte sans en-tête.
   */
  enTete?: (total: number | null, lignes: readonly TacheAffichee[]) => ReactNode
  /** Identifiant de la carte (ancre de `?vue=aujourdhui`). */
  id?: string
  /** Une fois lu, le bloc est amené en haut de l'écran (une seule fois). */
  defiler?: boolean
  /** Sans tâche : ce qui s'affiche ; `null` : le bloc disparaît. */
  vide: ReactNode
  onChangement: () => void
}

/**
 * Une liste de tâches de Tâches et agenda (étape H.6) dans sa carte : lue page par page par
 * la base, montrée dix par dix avec « Afficher les 10 suivantes » (aucun défilement
 * intérieur), avec les gestes de chaque ligne. Sert aux rubriques « En retard » et
 * « Aujourd'hui » de l'onglet « À faire », et aux autres onglets.
 */
export default function BlocTaches({
  source,
  aujourdhui,
  version,
  vue,
  enTete,
  id,
  defiler = false,
  vide,
  onChangement,
}: Props) {
  const liste = useListePaginee(
    JSON.stringify([source, aujourdhui, version]),
    lirePage,
    TAILLE_PAGE_TACHES,
  )
  const pagination = usePaginationListe(liste, TAILLE_AFFICHEE_TACHES, 'suivants', true)
  const carte = useRef<HTMLElement>(null)
  const aDefiler = useRef(defiler)
  const pret = !liste.chargement && liste.lignes.length > 0

  useEffect(() => {
    if (!aDefiler.current || !pret) return
    aDefiler.current = false
    carte.current?.scrollIntoView({ block: 'start' })
  }, [pret])

  if (liste.chargement) return <EtatChargement libelle="Lecture des tâches…" />
  if (liste.erreur !== null) {
    return <Message genre="erreur">Les tâches n'ont pas pu être lues. {liste.erreur}</Message>
  }
  if (liste.lignes.length === 0) return <>{vide}</>

  return (
    <div className={`flex flex-col gap-3 ${liste.rafraichissement ? 'opacity-60' : ''}`}>
      <section
        ref={carte}
        id={id}
        aria-labelledby={id !== undefined && enTete !== undefined ? `${id}-titre` : undefined}
        className="scroll-mt-4 overflow-hidden rounded-2xl bg-surface ring-1 ring-bord"
      >
        {enTete !== undefined && (
          <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-b border-bord py-1.5 pr-2 pl-4 md:pl-5">
            {enTete(liste.total, liste.lignes)}
          </div>
        )}
        <div className="px-1 md:px-2">
          <ListeTaches
            taches={pagination.lignes}
            aujourdhui={aujourdhui}
            vue={vue}
            actionsVisibles
            onChangement={onChangement}
          />
        </div>
      </section>
      <Pagination pagination={pagination} quoi="les tâches" />
    </div>
  )
}
