import { useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { viderDonneesTest } from '../../lib/remise-a-zero'
import { environnement, exigerSupabase } from '../../lib/supabase'
import { effacerTousLesBrouillons } from '../saisie/echange'
import { effacerRecentes } from '../saisie/recents'

type Props = {
  onFermer: () => void
  /** Appelé une fois la base vidée, avec le nombre de lignes effacées. */
  onVide: (lignes: number) => void
}

/** Le mot à recopier pour la seconde confirmation. */
export const MOT_VIDER = 'VIDER'

/**
 * Remise à zéro du projet de test, en deux confirmations : ce qui disparaît, puis un mot à
 * recopier. N'existe que sur le projet de test (la base refuse de toute façon ailleurs).
 */
export default function FenetreViderTest({ onFermer, onVide }: Props) {
  const [etape, setEtape] = useState<1 | 2>(1)
  const [saisie, setSaisie] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState<string | null>(null)
  const confirme = saisie.trim().toUpperCase() === MOT_VIDER

  async function vider() {
    if (environnement === null) return
    setEnvoi(true)
    setEchec(null)
    const bilan = await viderDonneesTest(exigerSupabase(), environnement)
    setEnvoi(false)
    if (!bilan.ok) {
      setEchec(`Le vidage a échoué : aucune fiche n'a été effacée. ${bilan.message}`)
      return
    }
    effacerRecentes()
    effacerTousLesBrouillons()
    onVide(bilan.lignes)
  }

  return (
    <FenetreModale
      ouverte
      titre={etape === 1 ? 'Vider le projet de test ?' : 'Dernière confirmation'}
      onFermer={onFermer}
      pied={
        <>
          {etape === 1 ? (
            <Bouton variante="danger" pleineLargeur onClick={() => setEtape(2)}>
              Continuer
            </Bouton>
          ) : (
            <Bouton
              variante="danger"
              pleineLargeur
              disabled={!confirme || envoi}
              onClick={() => void vider()}
            >
              {envoi ? 'Vidage en cours…' : 'Tout effacer'}
            </Bouton>
          )}
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer} disabled={envoi}>
            Annuler
          </Bouton>
        </>
      }
    >
      {etape === 1 ? (
        <div className="flex flex-col gap-3 text-base text-encre">
          <p>Vous allez effacer toutes les fiches du projet de test :</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>les contacts, y compris ceux de l'essai de volume s'il y en a ;</li>
            <li>les biens, leurs propriétaires, leur historique de prix et leurs photos ;</li>
            <li>les projets vendeurs et acquéreurs, et les biens proposés ;</li>
            <li>les mandats, les offres, leurs tours de négociation et les ventes ;</li>
            <li>les tâches, le journal d'activité, les campagnes et les zones ;</li>
            <li>les dépenses, les trajets, les formations et les échéances professionnelles.</li>
          </ul>
          <p>
            Vos réglages restent : délais de relance, apparence, nom affiché. L'application repart
            d'une base vide, comme au premier jour. Rien ne peut être récupéré ensuite, sauf par une
            sauvegarde du projet de test.
          </p>
          <p className="text-sm text-encre-douce">
            Ce bouton n'existe que sur le projet de test, et la base refuse de vider le projet réel.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-base text-encre">
            Pour vider le projet de test, tapez le mot <strong>{MOT_VIDER}</strong> ci-dessous.
          </p>
          <ChampSaisie
            libelle={`Tapez ${MOT_VIDER} pour confirmer`}
            value={saisie}
            onChange={(evenement) => setSaisie(evenement.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />
          {echec !== null && <Message genre="erreur">{echec}</Message>}
        </div>
      )}
    </FenetreModale>
  )
}
