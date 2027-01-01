import { useState } from 'react'
import GraphiqueColonnes from '../../components/GraphiqueColonnes'
import TableauChiffres from '../../components/TableauChiffres'
import VientBientot from '../../components/VientBientot'
import CourbeReleves from '../tableau-de-bord/CourbeReleves'

/** Données inventées : un trou en mars, un objectif relevé en mai. */
const MOIS = [
  { nom: 'janv.', valeur: 12, objectif: 15 },
  { nom: 'févr.', valeur: 16, objectif: 15 },
  { nom: 'mars', valeur: null, objectif: 15 },
  { nom: 'avr.', valeur: 0, objectif: 15 },
  { nom: 'mai', valeur: 18, objectif: 20 },
]
const ecrit = (valeur: number | null) => valeur ?? 'Pas de relevé'

/** Vitrine de l'étape J.10 : les graphiques du tableau de bord et leur tableau. */
export default function ExemplesGraphiques() {
  const [choisie, setChoisie] = useState(MOIS.length - 1)
  return (
    <div className="grid max-w-3xl grid-cols-1 gap-6 md:grid-cols-2">
      <div className="flex flex-col gap-3">
        <GraphiqueColonnes
          haut={20}
          colonnes={MOIS.map(({ nom, valeur, objectif }, rang) => ({
            cle: nom,
            nom,
            valeur,
            objectif,
            repere: rang === 3,
            phrase: `${nom} : ${ecrit(valeur)}, objectif ${objectif}`,
          }))}
        />
        <TableauChiffres
          titre="Voir les chiffres par mois"
          entetes={['Mois', 'Relevé', 'Objectif']}
          lignes={MOIS.map(({ nom, valeur, objectif }) => ({
            cle: nom,
            cellules: [nom, ecrit(valeur), objectif],
          }))}
        />
      </div>
      <div className="flex flex-col gap-6">
        <CourbeReleves
          titre="Une courbe, avec un trou"
          serie={MOIS.map(({ valeur }) => valeur)}
          choisie={choisie}
          onChoisir={setChoisie}
        />
        <VientBientot titre="Premier relevé cette semaine">
          Une carte sans données dit ce qui viendra, et quand.
        </VientBientot>
      </div>
    </div>
  )
}
