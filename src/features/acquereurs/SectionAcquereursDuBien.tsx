import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import LienBouton from '../../components/LienBouton'
import Message from '../../components/Message'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { tempsEcoule } from '../aujourdhui/journee'
import type { Bien } from '../biens/biens'
import { derniereVisite, ligneDejaPropose, type VisiteDuBien } from '../biens/fiche-bien'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { nomComplet } from '../contacts/contacts'
import InitialesRole from '../contacts/InitialesRole'
import { initialesDe } from '../saisie/recents'
import {
  genreReaction,
  libelleReaction,
  listerPropositionsDuBien,
  listerVisitesDuBien,
  type PropositionDuBien,
} from './biens-proposes'
import DemandeEntrante from './DemandeEntrante'
import {
  genreEtatAcquereur,
  libelleEtapeAcquereur,
  libelleEtatAcquereur,
  resumeOrigine,
} from './pipeline-acquereur'
import { listerDemandesSurBien, type ProjetAcquereurAffiche } from './projets-acquereurs'

type Props = {
  bien: Bien
  lectureSeule?: boolean
  /** Change après chaque geste de la fiche (un bien proposé) : les rubriques se relisent. */
  version?: number
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      propositions: PropositionDuBien[]
      demandes: ProjetAcquereurAffiche[]
      /** Demandes dont le bien a déjà été proposé à leur auteur : elles sont listées plus haut. */
      demandesProposees: number
      visites: VisiteDuBien[]
    }

/**
 * Deux rubriques de l'onglet Acquéreurs d'une fiche Bien (maquette b04, étape H.10) :
 * « Déjà proposé » (à qui le bien a été proposé, sa réaction, s'il l'a visité, la raison d'un
 * refus ; « Ouvrir le projet ») et « Demandes reçues pour ce bien » (qui, par où, depuis
 * quand ; « Qualifier » tant que la demande est à l'étape Demande), avec « Demande sur ce
 * bien ». Les comptes rendus de visite sont dans le journal du bien.
 */
export default function SectionAcquereursDuBien({
  bien,
  lectureSeule = false,
  version = 0,
}: Props) {
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [demande, setDemande] = useState(false)
  const aujourdhui = dateDuJour()

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      listerPropositionsDuBien(client, bien.id),
      listerDemandesSurBien(client, bien.id),
      listerVisitesDuBien(client, bien.id),
    ]).then(([propositions, demandes, visites]) => {
      if (!actif) return
      if (!propositions.ok) setEtat({ phase: 'erreur', message: propositions.erreur.message })
      else if (!demandes.ok) setEtat({ phase: 'erreur', message: demandes.erreur.message })
      else {
        // Une demande déjà suivie d'une proposition n'apparaît qu'une fois.
        const proposes = new Set(propositions.donnees.map((p) => p.propose.projet_acquereur_id))
        setEtat({
          phase: 'pret',
          propositions: propositions.donnees,
          demandes: demandes.donnees.filter((d) => !proposes.has(d.id)),
          demandesProposees: demandes.donnees.filter((d) => proposes.has(d.id)).length,
          // Sans les visites, les lignes ne disent simplement pas « visité ».
          visites: visites.ok ? visites.donnees : [],
        })
      }
    })
    return () => {
      actif = false
    }
  }, [bien.id, version])

  if (etat.phase === 'chargement') {
    return (
      <Carte titre="Déjà proposé">
        <p className="text-sm text-encre-douce">Chargement…</p>
      </Carte>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Carte titre="Déjà proposé">
        <Message genre="erreur">Les acquéreurs n'ont pas pu être lus. {etat.message}</Message>
      </Carte>
    )
  }

  const maintenant = new Date()

  return (
    <>
      <Carte titre="Déjà proposé">
        {etat.propositions.length === 0 ? (
          <p className="text-sm text-encre-douce">Ce bien n'a encore été proposé à personne.</p>
        ) : (
          <ul className="-mx-4 divide-y divide-bord md:-mx-5">
            {etat.propositions.map(({ id, propose, contact, projet }) => {
              const nom = contact === null ? 'Contact introuvable' : nomComplet(contact)
              const visite =
                projet === null
                  ? null
                  : derniereVisite(etat.visites, {
                      projetId: projet.id,
                      contactId: contact?.id ?? null,
                    })
              return (
                <li
                  key={id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-5"
                >
                  <InitialesRole initiales={initialesDe(nom)} teinte="acquereur" />
                  <div className="flex min-w-[10rem] flex-1 flex-col">
                    <span className="text-base font-semibold break-words text-encre">{nom}</span>
                    <span className="text-sm text-encre-douce">
                      {ligneDejaPropose(propose, visite, aujourdhui)}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {visite !== null && <Etiquette genre="info">Visité</Etiquette>}
                    <Etiquette genre={genreReaction(propose.reaction)}>
                      {libelleReaction(propose.reaction)}
                    </Etiquette>
                    {projet !== null && (
                      <LienBouton icone="chevron" vers={`/projets/acquereurs/${projet.id}`}>
                        Ouvrir le projet
                      </LienBouton>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Carte>

      <Carte titre="Demandes reçues pour ce bien">
        {etat.demandes.length === 0 ? (
          <p className="text-sm text-encre-douce">
            {etat.demandesProposees > 0
              ? 'Les personnes qui ont demandé ce bien figurent ci-dessus, dans « Déjà proposé ».'
              : "Aucune demande d'acquéreur ne porte sur ce bien."}
          </p>
        ) : (
          <ul className="-mx-4 divide-y divide-bord md:-mx-5">
            {etat.demandes.map(({ id, projet, contact }) => {
              const nom = contact === null ? 'Contact introuvable' : nomComplet(contact)
              const aQualifier = projet.etat === 'actif' && projet.etape === 'demande'
              const origine = resumeOrigine(projet)
              const recue = tempsEcoule(projet.recue_le ?? projet.created_at, maintenant)
              return (
                <li
                  key={id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-5"
                >
                  <InitialesRole initiales={initialesDe(nom)} teinte="acquereur" />
                  <div className="flex min-w-[10rem] flex-1 flex-col">
                    <Link
                      to={`/projets/acquereurs/${id}`}
                      className={`${CLASSES_LIEN} break-words`}
                    >
                      {nom}
                    </Link>
                    <span className="text-sm text-encre-douce">
                      {[
                        origine === '' ? null : origine,
                        recue === '' ? null : `reçue ${recue}`,
                        aQualifier
                          ? 'pas encore qualifiée'
                          : projet.etat === 'actif'
                            ? libelleEtapeAcquereur(projet.etape)
                            : null,
                      ]
                        .filter((morceau) => morceau !== null)
                        .join(' · ')}
                    </span>
                  </div>
                  {aQualifier && !lectureSeule ? (
                    <LienBouton icone="chevron" vers={`/projets/acquereurs/${id}`}>
                      Qualifier
                    </LienBouton>
                  ) : (
                    <Etiquette genre={genreEtatAcquereur(projet.etat)}>
                      {libelleEtatAcquereur(projet.etat)}
                    </Etiquette>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {!lectureSeule && (
          <div className="mt-3">
            <Bouton variante="secondaire" icone="ajouter" onClick={() => setDemande(true)}>
              Demande sur ce bien
            </Bouton>
          </div>
        )}
        {demande && <DemandeEntrante bien={bien} onFermer={() => setDemande(false)} />}
      </Carte>
    </>
  )
}
