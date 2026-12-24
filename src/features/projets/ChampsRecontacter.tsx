import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import Pastille from '../../components/Pastille'
import { dateRecontacter, RACCOURCIS_RECONTACTER } from './pipeline-vendeur'

type Props = {
  aujourdhui: string
  recontacterLe: string
  erreurDate: string | undefined
  pourquoi: string
  onRecontacterLe: (date: string) => void
  onPourquoi: (texte: string) => void
}

/**
 * « À recontacter », pour un projet de vente comme d'achat : la date (avec ses raccourcis de
 * 1 mois à 1 an) et ce qu'il faudra dire à la relance.
 */
export default function ChampsRecontacter({
  aujourdhui,
  recontacterLe,
  erreurDate,
  pourquoi,
  onRecontacterLe,
  onPourquoi,
}: Props) {
  return (
    <>
      <p className="text-base text-encre">
        Le projet quitte le pipeline et une relance est ajoutée à vos tâches. Il pourra être repris
        à tout moment, à l'étape où il est.
      </p>
      <div className="flex flex-col gap-2">
        <ChampSaisie
          libelle="Recontacter le"
          type="date"
          min={aujourdhui}
          value={recontacterLe}
          onChange={(evenement) => onRecontacterLe(evenement.target.value)}
          erreur={erreurDate}
        />
        <div role="group" aria-label="Raccourcis" className="flex flex-wrap gap-2">
          {RACCOURCIS_RECONTACTER.map((raccourci) => {
            const date = dateRecontacter(aujourdhui, raccourci.mois)
            return (
              <Pastille
                key={raccourci.mois}
                choisie={recontacterLe === date}
                onClick={() => onRecontacterLe(date)}
              >
                {raccourci.libelle}
              </Pastille>
            )
          })}
        </div>
      </div>
      <ChampTexteLong
        libelle="À dire ou vérifier à la relance (facultatif)"
        rows={3}
        maxLength={2000}
        value={pourquoi}
        onChange={(evenement) => onPourquoi(evenement.target.value)}
      />
    </>
  )
}
