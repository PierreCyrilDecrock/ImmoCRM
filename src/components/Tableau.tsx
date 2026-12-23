import { useRef, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useListeAnimee } from './liste-animee'
import Icone from './Icone'
import { classesCellule, repartirColonnes, type ColonneTableau } from './tableau'

export type ColonneAffichee<L> = ColonneTableau & {
  /** Le contenu de la cellule pour une ligne. */
  rendu: (ligne: L) => ReactNode
}

type Props<L extends { id: string }> = {
  /** Ce que contient le tableau, lu par les lecteurs d'écran (« Liste des contacts »). */
  libelle: string
  colonnes: readonly ColonneAffichee<L>[]
  lignes: readonly L[]
  /** L'adresse ouverte par une ligne : toute la ligne se clique. */
  versLigne?: (ligne: L) => string
  /**
   * Ce que la navigation vers la fiche range dans l'historique (`location.state`) : le
   * parcours de la liste, le titre de la fiche (`etatAvecTitre`).
   */
  etatLigne?: (ligne: L) => unknown
  /** Ce qui s'affiche sans aucune ligne (un `EtatVide`). */
  vide?: ReactNode
  /** À la tablette : marges et texte réduits, pour un tableau aux colonnes chargées. */
  serreTablette?: boolean
}

/**
 * Tableau de la nouvelle interface (maquettes c01, b02, p04, étape H.1). Dès 768 px : des
 * en-têtes, des lignes de 60 px au moins, toute la ligne cliquable quand elle mène à une
 * fiche (le lien est dans la première cellule, pour le clavier et les lecteurs d'écran) ; des
 * colonnes peuvent se masquer à la tablette. Au téléphone, il devient une liste : une carte
 * par ligne, la première colonne en titre, les autres en sous-titre (`telephone`). Sans
 * logique métier : la page donne les colonnes et les lignes.
 */
export default function Tableau<L extends { id: string }>({
  libelle,
  colonnes,
  lignes,
  versLigne,
  etatLigne,
  vide,
  serreTablette = false,
}: Props<L>) {
  const naviguer = useNavigate()
  const telephone = useRef<HTMLUListElement>(null)
  const tableau = useRef<HTMLTableElement>(null)
  useListeAnimee(telephone, `${libelle} (téléphone)`)
  useListeAnimee(tableau, libelle)
  if (lignes.length === 0 && vide !== undefined) return <>{vide}</>
  const { titre, detail, fin } = repartirColonnes(colonnes)
  const entete = serreTablette ? 'max-lg:px-2 max-lg:tracking-normal' : ''
  const cellule = serreTablette ? 'max-lg:px-2 max-lg:text-sm' : ''

  return (
    <div className="overflow-hidden rounded-2xl bg-surface ring-1 ring-bord">
      {/* Téléphone : une carte par ligne. */}
      <ul ref={telephone} aria-label={libelle} className="divide-y divide-bord md:hidden">
        {lignes.map((ligne) => {
          const contenu = (
            <>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold break-words text-encre">
                  {titre.map((c) => (
                    <span key={c.cle}>{c.rendu(ligne)}</span>
                  ))}
                </span>
                {detail.length > 0 && (
                  <span className="flex flex-wrap gap-x-2 text-sm text-encre-douce">
                    {detail.map((c, rang) => (
                      <span key={c.cle} className="inline-flex items-center gap-2">
                        {rang > 0 && <span aria-hidden="true">·</span>}
                        <span className="sr-only">{c.titre} : </span>
                        {c.rendu(ligne)}
                      </span>
                    ))}
                  </span>
                )}
              </span>
              {fin.map((c) => (
                <span key={c.cle} className="shrink-0 text-sm text-encre">
                  <span className="sr-only">{c.titre} : </span>
                  {c.rendu(ligne)}
                </span>
              ))}
            </>
          )
          return (
            <li key={ligne.id}>
              {versLigne !== undefined ? (
                <Link
                  to={versLigne(ligne)}
                  state={etatLigne?.(ligne)}
                  className="ligne-survol flex min-h-15 items-center gap-3 px-4 py-3 md:px-5 hover:bg-creux focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte"
                >
                  {contenu}
                  <Icone nom="chevron" className="size-5 shrink-0 text-encre-douce" />
                </Link>
              ) : (
                <div className="flex min-h-15 items-center gap-3 px-4 py-3 md:px-5">{contenu}</div>
              )}
            </li>
          )
        })}
      </ul>

      {/* Tablette et ordinateur : le tableau. */}
      <table ref={tableau} className="w-full table-fixed border-collapse text-left max-md:hidden">
        <caption className="sr-only">{libelle}</caption>
        <thead>
          <tr className="border-b border-bord">
            {colonnes.map((colonne) => (
              <th
                key={colonne.cle}
                scope="col"
                style={colonne.largeur === undefined ? undefined : { width: colonne.largeur }}
                className={`px-4 py-3 md:px-5 text-mini font-bold tracking-wider text-encre-douce uppercase ${entete} ${classesCellule(colonne)}`}
              >
                {colonne.titre}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-bord">
          {lignes.map((ligne) => {
            const vers = versLigne?.(ligne)
            const etat = etatLigne?.(ligne)
            return (
              <tr
                key={ligne.id}
                onClick={
                  vers === undefined
                    ? undefined
                    : (evenement) => {
                        // Un lien ou un bouton de la ligne garde son propre geste.
                        if ((evenement.target as HTMLElement).closest('a, button') === null) {
                          void naviguer(vers, { state: etat })
                        }
                      }
                }
                className={vers === undefined ? '' : 'ligne-survol cursor-pointer hover:bg-creux'}
              >
                {colonnes.map((colonne, rang) => {
                  const contenu = colonne.rendu(ligne)
                  const Cellule = rang === 0 ? 'th' : 'td'
                  return (
                    <Cellule
                      key={colonne.cle}
                      scope={rang === 0 ? 'row' : undefined}
                      className={`h-15 px-4 py-2 md:px-5 align-middle text-base font-normal break-words text-encre ${cellule} ${classesCellule(colonne)}`}
                    >
                      {rang === 0 && vers !== undefined ? (
                        <Link
                          to={vers}
                          state={etat}
                          className="font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte"
                        >
                          {contenu}
                        </Link>
                      ) : (
                        contenu
                      )}
                    </Cellule>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
