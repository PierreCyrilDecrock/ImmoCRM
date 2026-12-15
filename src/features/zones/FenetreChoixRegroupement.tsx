import { useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import FenetreModale from '../../components/FenetreModale'
import { parentsPossibles, type Zone } from './zones'

type Props = {
  ouverte: boolean
  onFermer: () => void
  zones: readonly Zone[]
  /** Le quartier ou le secteur choisi : la fenêtre « Regrouper dans … » prend le relais. */
  onChoisie: (cible: Zone) => void
  /** Aucun quartier ni secteur : en créer un d'abord. */
  onNouvelleZone: () => void
}

/**
 * « Regrouper des rues » depuis la liste des zones (étape H.14, maquette r02) : choisir le
 * quartier ou le secteur qui les reçoit, puis cocher les rues (`FenetreRegrouper`).
 */
export default function FenetreChoixRegroupement({
  ouverte,
  onFermer,
  zones,
  onChoisie,
  onNouvelleZone,
}: Props) {
  const options = parentsPossibles('rue', zones)
  const [choix, setChoix] = useState('')
  const cible = zones.find((z) => z.id === (choix === '' ? options[0]?.valeur : choix))
  return (
    <FenetreModale ouverte={ouverte} titre="Regrouper des rues" onFermer={onFermer} etroite>
      {options.length === 0 ? (
        <div className="flex flex-col gap-4">
          <p className="text-base text-encre">
            Les rues se rangent dans un quartier ou un secteur : créez-en un d’abord.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
            <Bouton icone="ajouter" onClick={onNouvelleZone}>
              Nouvelle zone
            </Bouton>
            <Bouton variante="secondaire" onClick={onFermer}>
              Annuler
            </Bouton>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ChampChoix
            libelle="Dans quelle zone ?"
            options={options}
            value={cible?.id ?? ''}
            onChange={(e) => setChoix(e.target.value)}
            aide="Un quartier reçoit des rues ; un secteur, des quartiers et des rues."
          />
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
            <Bouton
              disabled={cible === undefined}
              onClick={() => {
                if (cible !== undefined) onChoisie(cible)
              }}
            >
              Choisir les rues
            </Bouton>
            <Bouton variante="secondaire" onClick={onFermer}>
              Annuler
            </Bouton>
          </div>
        </div>
      )}
    </FenetreModale>
  )
}
