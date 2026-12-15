import { useEffect, useState, type ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Message from '../../components/Message'
import SuiteListe from '../../components/SuiteListe'
import { dateDuJour, formaterDateCourte } from '../../lib/dates'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { exigerSupabase } from '../../lib/supabase'
import {
  lirePageActivites,
  TAILLE_PAGE_ACTIVITES,
  type ActiviteAffichee,
} from '../activites/activites'
import FilActivites from '../activites/FilActivites'
import { nomComplet, type Contact } from '../contacts/contacts'
import { INDICATEURS, semainesDeLaPeriode, type CleIndicateur } from './effort'
import { lireAppelsProspection, lireNouveauxContacts, TYPE_DU_JOURNAL } from './effort-dossiers'
import type { ClePeriodeTableau } from './pilotage'
import PageIndicateur, { LigneDossier, ListeDossiers } from './PageIndicateur'

type Props = {
  cle: CleIndicateur
  periode: ClePeriodeTableau
  onPeriode: (cle: ClePeriodeTableau) => void
}

type Lecture<D> =
  { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; lignes: D[] }

/** Lignes montrées à la fois dans une liste lue d'un coup. */
const PAR_PAGE = 50

/** Ce que compte chaque tuile, en une phrase. */
const EXPLICATIONS: Record<CleIndicateur, string> = {
  appels:
    'Les appels sans projet lié, à une personne qui n’avait encore ni projet de vente ni projet d’achat ce jour-là (notaires exceptés).',
  portes: 'Les activités « Porte-à-porte » du journal, mode terrain compris.',
  contacts: 'Les fiches créées sur la période, archivées comprises, hors fiches fusionnées.',
  estimations: 'Les activités « Estimation » du journal.',
}

const lirePageJournal: LecteurPage<ActiviteAffichee> = (cle, debut, compter) => {
  const [type, min, max] = JSON.parse(cle) as ['porte_a_porte' | 'estimation', string, string]
  return lirePageActivites(exigerSupabase(), {
    critere: { type, bornes: { min, max } },
    debut,
    compter,
  })
}

/** Les portes ou les estimations, lues comme le journal, page par page. */
function ListeJournal({
  type,
  debut,
  fin,
  rendu,
}: {
  type: 'porte_a_porte' | 'estimation'
  debut: string
  fin: string
  rendu: (nombre: number | undefined, contenu: ReactNode) => ReactNode
}) {
  const aujourdhui = dateDuJour()
  const [version, setVersion] = useState(0)
  const liste = useListePaginee(
    JSON.stringify([type, debut, fin, version]),
    lirePageJournal,
    TAILLE_PAGE_ACTIVITES,
  )
  if (liste.chargement) return rendu(undefined, <EtatChargement />)
  if (liste.erreur !== null) {
    return rendu(
      undefined,
      <Message genre="erreur">La liste n’a pas pu être lue. {liste.erreur}</Message>,
    )
  }
  const nombre = liste.total ?? liste.lignes.length
  return rendu(
    nombre,
    liste.lignes.length === 0 ? (
      <EtatVide titre="Rien sur cette période">Aucune activité de ce type sur la période.</EtatVide>
    ) : (
      <>
        <div className="rounded-2xl bg-surface px-4 py-2 ring-1 ring-bord">
          <FilActivites
            activites={liste.lignes}
            aujourdhui={aujourdhui}
            onChangement={() => setVersion((v) => v + 1)}
          />
        </div>
        <SuiteListe
          resteALire={liste.resteALire}
          suiteEnCours={liste.suiteEnCours}
          erreurSuite={liste.erreurSuite}
          chargerSuite={liste.chargerSuite}
        />
      </>
    ),
  )
}

/**
 * Les dossiers d'une tuile de l'onglet Effort (étape H.15) : les appels de prospection, les
 * portes frappées, les nouveaux contacts ou les estimations de la période, comptés comme le
 * fait la tuile (semaines entières, du lundi au dimanche).
 */
export default function ListeEffort({ cle, periode, onPeriode }: Props) {
  const aujourdhui = dateDuJour()
  const semaines = semainesDeLaPeriode(periode, aujourdhui)
  const indicateur = INDICATEURS.find((i) => i.cle === cle)
  const titre = indicateur?.libelle ?? 'Effort'
  const type = TYPE_DU_JOURNAL[cle]
  const [appels, setAppels] = useState<Lecture<ActiviteAffichee>>({ phase: 'chargement' })
  const [contacts, setContacts] = useState<Lecture<Contact>>({ phase: 'chargement' })
  const [montres, setMontres] = useState(PAR_PAGE)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (cle !== 'appels' && cle !== 'contacts') return
    let actif = true
    const client = exigerSupabase()
    const bornes = { debut: semaines.debut, fin: semaines.fin }
    if (cle === 'appels') {
      void lireAppelsProspection(client, bornes).then((r) => {
        if (actif)
          setAppels(
            r.ok
              ? { phase: 'pret', lignes: r.donnees }
              : { phase: 'erreur', message: r.erreur.message },
          )
      })
    } else {
      void lireNouveauxContacts(client, bornes).then((r) => {
        if (actif)
          setContacts(
            r.ok
              ? { phase: 'pret', lignes: r.donnees }
              : { phase: 'erreur', message: r.erreur.message },
          )
      })
    }
    return () => {
      actif = false
    }
  }, [cle, semaines.debut, semaines.fin, version])

  const sousTitre = (
    <>
      Du {formaterDateCourte(semaines.debut, aujourdhui)} au{' '}
      {formaterDateCourte(semaines.fin, aujourdhui)}
      {semaines.nombre > 1 ? ` (${semaines.nombre} semaines)` : ''}. {EXPLICATIONS[cle]}
    </>
  )

  const page = (nombre: number | undefined, contenu: ReactNode) => (
    <PageIndicateur
      onglet="effort"
      periode={periode}
      titre={titre}
      nombre={nombre}
      sousTitre={sousTitre}
      onPeriode={(suivante) => {
        setMontres(PAR_PAGE)
        onPeriode(suivante)
      }}
    >
      {contenu}
    </PageIndicateur>
  )

  if (type !== undefined) {
    return <ListeJournal type={type} debut={semaines.debut} fin={semaines.fin} rendu={page} />
  }

  const lecture = cle === 'appels' ? appels : contacts
  if (lecture.phase === 'chargement') return page(undefined, <EtatChargement />)
  if (lecture.phase === 'erreur') {
    return page(
      undefined,
      <Message genre="erreur">La liste n’a pas pu être lue. {lecture.message}</Message>,
    )
  }
  const total = lecture.lignes.length
  const suite =
    total > montres ? (
      <div>
        <Bouton variante="secondaire" onClick={() => setMontres((m) => m + PAR_PAGE)}>
          Afficher les {Math.min(PAR_PAGE, total - montres)} suivants
        </Bouton>
      </div>
    ) : null

  if (total === 0) {
    return page(
      0,
      <EtatVide titre="Rien sur cette période">Aucune ligne ne compose ce chiffre.</EtatVide>,
    )
  }

  if (cle === 'appels' && appels.phase === 'pret') {
    return page(
      total,
      <>
        <div className="rounded-2xl bg-surface px-4 py-2 ring-1 ring-bord">
          <FilActivites
            activites={appels.lignes.slice(0, montres)}
            aujourdhui={aujourdhui}
            onChangement={() => setVersion((v) => v + 1)}
          />
        </div>
        {suite}
      </>,
    )
  }

  return page(
    total,
    <>
      <ListeDossiers>
        {contacts.phase === 'pret' &&
          contacts.lignes
            .slice(0, montres)
            .map((contact) => (
              <LigneDossier
                key={contact.id}
                titre={nomComplet(contact)}
                detail={`Fiche créée le ${formaterDateCourte(dateDuJour(new Date(contact.created_at)), aujourdhui)}${
                  contact.archived_at === null ? '' : ' · archivée'
                }`}
                vers={`/contacts/${contact.id}`}
              />
            ))}
      </ListeDossiers>
      {suite}
    </>,
  )
}
