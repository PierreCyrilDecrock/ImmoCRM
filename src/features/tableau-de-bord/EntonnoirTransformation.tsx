import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'
import { lienIndicateur } from './dossiers-indicateur'
import { phraseManque, type ClePeriode } from './pilotage'
import { texteTaux, type Etape } from './transformation'

type Props = {
  etapes: readonly Etape[]
  faible: Etape | null
  periode: ClePeriode
}

/**
 * Le parcours d'un dossier, étape par étape (étape 3.3) : pour chacune, le taux de réussite
 * sur les dossiers tranchés, et une barre qui montre la part gagnée (verte), perdue (grise
 * hachurée) et encore en cours (bleu adouci). L'étape où les dossiers se perdent le plus est
 * signalée. Chaque ligne mène à la liste de ses dossiers. Les nombres sont écrits en clair à
 * côté de la barre : la couleur ne porte jamais seule l'information.
 */
export default function EntonnoirTransformation({ etapes, faible, periode }: Props) {
  return (
    <ol className="flex flex-col divide-y divide-bord overflow-hidden rounded-2xl bg-surface ring-1 ring-bord">
      {etapes.map((etape) => {
        const total = etape.dossiers.length
        const largeur = (n: number) => `${total === 0 ? 0 : (n / total) * 100}%`
        const estFaible = faible?.cle === etape.cle
        return (
          <li key={etape.cle}>
            <Link
              to={lienIndicateur(`etape-${etape.cle}`, periode)}
              className="flex flex-col gap-2 px-4 py-3 hover:bg-creux focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-base font-semibold text-encre">{etape.libelle}</span>
                <span className="flex shrink-0 items-center gap-1">
                  <span className="text-xl font-semibold text-encre tabular-nums">
                    {texteTaux(etape.taux)}
                  </span>
                  <Icone nom="chevron" className="size-5 text-encre-douce" />
                </span>
              </span>
              {total > 0 && (
                <span
                  aria-hidden="true"
                  className="barre-pousse flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-creux"
                >
                  {etape.gagnes > 0 && (
                    <span
                      className="h-full rounded-full bg-succes"
                      style={{ width: largeur(etape.gagnes) }}
                    />
                  )}
                  {etape.perdus > 0 && (
                    <span
                      className="h-full rounded-full bg-encre-douce/50 bg-[repeating-linear-gradient(135deg,transparent_0_3px,var(--surface)_3px_5px)]"
                      style={{ width: largeur(etape.perdus) }}
                    />
                  )}
                  {etape.enCours > 0 && (
                    <span
                      className="h-full rounded-full bg-accent/35"
                      style={{ width: largeur(etape.enCours) }}
                    />
                  )}
                </span>
              )}
              <span className="text-sm text-encre-douce">
                {total === 0
                  ? 'Aucun dossier sur la période.'
                  : `${etape.entree.charAt(0).toLocaleUpperCase('fr')}${etape.entree.slice(1)} : ${total} · gagnés : ${etape.gagnes} · perdus : ${etape.perdus} · en cours : ${etape.enCours}`}
              </span>
              {total > 0 && etape.taux.genre === 'insuffisant' && (
                <span className="text-xs font-medium text-alerte">
                  Trop peu de dossiers tranchés pour un taux ({phraseManque(etape.taux.decides)}).
                </span>
              )}
              {estFaible && (
                <span className="flex items-center gap-1.5 text-sm font-medium text-danger">
                  <Icone nom="erreur" className="size-4" />
                  C’est ici que vous perdez le plus de dossiers
                  {etape.motifs[0] !== undefined &&
                    ` : surtout « ${etape.motifs[0].motif} » (${etape.motifs[0].nombre})`}
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
