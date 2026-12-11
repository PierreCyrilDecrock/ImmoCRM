import Carte from '../../components/Carte'
import ChampChoix from '../../components/ChampChoix'
import { TEMPERATURES, type Temperature } from '../contacts/contacts'
import { CHOIX_DELAIS, DELAIS_PAR_DEFAUT, libelleDelai, type DelaisRelance } from './delais'

type Props = {
  delais: DelaisRelance
  onChange: (delais: DelaisRelance) => void
}

/**
 * Délai de relance par défaut de chaque température : la date proposée en clôturant une tâche.
 * Ses valeurs s'enregistrent avec celles des automatisations, par la barre du bas de la page
 * (étape G.5). Sous un délai changé : « Modifié · conseillé 1 semaine ».
 */
export default function CarteRelances({ delais, onChange }: Props) {
  // Un délai enregistré hors de la liste proposée reste choisissable.
  const options = (temperature: Temperature) => {
    const actuel = delais[temperature]
    return CHOIX_DELAIS.some((choix) => choix.valeur === actuel)
      ? CHOIX_DELAIS
      : [{ valeur: actuel, libelle: libelleDelai(actuel) }, ...CHOIX_DELAIS]
  }

  return (
    <Carte titre="Rythme des relances">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-encre-douce">
          La prochaine relance proposée quand vous cochez une tâche, selon la température du contact
          ; la date se change toujours au cas par cas.
        </p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {TEMPERATURES.map((temperature) => {
            const conseille = DELAIS_PAR_DEFAUT[temperature.valeur]
            return (
              <ChampChoix
                key={temperature.valeur}
                libelle={temperature.libelle}
                options={options(temperature.valeur)}
                value={delais[temperature.valeur]}
                aide={
                  delais[temperature.valeur] === conseille
                    ? temperature.detail
                    : `Modifié · conseillé ${libelleDelai(conseille)}`
                }
                onChange={(evenement) =>
                  onChange({ ...delais, [temperature.valeur]: evenement.target.value })
                }
              />
            )
          })}
        </div>
      </div>
    </Carte>
  )
}
