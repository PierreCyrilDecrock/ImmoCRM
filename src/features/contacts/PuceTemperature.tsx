import type { Temperature } from './contacts'
import { jaugeTemperature } from './fiche-contact'
import JaugeTemperature from './JaugeTemperature'

type Props = {
  temperature: Temperature
  /** Le libellé : « Chaud », « Tiède »… */
  texte: string
}

/**
 * La température d'un contact (revue de design n° 3, proposition 10) : la jauge de trois
 * barres en encre, suivie du mot (« ▮▮▮ Chaud », le mot en gras ; « Veille » seul, en gris).
 * Jamais de rouge ni d'ambre : ils disent un retard ou une échéance (règle 16). Le mot est
 * toujours écrit ; un lecteur d'écran entend « Température : chaud ».
 */
export default function PuceTemperature({ temperature, texte }: Props) {
  const jauge = jaugeTemperature(temperature)
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 text-sm whitespace-nowrap ${
        jauge.attenue ? 'text-encre-douce' : 'text-encre'
      } ${jauge.gras ? 'font-semibold' : ''}`}
    >
      <JaugeTemperature jauge={jauge} />
      <span className="sr-only">Température : </span>
      {texte}
    </span>
  )
}
