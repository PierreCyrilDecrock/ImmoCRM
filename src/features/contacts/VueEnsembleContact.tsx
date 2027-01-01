import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import Icone from '../../components/Icone'
import SuiteChangements from '../../components/SuiteChangements'
import { dateDuJour } from '../../lib/dates'
import { ligneDatesFiche } from '../../lib/fiche'
import { lienItineraire, type Cartes } from '../aujourdhui/journee'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import { mentionSuivi } from '../historique/phrases'
import { suiteAccords } from '../historique/suites'
import { useHistorique } from '../historique/use-historique'
import ProchaineAction from '../relances/ProchaineAction'
import type { AppelSansAccord } from './consentement'
import ConsentementContact from './ConsentementContact'
import { adresseComplete, type Contact } from './contacts'
import { sansCoordonnees } from './coordonnees'
import DerniersEchanges from './DerniersEchanges'
import { ligneAccordFiche, type OngletContact } from './fiche-contact'
import LignesCoordonnees from './LignesCoordonnees'
import LignesOrigine from './LignesOrigine'
import ProjetsEnCours from './ProjetsEnCours'

type Props = {
  contact: Contact
  recommandePar: Contact | null
  /** Les appels passés sans accord, les plus récents d'abord. */
  appels: readonly AppelSansAccord[]
  /** L'appel est permis (accord, ou motif noté pour cette visite) : les numéros se composent. */
  appelPermis: boolean
  /** Fiche archivée ou fusionnée : pas de prochaine action à gérer. */
  lectureSeule: boolean
  /** Dès la tablette : la carte « Prochaine action » en grand, gestes en toutes lettres. */
  etendue: boolean
  cartes: Cartes
  /** Change après chaque geste : prochaine action, projets et échanges se relisent. */
  version: number
  onChangement: () => void
  /** « Tout voir », « Toute l'activité › » : l'onglet voulu. */
  onOnglet: (onglet: OngletContact) => void
}

const CHAMPS_ACCORD = ['accord_appel', 'opposition_demarchage', 'client_existant']

const CLASSES_LIEN_CARTE =
  'inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte'

/**
 * L'onglet « Vue d'ensemble » de la fiche Contact (maquette c02, étape H.8), ce qu'on relit
 * avant d'appeler : la prochaine action (ou l'avertissement « Planifier une relance »), puis
 * côte à côte Coordonnées et origine, « À savoir » (étiquettes, notes, l'accord pour être
 * appelé en une ligne, « Détail » dépliant tout le consentement) et « Projets en cours » ;
 * enfin les trois derniers échanges et les dates de la fiche. Il remplace le profil de
 * l'ordinateur et l'onglet Infos du téléphone.
 */
export default function VueEnsembleContact({
  contact,
  recommandePar,
  appels,
  appelPermis,
  lectureSeule,
  etendue,
  cartes,
  version,
  onChangement,
  onOnglet,
}: Props) {
  const [detail, setDetail] = useState(false)
  const idDetail = useId()
  const aujourdhui = dateDuJour()
  // La suite des accords ne se lit qu'au toucher de « Détail ».
  const historique = useHistorique(
    detail ? { objet: 'contacts', ids: [contact.id], champs: CHAMPS_ACCORD } : null,
    version,
  )
  const accords = historique.phase === 'pret' ? suiteAccords(historique.lignes) : []
  const accord = ligneAccordFiche(contact, aujourdhui)
  const adresse = adresseComplete(contact)

  return (
    <>
      {!lectureSeule && (
        <ProchaineAction
          contact={contact}
          version={version}
          onChangement={onChangement}
          etendue={etendue}
        />
      )}

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Carte
          titre="Coordonnées"
          action={
            lectureSeule ? undefined : (
              <Link to={`/contacts/${contact.id}/modifier`} className={CLASSES_LIEN_CARTE}>
                Modifier
              </Link>
            )
          }
        >
          {sansCoordonnees(contact) && (
            <p className="text-sm text-encre-douce">
              Aucune coordonnée pour l'instant. « Modifier » permet d'en ajouter.
            </p>
          )}
          <dl className="-my-2 divide-y divide-bord">
            <LignesCoordonnees
              contact={contact}
              appelPermis={appelPermis}
              empilee
              {...(adresse === '' ? {} : { itineraire: lienItineraire(adresse, cartes) })}
            />
            <LignesOrigine contact={contact} recommandePar={recommandePar} empilee />
          </dl>
        </Carte>

        <Carte titre="À savoir">
          <div className="flex flex-col gap-3">
            {contact.etiquettes.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Étiquettes">
                {contact.etiquettes.map((etiquette) => (
                  <li key={etiquette}>
                    <Etiquette>{etiquette}</Etiquette>
                  </li>
                ))}
              </ul>
            )}
            {contact.notes !== '' && (
              <p className="text-base break-words whitespace-pre-wrap text-encre">
                {contact.notes}
              </p>
            )}
            {contact.etiquettes.length === 0 && contact.notes === '' && (
              <p className="text-sm text-encre-douce">
                Rien de noté. Les étiquettes et les notes s'ajoutent par « Modifier ».
              </p>
            )}
            <div
              className={`flex flex-wrap items-center gap-x-2 rounded-xl py-1 pr-1 pl-3 text-sm ${
                accord.permis ? 'bg-succes-doux text-succes' : 'bg-alerte-doux text-alerte'
              }`}
            >
              <Icone nom={accord.permis ? 'succes' : 'erreur'} className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 py-2 font-semibold">{accord.texte}</span>
              <button
                type="button"
                aria-expanded={detail}
                aria-controls={detail ? idDetail : undefined}
                onClick={() => setDetail((ouvert) => !ouvert)}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
              >
                Détail
                <Icone
                  nom="chevron"
                  className={`size-4 transition-transform ${detail ? 'rotate-90' : ''}`}
                />
              </button>
            </div>
            {detail && (
              <div id={idDetail} className="flex flex-col gap-2">
                <dl className="divide-y divide-bord">
                  <ConsentementContact contact={contact} appels={appels} empilee />
                </dl>
                {historique.phase === 'erreur' && (
                  <HistoriqueIllisible reessayer={historique.reessayer} />
                )}
                {accords.length > 0 && (
                  <section>
                    <h3 className="text-sm font-semibold text-encre">Suite des accords</h3>
                    <SuiteChangements
                      lignes={accords}
                      aujourdhui={aujourdhui}
                      mention={mentionSuivi(contact)}
                    />
                  </section>
                )}
                <p className="text-sm text-encre-douce">
                  Dans le menu « … » : « Exporter la fiche » produit un fichier texte avec tout ce
                  qui est enregistré sur cette personne, à lui remettre si elle le demande ; «
                  Supprimer définitivement » répond à une demande d'effacement.
                </p>
              </div>
            )}
          </div>
        </Carte>

        <div className="md:col-span-2 lg:col-span-1">
          <ProjetsEnCours
            contact={contact}
            version={version}
            onToutVoir={() => onOnglet('projets')}
          />
        </div>
      </div>

      <DerniersEchanges
        lien={{ contactId: contact.id }}
        version={version}
        onToutVoir={() => onOnglet('activite')}
      />

      <p className="text-sm text-encre-douce">{ligneDatesFiche(contact, aujourdhui)}</p>
    </>
  )
}
