import { useState } from 'react'
import ResumeHistorique from '../../components/ResumeHistorique'
import { exigerSupabase } from '../../lib/supabase'
import type { ProjetVendeur } from '../projets/pipeline-vendeur'
import { listerTransactionsLiees } from '../transactions/transactions'
import DetailEstimation from './DetailEstimation'
import { phraseAvis, phraseEstimation, pointsEstimation } from './estimation'
import type { LigneHistorique } from './historique'
import { suiviDepuisCreation } from './passages'

type Props = { projet: ProjetVendeur; lignes: readonly LigneHistorique[]; aujourdhui: string }

/**
 * Carte « Le projet » d'une vente : une phrase sur l'écart entre le prix espéré et
 * l'estimation ; au toucher, le graphique, le tableau et les dates de l'avis de valeur. Rien
 * tant qu'aucun montant n'a changé. Le prix de l'offre acceptée se lit à l'ouverture.
 */
export default function EvolutionEstimation({ projet, lignes, aujourdhui }: Props) {
  const [offre, setOffre] = useState<number | null>(null)
  const points = pointsEstimation(lignes, projet, suiviDepuisCreation(lignes))
  const phrase = phraseEstimation(points)
  if (phrase === null) return null

  function lireOffre() {
    if (projet.etat !== 'gagne') return
    void listerTransactionsLiees(exigerSupabase(), { projetVendeurIds: [projet.id] }).then(
      (ventes) => {
        // Sans réponse, le repère manque et le reste se lit quand même.
        const vente = ventes.ok
          ? ventes.donnees.find((transaction) => transaction.etat !== 'annulee')
          : undefined
        setOffre(vente?.prix_vente ?? null)
      },
    )
  }

  return (
    <ResumeHistorique phrase={phrase} onOuvrir={lireOffre}>
      <DetailEstimation
        points={points}
        offre={offre}
        avis={phraseAvis(lignes, aujourdhui)}
        aujourdhui={aujourdhui}
      />
    </ResumeHistorique>
  )
}
