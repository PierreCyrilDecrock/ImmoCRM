import { Link } from 'react-router-dom'
import Information from '../../components/Information'
import { useOptionsCampagnes } from '../campagnes/lecture-campagnes'
import { CLASSES_LIEN } from './coordonnees'

/** La campagne de prospection d'où vient le contact, en lien vers son bilan. */
export default function LigneCampagne({ id, empilee }: { id: string; empilee: boolean }) {
  const campagne = useOptionsCampagnes().find((c) => c.valeur === id)
  return (
    <Information nom="Campagne" empilee={empilee}>
      <Link to={`/plus/prospection/campagnes/${id}`} className={CLASSES_LIEN}>
        {campagne?.libelle ?? 'Voir la campagne'}
      </Link>
    </Information>
  )
}
