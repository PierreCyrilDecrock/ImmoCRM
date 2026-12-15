import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import Icone from '../../components/Icone'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { libelleEtapeAcquereur } from '../acquereurs/pipeline-acquereur'
import { ADRESSE_AUTOMATISATIONS } from '../automatisations/regles'
import type { Bien } from '../biens/biens'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { nomComplet } from '../contacts/contacts'
import InitialesRole from '../contacts/InitialesRole'
import { lireReglages } from '../reglages/reglages'
import { initialesDe } from '../saisie/recents'
import PastillesCriteres from './PastillesCriteres'
import {
  listerAcquereursCorrespondants,
  proposerBienCorrespondant,
  type AcquereurCorrespondant,
} from './rapprochement'
import { MARGE_CONSEILLEE } from './score'

type Props = {
  bien: Bien
  version: number
  onChangement: () => void
  lectureSeule?: boolean
  /**
   * Vue d'ensemble de la fiche (maquette b03) : les `limite` meilleurs seulement, en une ligne
   * chacun (« Correspond à 86 % »), et « Voir les 5 › » qui ouvre l'onglet Acquéreurs.
   */
  apercu?: { limite: number; onVoirTout: () => void }
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; acquereurs: AcquereurCorrespondant[] }

/** Statuts pour lesquels chercher des acquéreurs n'a plus de sens. */
const STATUTS_SANS_RAPPROCHEMENT = ['sous_offre', 'vendu', 'retire']

const CLASSES_LIEN_CARTE =
  'inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte'

/**
 * Rubrique « Acquéreurs correspondants » d'une fiche Bien (étape 2.7, mise en page H.10 :
 * maquettes b03 et b04) : les projets d'achat en cours dont la recherche correspond, du
 * meilleur score au moins bon, avec l'état de chaque critère (✓ rempli, ≈ proche, ? à
 * vérifier) et la marge réglée au-dessus du budget. Ceux à qui le bien a déjà été proposé n'y
 * sont plus, sauf après une baisse de prix. « Proposer » l'ajoute à leur sélection et crée la
 * tâche de contact, une fois le mandat signé ; avant, la liste sert d'argument pour le
 * décrocher.
 */
export default function AcquereursCorrespondants({
  bien,
  version,
  onChangement,
  lectureSeule = false,
  apercu,
}: Props) {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [marge, setMarge] = useState<number | null>(null)
  const [relecture, setRelecture] = useState(0)
  const [occupe, setOccupe] = useState<string | null>(null)
  const sansObjet = STATUTS_SANS_RAPPROCHEMENT.includes(bien.statut) || bien.archived_at !== null
  const enMandat = bien.statut === 'en_mandat'
  const complete = apercu === undefined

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

  // La marge rappelée au-dessus de la liste (onglet Acquéreurs seulement) : une lecture des
  // réglages, la valeur conseillée si elle échoue.
  useEffect(() => {
    if (sansObjet || !complete) return
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (!actif) return
      setMarge(
        resultat.ok
          ? (resultat.donnees.automatisations.rapprochement.delais.marge ?? MARGE_CONSEILLEE)
          : MARGE_CONSEILLEE,
      )
    })
    return () => {
      actif = false
    }
  }, [sansObjet, complete])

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

  const tous = etat.phase === 'pret' ? etat.acquereurs : []
  const montres = apercu === undefined ? tous : tous.slice(0, apercu.limite)
  const voirTout =
    apercu !== undefined && tous.length > apercu.limite ? (
      <button type="button" onClick={apercu.onVoirTout} className={CLASSES_LIEN_CARTE}>
        Voir les {tous.length}
        <Icone nom="chevron" className="size-4" />
      </button>
    ) : undefined

  const boutonProposer = (acquereur: AcquereurCorrespondant) =>
    enMandat &&
    !lectureSeule && (
      <Bouton
        variante="secondaire"
        icone="ajouter"
        disabled={occupe !== null}
        aria-label={`${acquereur.prixPropose === null ? 'Proposer' : 'Reproposer'} ce bien${
          acquereur.contact === null ? '' : ` à ${nomComplet(acquereur.contact)}`
        }`}
        onClick={() => void proposer(acquereur)}
      >
        {acquereur.prixPropose === null ? 'Proposer' : 'Reproposer'}
      </Bouton>
    )

  return (
    <Carte titre="Acquéreurs correspondants" action={voirTout}>
      {complete && marge !== null && (
        <p className="mb-2 text-sm text-encre-douce">
          Marge au-dessus du budget : {marge} % (
          <Link to={ADRESSE_AUTOMATISATIONS} className={CLASSES_LIEN}>
            Réglages
          </Link>
          )
        </p>
      )}
      {etat.phase === 'chargement' && <p className="text-sm text-encre-douce">Calcul en cours…</p>}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">
          Les acquéreurs correspondants n'ont pas pu être calculés. {etat.message}
        </Message>
      )}
      {etat.phase === 'pret' && tous.length === 0 && (
        <p className="text-sm text-encre-douce">
          Aucun acquéreur en cours ne recherche ce bien, ou il leur a déjà été proposé.
        </p>
      )}
      {montres.length > 0 && (
        <>
          {!enMandat && (
            <p className="mb-2 text-sm text-encre-douce">
              Un argument pour le mandat : ces acquéreurs le recherchent. Vous pourrez le leur
              proposer une fois le mandat signé.
            </p>
          )}
          <ul className="-mx-4 divide-y divide-bord md:-mx-5">
            {montres.map((acquereur) => {
              const nom =
                acquereur.contact === null ? 'Contact introuvable' : nomComplet(acquereur.contact)
              return (
                <li
                  key={acquereur.projet.id}
                  className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3 md:px-5"
                >
                  <InitialesRole initiales={initialesDe(nom)} teinte="acquereur" />
                  <div className="flex min-w-[10rem] flex-1 flex-col gap-1.5">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <Link
                        to={`/projets/acquereurs/${acquereur.projet.id}`}
                        className={`${CLASSES_LIEN} break-words`}
                      >
                        {nom}
                      </Link>
                      {complete ? (
                        <Etiquette genre={acquereur.score >= 80 ? 'succes' : 'info'}>
                          {acquereur.score} %<span className="sr-only"> de correspondance</span>
                        </Etiquette>
                      ) : (
                        <span className="text-sm text-encre-douce">
                          Correspond à {acquereur.score} %
                        </span>
                      )}
                    </p>
                    {complete && (
                      <span className="text-sm text-encre-douce">
                        {libelleEtapeAcquereur(acquereur.projet.etape)}
                        {acquereur.projet.budget_max !== null &&
                          ` · budget ${formaterPrix(acquereur.projet.budget_max)}`}
                      </span>
                    )}
                    {acquereur.prixPropose !== null && (
                      <span className="text-sm text-encre">
                        Déjà proposé à {formaterPrix(acquereur.prixPropose)} : le prix a baissé.
                      </span>
                    )}
                    {complete && (
                      <PastillesCriteres
                        criteres={acquereur.criteres}
                        bien={bien}
                        recherche={acquereur.projet}
                      />
                    )}
                  </div>
                  <div className="shrink-0">{boutonProposer(acquereur)}</div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Carte>
  )
}
