import Etiquette, { type GenreEtiquette } from '../../components/Etiquette'
import type { RepereMandat } from './regles-mandat'

const GENRE_DU_TON: Record<RepereMandat['ton'], GenreEtiquette> = {
  neutre: 'neutre',
  alerte: 'alerte',
  danger: 'danger',
}

/**
 * Un repère de mandat en pastille, jamais coupé : les jours restants (« Restent 47 j », ambre
 * à 30 jours ou moins, rouge échu). La phrase entière est lue et montrée en info-bulle.
 */
export default function PastilleRepere({ repere }: { repere: RepereMandat }) {
  return (
    <span title={repere.annonce} className="whitespace-nowrap">
      <span aria-hidden="true">
        <Etiquette genre={GENRE_DU_TON[repere.ton]}>{repere.texte}</Etiquette>
      </span>
      <span className="sr-only">{repere.annonce}</span>
    </span>
  )
}
