import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import type { ProjetAcquereur } from '../acquereurs/pipeline-acquereur'
import { adresseBien, resumeBien } from '../biens/biens'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import type { Contact } from '../contacts/contacts'
import PastillesCriteres from './PastillesCriteres'
import {
  listerBiensCorrespondants,
  proposerBienCorrespondant,
  type BienCorrespondant,
} from './rapprochement'

type Props = {
  projet: ProjetAcquereur
  contact: Contact | null
  version: number
  onChangement: () => void
  lectureSeule: boolean
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; biens: BienCorrespondant[] }

/**
 * Rubrique « Biens correspondants » d'un projet acquéreur (étape 2.7) : les biens en mandat
 * qui répondent à sa recherche, du meilleur score au moins bon. Un bien déjà dans sa sélection
 * n'y revient qu'après une baisse de prix. « Proposer » l'ajoute à la sélection et crée la
 * tâche de contact.
 */
export default function BiensCorrespondants({
  projet,
  contact,
  version,
  onChangement,
  lectureSeule,
}: Props) {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [relecture, setRelecture] = useState(0)
  const [occupe, setOccupe] = useState<string | null>(null)
  const enCours = projet.etat === 'actif' && projet.archived_at === null

  useEffect(() => {
    if (!enCours || projet.budget_max === null) return
    let actif = true
    void listerBiensCorrespondants(exigerSupabase(), projet.id).then((resultat) => {
      if (!actif) return
      setEtat(
        resultat.ok
          ? { phase: 'pret', biens: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [projet.id, projet.updated_at, projet.budget_max, enCours, version, relecture])

  if (!enCours) return null

  async function proposer(correspondant: BienCorrespondant) {
    setOccupe(correspondant.bien.id)
    const resultat = await proposerBienCorrespondant(exigerSupabase(), {
      projetId: projet.id,
      bien: correspondant.bien,
      contact,
      score: correspondant.score,
      prixPropose: correspondant.prixPropose,
    })
    setOccupe(null)
    if (!resultat.ok) {
      notifier('erreur', `Le bien n'a pas pu être proposé. ${resultat.erreur.message}`)
      return
    }
    notifier(
      'succes',
      `Bien proposé : ${correspondant.bien.adresse}. Tâche « ${resultat.donnees.titre} » prévue aujourd’hui.`,
    )
    setRelecture((n) => n + 1)
    onChangement()
  }

  return (
    <Carte titre="Biens correspondants">
      {projet.budget_max === null ? (
        <p className="text-sm text-encre-douce">
          Renseignez le budget de l’acquéreur pour voir les biens en mandat qui lui correspondent.
        </p>
      ) : (
        <>
          {etat.phase === 'chargement' && (
            <p className="text-sm text-encre-douce">Calcul en cours…</p>
          )}
          {etat.phase === 'erreur' && (
            <Message genre="erreur">
              Les biens correspondants n'ont pas pu être calculés. {etat.message}
            </Message>
          )}
          {etat.phase === 'pret' && etat.biens.length === 0 && (
            <p className="text-sm text-encre-douce">
              Aucun bien en mandat ne correspond à sa recherche, en dehors de sa sélection.
            </p>
          )}
          {etat.phase === 'pret' && etat.biens.length > 0 && (
            <ul className="-mx-4 divide-y divide-bord md:-mx-5">
              {etat.biens.map((correspondant) => {
                const { bien } = correspondant
                return (
                  <li key={bien.id} className="flex flex-col gap-2 px-4 py-3 md:px-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link to={`/biens/${bien.id}`} className={`${CLASSES_LIEN} break-words`}>
                          {adresseBien(bien)}
                        </Link>
                        <span className="block text-sm text-encre-douce">{resumeBien(bien)}</span>
                        {correspondant.prixPropose !== null && (
                          <span className="block text-sm text-encre">
                            Déjà proposé à {formaterPrix(correspondant.prixPropose)} : le prix a
                            baissé.
                          </span>
                        )}
                      </div>
                      <Etiquette genre={correspondant.score >= 80 ? 'succes' : 'info'}>
                        {correspondant.score} %<span className="sr-only"> de correspondance</span>
                      </Etiquette>
                    </div>
                    <PastillesCriteres
                      criteres={correspondant.criteres}
                      bien={bien}
                      recherche={projet}
                    />
                    {!lectureSeule && (
                      <div>
                        <Bouton
                          variante="secondaire"
                          icone="ajouter"
                          disabled={occupe !== null}
                          onClick={() => void proposer(correspondant)}
                        >
                          {correspondant.prixPropose === null
                            ? 'Proposer ce bien'
                            : 'Reproposer ce bien'}
                        </Bouton>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </Carte>
  )
}
