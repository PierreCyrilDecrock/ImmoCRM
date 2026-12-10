import Etiquette from '../../components/Etiquette'
import {
  genreCritere,
  libelleCritere,
  type BienRapproche,
  type Critere,
  type RechercheRapprochee,
} from './score'

type Props = {
  criteres: readonly Critere[]
  bien: BienRapproche
  recherche: RechercheRapprochee
}

const SYMBOLES = { succes: '✓', alerte: '≈', neutre: '?' } as const

/**
 * Les critères d'un rapprochement, en pastilles : vert rempli, orange proche, gris à vérifier.
 * Un symbole double la couleur (règle 4 : le sens ne repose jamais sur la couleur seule).
 */
export default function PastillesCriteres({ criteres, bien, recherche }: Props) {
  const affiches = criteres.flatMap((critere, rang) => {
    const libelle = libelleCritere(critere, { bien, recherche })
    return libelle === null ? [] : [{ rang, libelle, genre: genreCritere(critere.etat) }]
  })
  if (affiches.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Critères de la recherche">
      {affiches.map(({ rang, libelle, genre }) => (
        <li key={rang}>
          <Etiquette genre={genre}>
            <span aria-hidden="true">{SYMBOLES[genre]} </span>
            {libelle}
            <span className="sr-only">
              {genre === 'succes' ? ', rempli' : genre === 'alerte' ? ', proche' : ', à vérifier'}
            </span>
          </Etiquette>
        </li>
      ))}
    </ul>
  )
}
