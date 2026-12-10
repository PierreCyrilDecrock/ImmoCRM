import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { libelleEtapeAcquereur } from '../acquereurs/pipeline-acquereur'
import type { Bien } from '../biens/biens'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { nomComplet } from '../contacts/contacts'
import PastillesCriteres from './PastillesCriteres'
import {
  listerAcquereursCorrespondants,
  proposerBienCorrespondant,
  type AcquereurCorrespondant,
} from './rapprochement'

type Props = {
  bien: Bien
  version: number
  onChangement: () => void
  lectureSeule?: boolean
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; acquereurs: AcquereurCorrespondant[] }

/** Statuts pour lesquels chercher des acquéreurs n'a plus de sens. */
const STATUTS_SANS_RAPPROCHEMENT = ['sous_offre', 'vendu', 'retire']

/**
 * Rubrique « Acquéreurs correspondants » d'une fiche Bien (étape 2.7) : les projets d'achat en
 * cours dont la recherche correspond, du meilleur score au moins bon, avec l'état de chaque
 * critère. Ceux à qui le bien a déjà été proposé n'y sont plus, sauf après une baisse de prix.
 * « Proposer » l'ajoute à leur sélection et crée la tâche de contact, une fois le mandat signé ;
 * avant, la liste sert d'argument pour le décrocher.
 */
export default function AcquereursCorrespondants({
  bien,
  version,
  onChangement,
  lectureSeule = false,
}: Props) {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [relecture, setRelecture] = useState(0)
  const [occupe, setOccupe] = useState<string | null>(null)
  const sansObjet = STATUTS_SANS_RAPPROCHEMENT.includes(bien.statut) || bien.archived_at !== null
  const enMandat = bien.statut === 'en_mandat'

  useEffect(() => {
    if (sansObjet) return
    let actif = true
    void listerAcquereursCorrespondants(exigerSupabase(), bien.id).then((resultat) => {
      if (!actif) return
      setEtat(
        resultat.ok
          ? { phase: 'pret', acquereurs: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
    // `bien.prix` et `bien.statut` : un prix ou un statut changé relance le calcul.
  }, [bien.id, bien.prix, bien.statut, version, relecture, sansObjet])

  if (sansObjet) return null

  async function proposer(acquereur: AcquereurCorrespondant) {
    setOccupe(acquereur.projet.id)
    const resultat = await proposerBienCorrespondant(exigerSupabase(), {
      projetId: acquereur.projet.id,
      bien,
      contact: acquereur.contact,
      score: acquereur.score,
      prixPropose: acquereur.prixPropose,
    })
    setOccupe(null)
    if (!resultat.ok) {
      notifier('erreur', `Le bien n'a pas pu être proposé. ${resultat.erreur.message}`)
      return
    }
    notifier(
      'succes',
      `Bien proposé${acquereur.contact === null ? '' : ` à ${nomComplet(acquereur.contact)}`}. Tâche « ${resultat.donnees.titre} » prévue aujourd’hui.`,
    )
    setRelecture((n) => n + 1)
    onChangement()
  }

  return (
    <Carte titre="Acquéreurs correspondants">
      {etat.phase === 'chargement' && <p className="text-sm text-encre-douce">Calcul en cours…</p>}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">
          Les acquéreurs correspondants n'ont pas pu être calculés. {etat.message}
        </Message>
      )}
      {etat.phase === 'pret' && etat.acquereurs.length === 0 && (
        <p className="text-sm text-encre-douce">
          Aucun acquéreur en cours ne recherche ce bien, ou il leur a déjà été proposé.
        </p>
      )}
      {etat.phase === 'pret' && etat.acquereurs.length > 0 && (
        <>
          {!enMandat && (
            <p className="mb-2 text-sm text-encre-douce">
              Un argument pour le mandat : ces acquéreurs le recherchent. Vous pourrez le leur
              proposer une fois le mandat signé.
            </p>
          )}
          <ul className="-mx-4 divide-y divide-bord">
            {etat.acquereurs.map((acquereur) => (
              <li key={acquereur.projet.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/pipelines/acquereurs/${acquereur.projet.id}`}
                      className={`${CLASSES_LIEN} break-words`}
                    >
                      {acquereur.contact === null
                        ? 'Contact introuvable'
                        : nomComplet(acquereur.contact)}
                    </Link>
                    <span className="block text-sm text-encre-douce">
                      {libelleEtapeAcquereur(acquereur.projet.etape)}
                      {acquereur.projet.budget_max !== null &&
                        ` · budget ${formaterPrix(acquereur.projet.budget_max)}`}
                    </span>
                    {acquereur.prixPropose !== null && (
                      <span className="block text-sm text-encre">
                        Déjà proposé à {formaterPrix(acquereur.prixPropose)} : le prix a baissé.
                      </span>
                    )}
                  </div>
                  <Etiquette genre={acquereur.score >= 80 ? 'succes' : 'info'}>
                    {acquereur.score} %<span className="sr-only"> de correspondance</span>
                  </Etiquette>
                </div>
                <PastillesCriteres
                  criteres={acquereur.criteres}
                  bien={bien}
                  recherche={acquereur.projet}
                />
                {enMandat && !lectureSeule && (
                  <div>
                    <Bouton
                      variante="secondaire"
                      icone="ajouter"
                      disabled={occupe !== null}
                      onClick={() => void proposer(acquereur)}
                    >
                      {acquereur.prixPropose === null ? 'Proposer ce bien' : 'Reproposer ce bien'}
                    </Bouton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Carte>
  )
}
