import Icone from '../../components/Icone'
import Pastille from '../../components/Pastille'
import { useFiltreChangements } from './filtre-changements'

/**
 * La pastille « Changements » du Journal et de l'onglet Activité : éteinte au départ, puis
 * gardée sur l'appareil, la même partout.
 */
export default function FiltreChangements() {
  const [allume, choisir] = useFiltreChangements()
  return (
    <div>
      <Pastille choisie={allume} onClick={() => choisir(!allume)}>
        <Icone nom={allume ? 'succes' : 'horloge'} className="size-4" />
        Changements
      </Pastille>
    </div>
  )
}
