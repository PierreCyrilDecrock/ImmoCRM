import { fonduPhoto } from '../../components/fondu-photo'
import { Link } from 'react-router-dom'
import Etiquette from '../../components/Etiquette'
import Icone from '../../components/Icone'
import { etatAvecTitre } from '../../lib/navigation'
import type { EtatParcours } from '../../lib/parcours'
import type { Bien } from './biens'
import { prixDeListe, resumeCarteBien, statutDeCarte, type MandatDeCarte } from './liste-biens'

type Props = {
  bien: Bien
  /** Adresse de la vignette de sa photo principale ; absente si le bien n'a pas de photo. */
  vignette: string | undefined
  /** Le mandat en cours du bien, s'il est connu. */
  mandat: MandatDeCarte | undefined
  aujourdhui: string
  /** Gardé dans l'historique avec la fiche (le parcours de la liste). */
  etat?: EtatParcours
}

/**
 * Une carte de la vue Biens (étape H.9, maquette b01) : la photo principale, ou le dessin
 * d'une maison sur fond gris ; le statut en couleur sur la photo (« Mandat échu » en rouge) ;
 * le prix en chiffres alignés (« Prix à fixer » en gris) ; l'adresse ; « T4 · 86 m² ·
 * exclusif ». Toute la carte ouvre la fiche.
 */
export default function CarteBien({ bien, vignette, mandat, aujourdhui, etat }: Props) {
  const prix = prixDeListe(bien.prix)
  const statut = statutDeCarte(bien, mandat, aujourdhui)
  return (
    <Link
      to={`/biens/${bien.id}`}
      state={etatAvecTitre(etat, bien.adresse)}
      className="group flex w-full min-w-0 flex-col overflow-hidden rounded-2xl bg-surface ring-1 ring-bord hover:ring-bord-fort/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte"
    >
      <span className="relative block aspect-[16/10] overflow-hidden bg-creux">
        {vignette !== undefined ? (
          <img
            ref={fonduPhoto}
            src={vignette}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-encre-douce">
            <Icone nom="biens" className="size-10" />
          </span>
        )}
        <span className="absolute top-2.5 left-2.5">
          <Etiquette genre={statut.genre}>{statut.libelle}</Etiquette>
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 p-4">
        <span
          className={
            prix.aFixer
              ? 'text-encre-douce'
              : 'font-titre text-lg font-extrabold text-encre tabular-nums'
          }
        >
          {prix.texte}
        </span>
        <span className="line-clamp-2 font-medium break-words text-encre group-hover:underline">
          {bien.adresse}
        </span>
        <span className="truncate text-sm text-encre-douce">{resumeCarteBien(bien, mandat)}</span>
      </span>
    </Link>
  )
}
