import type { Bien } from '../biens/biens'
import { useCibleOffreBien } from './cible-offre-bien'
import SectionOffres from './SectionOffres'

type Props = { bien: Bien; lectureSeule?: boolean; version?: number; onChangement: () => void }

/** Rubrique « Offres sur le bien » d'une fiche Bien (maquette b04). */
export default function OffresDuBien({ bien, lectureSeule = false, version, onChangement }: Props) {
  const cible = useCibleOffreBien(bien.id, version)
  return (
    <SectionOffres
      cible={cible}
      titre="Offres sur le bien"
      lectureSeule={lectureSeule}
      version={version}
      onChangement={onChangement}
    />
  )
}
