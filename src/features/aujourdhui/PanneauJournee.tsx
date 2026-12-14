import type { ReactNode } from 'react'
import Icone from '../../components/Icone'
import Message from '../../components/Message'

type Props = {
  /** Le titre (`h2`) : « Agenda du jour », « À rappeler ». */
  titre: string
  /** Petite ligne grise sous le titre (« 8 relances · la plus urgente en premier »). */
  sousTitre?: ReactNode
  /** À droite du titre : un lien (« Semaine › ») ou un filtre (Tous, Vendeurs, Acquéreurs). */
  aDroite?: ReactNode
  /** Message d'erreur de lecture ; `null` : lu sans erreur. */
  erreur?: string | null
  /** Le panneau n'a rien à montrer : le message calme `vide` prend la place du contenu. */
  estVide: boolean
  /**
   * Message d'un panneau vide : positif, en vert (`succes`), ou `neutre` (par défaut), en
   * gris, quand il reste du travail ailleurs ou qu'il n'y a simplement rien.
   */
  vide: { titre: string; texte: string; ton?: 'succes' | 'neutre' }
  /** Estompé pendant une relecture. */
  attenue?: boolean
  children?: ReactNode
  /** Sous le contenu, même vide : « Dernier export de vos données… ». */
  pied?: ReactNode
}

/**
 * Une carte de l'écran Aujourd'hui (étape H.5) : l'agenda du jour, ou le contenu d'un onglet.
 * Un titre, son complément à droite, puis le contenu, ou un message calme quand il n'y a rien.
 * Rien ne s'y replie (les onglets ont remplacé les blocs repliables) et rien n'y défile : la
 * page seule défile (règle 1).
 */
export default function PanneauJournee({
  titre,
  sousTitre,
  aDroite,
  erreur = null,
  estVide,
  vide,
  attenue = false,
  children,
  pied,
}: Props) {
  const succes = vide.ton === 'succes'
  return (
    <section
      aria-label={titre}
      className={`flex min-w-0 flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5 ${attenue ? 'opacity-60' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-titre text-lg font-bold text-encre">{titre}</h2>
          {sousTitre !== undefined && <p className="text-sm text-encre-douce">{sousTitre}</p>}
        </div>
        {aDroite}
      </div>
      {erreur !== null ? (
        <Message genre="erreur">Cette liste n’a pas pu être lue. {erreur}</Message>
      ) : estVide ? (
        <div
          className={`flex items-start gap-3 rounded-xl px-3 py-3 ${succes ? 'bg-succes-doux' : 'bg-creux'}`}
        >
          <Icone
            nom={succes ? 'succes' : 'info'}
            className={`mt-0.5 size-5 shrink-0 ${succes ? 'text-succes' : 'text-encre-douce'}`}
          />
          <p className="text-sm text-encre">
            <span className="font-semibold">{vide.titre}</span> {vide.texte}
          </p>
        </div>
      ) : (
        children
      )}
      {pied}
    </section>
  )
}
