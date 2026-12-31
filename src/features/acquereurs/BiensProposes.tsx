import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import ChoixPropositions from '../../components/ChoixPropositions'
import Etiquette from '../../components/Etiquette'
import FenetreModale from '../../components/FenetreModale'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterDate, formaterJourMois } from '../../lib/dates'
import {
  POINTS_NEGATIFS,
  PROPOSITION_VIDE,
  propositionDepuis,
  texteRaisonRefus,
} from '../../lib/propositions'
import { exigerSupabase } from '../../lib/supabase'
import { adresseBien, resumeBien, type Bien } from '../biens/biens'
import SelecteurBien from '../biens/SelecteurBien'
import {
  changerReaction,
  genreReaction,
  libelleReaction,
  LONGUEUR_MAX_RAISON_REFUS,
  preparerReaction,
  proposerBien,
  REACTIONS,
  refusDapresVisite,
  retirerBienPropose,
  type BienProposeAffiche,
  type RaisonRefus,
  type Reaction,
} from './biens-proposes'
import PlanifierVisite from './PlanifierVisite'
import { CLASSES_LIEN } from '../contacts/coordonnees'

type Props = {
  projetId: string
  proposes: readonly BienProposeAffiche[]
  /** Projet hors du pipeline ou archivé : la sélection se consulte seulement. */
  lectureSeule: boolean
  onChangement: () => void
  /** Le titre de la rubrique (« Sélection » sur l'onglet Biens proposés, étape H.12). */
  titre?: string
}

/** La fenêtre « Bien refusé » ; `visiteLe` : la visite d'après laquelle elle est préremplie. */
type Refus = { id: string; raison: RaisonRefus; visiteLe?: string; erreur?: string }

/**
 * Rubrique « Biens proposés » d'un projet acquéreur : la sélection, la réaction de
 * l'acquéreur à chaque bien (intéressé, à visiter, refusé avec la raison), l'ajout d'un bien
 * et la planification d'une visite.
 */
export default function BiensProposes({
  projetId,
  proposes,
  lectureSeule,
  onChangement,
  titre = 'Biens proposés',
}: Props) {
  const { notifier } = useNotifications()
  const [ajout, setAjout] = useState(false)
  const [occupe, setOccupe] = useState<string | null>(null)
  const [refus, setRefus] = useState<Refus | null>(null)
  const [retrait, setRetrait] = useState<BienProposeAffiche | null>(null)
  const [visite, setVisite] = useState<{ bien: Bien | null } | null>(null)

  async function proposer(bien: Bien) {
    setAjout(false)
    setOccupe('ajout')
    const resultat = await proposerBien(exigerSupabase(), projetId, bien.id)
    setOccupe(null)
    if (!resultat.ok) {
      notifier('erreur', `Le bien n'a pas pu être ajouté. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', `Bien proposé : ${bien.adresse}`)
    onChangement()
  }

  async function reagir(
    id: string,
    reaction: Reaction | null,
    raison: RaisonRefus = PROPOSITION_VIDE,
  ) {
    const preparation = preparerReaction(reaction, raison)
    if (!preparation.ok) {
      setRefus((actuel) => (actuel === null ? null : { ...actuel, erreur: preparation.erreur }))
      return
    }
    setOccupe(id)
    const resultat = await changerReaction(exigerSupabase(), id, preparation.valeurs)
    setOccupe(null)
    setRefus(null)
    if (!resultat.ok) {
      notifier('erreur', `La réaction n'a pas pu être notée. ${resultat.erreur.message}`)
      return
    }
    onChangement()
  }

  /** La raison déjà notée, sinon les points négatifs de la dernière visite de ce bien. */
  async function ouvrirRefus({ id, propose }: BienProposeAffiche) {
    const raison = propositionDepuis(
      POINTS_NEGATIFS,
      propose.raison_refus_choix,
      propose.raison_refus,
    )
    if (propose.reaction === 'refuse') {
      setRefus({ id, raison })
      return
    }
    setOccupe(id)
    const visitee = await refusDapresVisite(exigerSupabase(), projetId, propose.bien_id)
    setOccupe(null)
    setRefus(
      visitee === null ? { id, raison } : { id, raison: visitee.raison, visiteLe: visitee.date },
    )
  }

  async function retirer(affiche: BienProposeAffiche) {
    setOccupe(affiche.id)
    const resultat = await retirerBienPropose(exigerSupabase(), affiche.id)
    setOccupe(null)
    setRetrait(null)
    if (!resultat.ok) {
      notifier('erreur', `Le retrait a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Bien retiré de la sélection')
    onChangement()
  }

  return (
    <Carte titre={`${titre}${proposes.length === 0 ? '' : ` · ${proposes.length}`}`}>
      {proposes.length === 0 ? (
        <p className="text-sm text-encre-douce">
          Aucun bien proposé. Les biens envoyés à l'acquéreur s'ajoutent ici, avec sa réaction.
        </p>
      ) : (
        <ul className="-mx-4 divide-y divide-bord md:-mx-5">
          {proposes.map((affiche) => {
            const { propose, bien } = affiche
            return (
              <li key={affiche.id} className="flex flex-col gap-2 px-4 py-3 md:px-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    {bien === null ? (
                      <span className="text-encre">Bien introuvable</span>
                    ) : (
                      <Link to={`/biens/${bien.id}`} className={`${CLASSES_LIEN} break-words`}>
                        {adresseBien(bien)}
                      </Link>
                    )}
                    <span className="block text-sm text-encre-douce">
                      {[
                        bien === null ? '' : resumeBien(bien),
                        `proposé le ${formaterDate(propose.propose_le)}`,
                      ]
                        .filter((morceau) => morceau !== '')
                        .join(' · ')}
                    </span>
                    {propose.reaction === 'refuse' && texteRaisonRefus(propose) !== '' && (
                      <span className="block text-sm break-words text-encre">
                        Refusé : {texteRaisonRefus(propose)}
                      </span>
                    )}
                  </div>
                  <Etiquette genre={genreReaction(propose.reaction)}>
                    {libelleReaction(propose.reaction)}
                  </Etiquette>
                </div>
                {!lectureSeule && (
                  <div className="flex flex-wrap items-center gap-2">
                    {REACTIONS.map((option) => (
                      <Pastille
                        key={option.valeur}
                        choisie={propose.reaction === option.valeur}
                        onClick={() => {
                          if (occupe !== null) return
                          if (option.valeur === 'refuse') {
                            void ouvrirRefus(affiche)
                          } else {
                            void reagir(
                              affiche.id,
                              propose.reaction === option.valeur ? null : option.valeur,
                            )
                          }
                        }}
                      >
                        {option.libelle}
                      </Pastille>
                    ))}
                    {propose.reaction !== 'refuse' && bien !== null && (
                      <Bouton
                        variante="discret"
                        icone="horloge"
                        onClick={() => setVisite({ bien })}
                      >
                        Planifier une visite
                      </Bouton>
                    )}
                    <Bouton variante="discret" onClick={() => setRetrait(affiche)}>
                      Retirer
                    </Bouton>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {!lectureSeule && (
        <div className="mt-3 flex flex-col gap-3">
          {ajout ? (
            <>
              <SelecteurBien libelle="Chercher le bien à proposer" autoFocus onChoisir={proposer} />
              <div>
                <Bouton variante="discret" onClick={() => setAjout(false)}>
                  Fermer la recherche
                </Bouton>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Bouton
                variante="secondaire"
                icone="ajouter"
                disabled={occupe === 'ajout'}
                onClick={() => setAjout(true)}
              >
                Proposer un bien
              </Bouton>
              <Bouton
                variante="secondaire"
                icone="horloge"
                onClick={() => setVisite({ bien: null })}
              >
                Planifier une visite
              </Bouton>
            </div>
          )}
        </div>
      )}

      {refus !== null && (
        <FenetreModale
          ouverte
          titre="Bien refusé"
          onFermer={() => setRefus(null)}
          pied={
            <>
              <Bouton
                pleineLargeur
                disabled={occupe !== null}
                onClick={() => void reagir(refus.id, 'refuse', refus.raison)}
              >
                Enregistrer
              </Bouton>
              <Bouton variante="secondaire" pleineLargeur onClick={() => setRefus(null)}>
                Annuler
              </Bouton>
            </>
          }
        >
          <ChoixPropositions
            libelle="Pourquoi ?"
            mention="plusieurs choix possibles, facultatif"
            multiple
            autoFocus
            groupes={POINTS_NEGATIFS}
            valeur={refus.raison}
            onChange={(raison) => setRefus({ ...refus, raison })}
            longueurMax={LONGUEUR_MAX_RAISON_REFUS}
            exemple="Veut un jardin d’au moins 200 m²"
            erreur={refus.erreur}
            aide={
              refus.visiteLe === undefined
                ? 'La raison affine la recherche : elle reste sur la fiche du projet.'
                : `Déjà coché d’après la visite du ${formaterJourMois(refus.visiteLe)}. Vous pouvez corriger.`
            }
          />
        </FenetreModale>
      )}

      <FenetreModale
        ouverte={retrait !== null}
        titre="Retirer ce bien de la sélection ?"
        onFermer={() => setRetrait(null)}
        pied={
          <>
            <Bouton
              pleineLargeur
              disabled={occupe !== null}
              onClick={() => retrait !== null && void retirer(retrait)}
            >
              Retirer
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setRetrait(null)}>
              Annuler
            </Bouton>
          </>
        }
      >
        <p className="text-base text-encre">
          À réserver à un bien proposé par erreur. Un bien qui ne plaît pas se marque plutôt «
          Refusé » : la raison aide à affiner la recherche.
        </p>
      </FenetreModale>

      {visite !== null && (
        <PlanifierVisite
          projetId={projetId}
          proposes={proposes}
          bien={visite.bien}
          onFermer={() => setVisite(null)}
          onFait={() => {
            setVisite(null)
            onChangement()
          }}
        />
      )}
    </Carte>
  )
}
