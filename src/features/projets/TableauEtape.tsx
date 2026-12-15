import type { ComponentProps } from 'react'
import type CartePipeline from '../../components/CartePipeline'
import Icone from '../../components/Icone'
import Tableau, { type ColonneAffichee } from '../../components/Tableau'
import { etatAvecTitre } from '../../lib/navigation'

/** Ce que dit un projet, sur une carte du pipeline comme sur une ligne de la vue Liste. */
export type ProjetEnLigne = Omit<ComponentProps<typeof CartePipeline>, 'onSaisir' | 'estompee'>

type Ligne = ProjetEnLigne & { id: string }

const COLONNES: readonly ColonneAffichee<Ligne>[] = [
  {
    cle: 'projet',
    titre: 'Projet',
    largeur: '30%',
    rendu: (ligne) => (
      <span className="flex min-w-0 flex-col">
        <span className="flex items-baseline gap-1.5 font-semibold text-encre">
          <span className="min-w-0 break-words">{ligne.titre}</span>
          {ligne.sansAction === true && (
            <span
              aria-hidden="true"
              title="Aucune action prévue"
              className="inline-flex size-5 shrink-0 items-center justify-center self-center rounded-full bg-alerte-doux text-xs font-bold text-alerte"
            >
              !
            </span>
          )}
        </span>
        {ligne.sousTitre !== '' && (
          <span className="text-sm font-normal text-encre-douce">{ligne.sousTitre}</span>
        )}
      </span>
    ),
  },
  {
    cle: 'valeur',
    titre: 'Valeur',
    largeur: '17%',
    rendu: (ligne) => (
      <span
        className={ligne.valeur.connue ? 'font-medium text-encre tabular-nums' : 'text-encre-douce'}
      >
        {ligne.valeur.texte}
      </span>
    ),
  },
  {
    cle: 'temperature',
    titre: 'Température',
    largeur: '13%',
    masqueeTablette: true,
    rendu: (ligne) => ligne.temperature ?? <span className="text-encre-douce">—</span>,
  },
  {
    cle: 'etape',
    titre: 'À l’étape',
    largeur: '15%',
    masqueeTablette: true,
    rendu: (ligne) => (
      <span
        title={ligne.etape.raison}
        className={ligne.etape.alerte ? 'font-medium text-alerte' : 'text-encre-douce'}
      >
        {ligne.etape.texte}
        {ligne.etape.raison !== undefined && (
          <span className="sr-only"> · {ligne.etape.raison}</span>
        )}
      </span>
    ),
  },
  {
    cle: 'action',
    titre: 'Prochaine action',
    largeur: '25%',
    rendu: (ligne) =>
      ligne.action.texte === '' ? null : (
        <span
          className={`flex items-start gap-1 ${ligne.action.alerte ? 'font-medium text-danger' : 'text-encre'}`}
        >
          <Icone
            nom="horloge"
            className={`mt-0.5 size-4 shrink-0 ${ligne.action.alerte ? '' : 'text-encre-douce'}`}
          />
          <span className="min-w-0">{ligne.action.texte}</span>
        </span>
      ),
  },
]

type Props = {
  /** « Découverte » : le tableau est lu « Projets à l'étape Découverte ». */
  etape: string
  lignes: readonly Ligne[]
}

/**
 * Vue Liste de la page Projets (étape H.12) : le tableau des projets d'une étape, une ligne
 * par projet, avec ce que dit sa carte (projet, valeur, température, ancienneté, prochaine
 * action et « ! »). Toute la ligne ouvre la fiche, qui passe ensuite au projet voisin de la
 * même étape.
 */
export default function TableauEtape({ etape, lignes }: Props) {
  return (
    <Tableau
      libelle={`Projets à l’étape ${etape}`}
      colonnes={COLONNES}
      lignes={lignes}
      versLigne={(ligne) => ligne.vers}
      etatLigne={(ligne) => etatAvecTitre(ligne.etat, ligne.titreFiche)}
    />
  )
}
