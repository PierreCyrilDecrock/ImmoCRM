import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import { formaterDate } from '../../lib/dates'
import {
  GENRE_STATUT,
  phraseStatutEcheance,
  statutEcheance,
  trierEcheances,
  type EcheanceVente,
} from './echeancier'

type Props = {
  echeances: readonly EcheanceVente[]
  aujourdhui: string
  /** La vente est en cours : les échéances se modifient et s'ajoutent. */
  modifiable: boolean
  /** Le compromis est signé : l'échéancier existe (ou devrait exister). */
  compromisSigne: boolean
  onOuvrir: (echeance: EcheanceVente) => void
  onAjouter: () => void
}

/**
 * L'échéancier du dossier (étape 2.4), généré par la base à la signature du compromis : fin
 * du délai de rétractation de l'acquéreur, dépôt de la demande de prêt, obtention du prêt,
 * autres conditions suspensives (saisie libre), date prévue de l'acte. Chaque ligne dit sa
 * date et son état (fait, proche, en retard) ; la toucher ouvre l'échéance. Chaque échéance a
 * sa tâche, qui suit.
 */
export default function EcheancierVente({
  echeances,
  aujourdhui,
  modifiable,
  compromisSigne,
  onOuvrir,
  onAjouter,
}: Props) {
  const triees = trierEcheances(echeances)
  return (
    <Carte titre="Échéancier">
      {triees.length === 0 ? (
        <p className="text-sm text-encre-douce">
          {compromisSigne
            ? 'Aucune échéance.'
            : 'L’échéancier se crée à la signature du compromis : rétractation, prêt, acte.'}
        </p>
      ) : (
        <ul className="-mx-2 divide-y divide-bord">
          {triees.map((echeance) => {
            const statut = statutEcheance(echeance, aujourdhui)
            const contenu = (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block text-base break-words text-encre">{echeance.libelle}</span>
                  <span className="block text-sm text-encre-douce">
                    {statut === 'faite'
                      ? `Échéance du ${formaterDate(echeance.echeance_le)}`
                      : formaterDate(echeance.echeance_le)}
                  </span>
                  {echeance.note !== '' && (
                    <span className="block text-sm break-words text-encre-douce">
                      {echeance.note}
                    </span>
                  )}
                </span>
                <Etiquette genre={GENRE_STATUT[statut]}>
                  {phraseStatutEcheance(echeance, aujourdhui)}
                </Etiquette>
              </>
            )
            return (
              <li key={echeance.id}>
                {modifiable ? (
                  <button
                    type="button"
                    onClick={() => onOuvrir(echeance)}
                    className="flex min-h-14 w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {contenu}
                  </button>
                ) : (
                  <div className="flex min-h-14 items-start gap-3 px-2 py-2">{contenu}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {modifiable && compromisSigne && (
        <div className="mt-3">
          <Bouton variante="secondaire" icone="ajouter" onClick={onAjouter}>
            Ajouter une condition suspensive
          </Bouton>
        </div>
      )}
      {triees.length > 0 && (
        <p className="mt-3 text-xs text-encre-douce">
          Délais proposés d’après les usages, à vérifier sur le compromis signé.
        </p>
      )}
    </Carte>
  )
}
