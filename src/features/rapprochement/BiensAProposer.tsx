import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Icone from '../../components/Icone'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterDate } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { adresseBien } from '../biens/biens'
import { nomComplet } from '../contacts/contacts'
import {
  libelleEvenement,
  proposerBienCorrespondant,
  type AcquereurAProposer,
  type BienAProposer,
} from './rapprochement'

type Props = {
  groupes: readonly BienAProposer[]
  /** Nombre total d'acquéreurs à proposer (les lignes lues peuvent être moins nombreuses). */
  total: number
  onChangement: () => void
}

/**
 * Bloc Nouveautés de l'écran Aujourd'hui, seconde partie (étape 2.7) : chaque bien entré en
 * mandat ou baissé de prix ces derniers jours, et les acquéreurs dont la recherche correspond.
 * Un seul geste par ligne, « Proposer » : le bien entre dans la sélection de l'acquéreur et la
 * tâche de contact est créée pour aujourd'hui ; la ligne disparaît.
 */
export default function BiensAProposer({ groupes, total, onChangement }: Props) {
  const { notifier } = useNotifications()
  const [occupe, setOccupe] = useState<string | null>(null)
  const affiches = groupes.reduce((somme, groupe) => somme + groupe.acquereurs.length, 0)

  async function proposer(groupe: BienAProposer, acquereur: AcquereurAProposer) {
    if (groupe.bien === null) return
    setOccupe(`${groupe.bienId}-${acquereur.projetId}`)
    const resultat = await proposerBienCorrespondant(exigerSupabase(), {
      projetId: acquereur.projetId,
      bien: groupe.bien,
      contact: acquereur.contact,
      score: acquereur.score,
      prixPropose: acquereur.prixPropose,
    })
    setOccupe(null)
    if (!resultat.ok) {
      notifier('erreur', `Le bien n'a pas pu être proposé. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', `Bien proposé. Tâche « ${resultat.donnees.titre} » prévue aujourd’hui.`)
    onChangement()
  }

  return (
    <section aria-labelledby="biens-a-proposer" className="flex flex-col gap-1">
      <h3
        id="biens-a-proposer"
        className="px-2 pt-2 text-sm font-semibold tracking-wide text-encre-douce uppercase"
      >
        Biens à proposer
      </h3>
      {groupes.map((groupe) => (
        <div key={groupe.bienId} className="flex flex-col">
          <div className="flex items-start gap-3 px-2 py-2">
            <Icone nom="biens" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
            <span className="min-w-0 flex-1">
              {groupe.bien === null ? (
                <span className="text-base font-semibold text-encre">Bien introuvable</span>
              ) : (
                <Link
                  to={`/biens/${groupe.bienId}`}
                  className="text-base font-semibold break-words text-encre underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {adresseBien(groupe.bien)}
                </Link>
              )}
              <span className="block text-sm text-encre-douce">
                {libelleEvenement({ ...groupe, prix: groupe.bien?.prix ?? null }, () =>
                  formaterDate(groupe.le),
                )}
              </span>
            </span>
          </div>
          <ul className="divide-y divide-bord pl-9">
            {groupe.acquereurs.map((acquereur) => {
              const cle = `${groupe.bienId}-${acquereur.projetId}`
              const nom =
                acquereur.contact === null ? 'Contact introuvable' : nomComplet(acquereur.contact)
              return (
                <li key={cle} className="flex items-center gap-2 py-1 pr-1">
                  <Link
                    to={`/pipelines/acquereurs/${acquereur.projetId}`}
                    className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-2 hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <span className="text-base break-words text-encre">{nom}</span>
                    <span className="text-sm text-encre-douce">
                      Correspond à {acquereur.score} %
                      {acquereur.prixPropose !== null && ' · déjà proposé plus cher'}
                    </span>
                  </Link>
                  {groupe.bien !== null && (
                    <Bouton
                      variante="secondaire"
                      disabled={occupe !== null}
                      onClick={() => void proposer(groupe, acquereur)}
                      aria-label={`Proposer ce bien à ${nom}`}
                    >
                      Proposer
                    </Bouton>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {total > affiches && (
        <p className="px-2 pt-1 text-sm text-encre-douce">
          Et {total - affiches} autres propositions possibles : ouvrez la fiche du bien pour les
          voir toutes.
        </p>
      )}
    </section>
  )
}
