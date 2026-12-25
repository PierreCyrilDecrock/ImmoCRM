import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import LienBouton from '../../components/LienBouton'
import Message from '../../components/Message'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { adresseBien } from '../biens/biens'
import { nomComplet } from '../contacts/contacts'
import FenetreAcceptation from './FenetreAcceptation'
import FenetreOffre, { type CibleOffre } from './FenetreOffre'
import FenetreReponseOffre from './FenetreReponseOffre'
import {
  etatOffreAffiche,
  offreExpiree,
  offreOuverte,
  resumeOffre,
  type Offre,
} from './regles-transaction'
import { listerOffres, type OffreAffichee } from './transactions'

type Props = {
  /** D'où l'on saisit les offres, et ce qu'elles peuvent viser. */
  cible: CibleOffre
  /** Le titre de la rubrique (« Offres » ; « Offres sur le bien » sur la fiche d'un bien). */
  titre?: string
  /** Fiche archivée ou projet terminé : la liste se lit seulement. */
  lectureSeule?: boolean
  /** Relu après chaque geste (une offre acceptée change le projet et le bien). */
  version?: number
  onChangement: () => void
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; offres: OffreAffichee[] }

type Fenetre =
  | { genre: 'nouvelle' }
  | { genre: 'reponse'; offre: Offre; reponse: 'refus' | 'contre' }
  | { genre: 'accepter'; offre: Offre }

/**
 * Rubrique « Offres » d'un projet d'achat ou d'un bien : les offres, la plus récente d'abord,
 * avec leur état. Une offre en attente se refuse, reçoit une contre-proposition ou s'accepte
 * (la transaction s'ouvre) ; une offre acceptée mène au dossier de vente.
 */
export default function SectionOffres({
  cible,
  titre = 'Offres',
  lectureSeule = false,
  version = 0,
  onChangement,
}: Props) {
  const aujourdhui = dateDuJour()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [relu, setRelu] = useState(0)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const cle = cible.genre === 'projet' ? cible.projetId : cible.bienId

  useEffect(() => {
    let actif = true
    void listerOffres(
      exigerSupabase(),
      cible.genre === 'projet' ? { projetAcquereurIds: [cle] } : { bienId: cle },
    ).then((lu) => {
      if (!actif) return
      setEtat(
        lu.ok
          ? { phase: 'pret', offres: lu.donnees }
          : { phase: 'erreur', message: lu.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [cible.genre, cle, version, relu])

  const fait = () => {
    setFenetre(null)
    setRelu((v) => v + 1)
    onChangement()
  }

  return (
    <Carte titre={titre}>
      {etat.phase === 'chargement' && <p className="text-sm text-encre-douce">Chargement…</p>}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">Les offres n'ont pas pu être lues. {etat.message}</Message>
      )}
      {etat.phase === 'pret' && etat.offres.length === 0 && (
        <p className="text-sm text-encre-douce">
          Aucune offre pour l’instant. Une offre acceptée ouvre la transaction.
        </p>
      )}
      {etat.phase === 'pret' && etat.offres.length > 0 && (
        <ul className="divide-y divide-bord">
          {etat.offres.map(({ id, offre, bien, acquereur, transaction, venteEnCours }) => {
            const ouverte = offreOuverte(offre) && !lectureSeule
            const affiche = etatOffreAffiche(offre, transaction)
            const expiree = offreExpiree(offre, aujourdhui)
            return (
              <li key={id} className="flex flex-col gap-1 py-3">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Etiquette genre={affiche.genre}>{affiche.libelle}</Etiquette>
                  {expiree && <Etiquette genre="alerte">Validité dépassée</Etiquette>}
                  <span className="min-w-0 text-base break-words text-encre">
                    {cible.genre === 'projet'
                      ? bien === null
                        ? 'Bien introuvable'
                        : adresseBien(bien)
                      : acquereur === null
                        ? 'Acquéreur introuvable'
                        : nomComplet(acquereur)}
                  </span>
                </p>
                <p className="text-sm text-encre-douce">{resumeOffre(offre)}</p>
                {offre.conditions !== '' && (
                  <p className="text-sm break-words whitespace-pre-wrap text-encre-douce">
                    Conditions : {offre.conditions}
                  </p>
                )}
                {offre.details !== '' && (
                  <p className="text-sm break-words whitespace-pre-wrap text-encre-douce">
                    {offre.details}
                  </p>
                )}
                {ouverte && venteEnCours && (
                  <p className="text-sm text-encre-douce">
                    Une vente est déjà en cours sur ce bien : cette offre ne peut s’accepter
                    qu’après son annulation.
                  </p>
                )}
                {ouverte && (
                  <div className="mt-1 flex flex-wrap gap-2">
                    {!venteEnCours && (
                      <Bouton onClick={() => setFenetre({ genre: 'accepter', offre })}>
                        {offre.etat === 'contre_proposition'
                          ? 'Contre-proposition acceptée…'
                          : 'Accepter…'}
                      </Bouton>
                    )}
                    {offre.etat === 'en_cours' && (
                      <Bouton
                        variante="secondaire"
                        onClick={() => setFenetre({ genre: 'reponse', offre, reponse: 'contre' })}
                      >
                        Contre-proposition…
                      </Bouton>
                    )}
                    <Bouton
                      variante="secondaire"
                      onClick={() => setFenetre({ genre: 'reponse', offre, reponse: 'refus' })}
                    >
                      Refuser…
                    </Bouton>
                  </div>
                )}
                {transaction !== null && (
                  <div className="mt-1">
                    <LienBouton
                      variante="secondaire"
                      icone="document"
                      vers={`/ventes/${transaction.id}`}
                    >
                      Dossier de vente
                    </LienBouton>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!lectureSeule && (
        <div className="mt-3">
          <Bouton
            variante="secondaire"
            icone="ajouter"
            onClick={() => setFenetre({ genre: 'nouvelle' })}
          >
            Nouvelle offre
          </Bouton>
        </div>
      )}

      {fenetre?.genre === 'nouvelle' && (
        <FenetreOffre cible={cible} onFermer={() => setFenetre(null)} onFait={fait} />
      )}
      {fenetre?.genre === 'reponse' && (
        <FenetreReponseOffre
          offre={fenetre.offre}
          reponse={fenetre.reponse}
          onFermer={() => setFenetre(null)}
          onFait={fait}
        />
      )}
      {fenetre?.genre === 'accepter' && (
        <FenetreAcceptation offre={fenetre.offre} onFermer={() => setFenetre(null)} onFait={fait} />
      )}
    </Carte>
  )
}
