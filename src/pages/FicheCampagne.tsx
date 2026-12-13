import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import LienBouton from '../components/LienBouton'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import MenuActions from '../components/MenuActions'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import FenetreAnnonce from '../features/campagnes/FenetreAnnonce'
import FenetreCampagne from '../features/campagnes/FenetreCampagne'
import {
  BILAN_VIDE,
  formaterTaux,
  libelleReponsePige,
  libelleTypeCampagne,
  lireAnnonces,
  lireContactsCampagne,
  lirePortes,
  ordonnerAnnonces,
  periodeCampagne,
  phraseSuiviAnnonce,
  portesARevoir,
  rattacherContact,
  RESULTATS_PORTE,
  retirerCampagne,
  tauxRetour,
  titreAnnonce,
  type AnnoncePige,
  type BilanCampagne,
  type Campagne,
  type Porte,
} from '../features/campagnes/campagnes'
import { useCampagnes } from '../features/campagnes/lecture-campagnes'
import { nomComplet, type Contact } from '../features/contacts/contacts'
import SelecteurContact from '../features/contacts/SelecteurContact'
import { useZones } from '../features/zones/lecture-zones'
import type { Zone } from '../features/zones/zones'
import { dateDuJour, formaterDateCourte } from '../lib/dates'
import { titreTransmis } from '../lib/navigation'
import { formaterNombre, formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Chiffre = { libelle: string; valeur: string; aide?: string }

/** Les chiffres du bilan, selon le type : effort, contacts, retour, estimations, mandats. */
function chiffresBilan(campagne: Campagne, bilan: BilanCampagne): Chiffre[] {
  const contacts = {
    libelle: bilan.contacts > 1 ? 'contacts' : 'contact',
    valeur: formaterNombre(bilan.contacts),
  }
  const suite: Chiffre[] = [
    {
      libelle: bilan.estimations > 1 ? 'estimations' : 'estimation',
      valeur: formaterNombre(bilan.estimations),
    },
    { libelle: bilan.mandats > 1 ? 'mandats' : 'mandat', valeur: formaterNombre(bilan.mandats) },
  ]
  switch (campagne.type) {
    case 'boitage': {
      const taux = tauxRetour(bilan.contacts, campagne.exemplaires)
      return [
        {
          libelle: 'exemplaires',
          valeur: campagne.exemplaires === null ? '—' : formaterNombre(campagne.exemplaires),
        },
        contacts,
        {
          libelle: 'taux de retour',
          valeur: taux === null ? '—' : formaterTaux(taux),
          aide: taux === null ? 'Indiquez le nombre d’exemplaires distribués.' : undefined,
        },
        ...suite,
      ]
    }
    case 'porte_a_porte':
      return [
        { libelle: bilan.portes > 1 ? 'portes' : 'porte', valeur: formaterNombre(bilan.portes) },
        contacts,
        ...suite,
      ]
    case 'pige':
      return [
        {
          libelle: bilan.annonces > 1 ? 'annonces' : 'annonce',
          valeur: formaterNombre(bilan.annonces),
        },
        { libelle: bilan.appels > 1 ? 'appels' : 'appel', valeur: formaterNombre(bilan.appels) },
        { libelle: 'rendez-vous', valeur: formaterNombre(bilan.rendezVous) },
        contacts,
        ...suite,
      ]
    default:
      return [
        { libelle: bilan.appels > 1 ? 'appels' : 'appel', valeur: formaterNombre(bilan.appels) },
        contacts,
        ...suite,
      ]
  }
}

/** Les portes à revoir d'un porte-à-porte, par rue et numéro. */
function PortesARevoir({ campagne, zones }: { campagne: Campagne; zones: readonly Zone[] }) {
  const [portes, setPortes] = useState<Porte[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const aujourdhui = dateDuJour()

  useEffect(() => {
    let actif = true
    void lirePortes(exigerSupabase(), campagne.id).then((resultat) => {
      if (!actif) return
      if (resultat.ok) setPortes(portesARevoir(resultat.donnees))
      else setErreur(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [campagne.id])

  if (erreur !== null)
    return <Message genre="erreur">Les portes n’ont pas pu être lues. {erreur}</Message>
  if (portes === null || portes.length === 0) return null
  return (
    <section className="flex flex-col gap-2" aria-labelledby="portes-a-revoir">
      <h2 id="portes-a-revoir" className="text-lg font-semibold text-encre">
        Portes à revoir
        <span className="ml-2 text-base font-normal text-encre-douce tabular-nums">
          {portes.length}
        </span>
      </h2>
      <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
        {portes.map((p) => (
          <li key={p.id} className="flex min-h-12 items-center gap-3 px-4 py-2 text-base">
            <span className="font-semibold text-encre tabular-nums">
              {p.porte_numero || 's. n.'}
            </span>
            <span className="min-w-0 flex-1 truncate text-encre">
              {zones.find((z) => z.id === p.zone_id)?.nom ?? 'Rue retirée'}
            </span>
            <span className="text-sm text-encre-douce">
              {formaterDateCourte(p.date_activite, aujourdhui)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Les annonces d'une campagne de pige. */
function AnnoncesCampagne({ campagne, zones }: { campagne: Campagne; zones: Zone[] }) {
  const navigate = useNavigate()
  const aujourdhui = dateDuJour()
  const [annonces, setAnnonces] = useState<AnnoncePige[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [creation, setCreation] = useState(false)

  useEffect(() => {
    let actif = true
    void lireAnnonces(exigerSupabase(), campagne.id).then((resultat) => {
      if (!actif) return
      if (resultat.ok) setAnnonces(ordonnerAnnonces(resultat.donnees, aujourdhui))
      else setErreur(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [campagne.id, aujourdhui])

  return (
    <section className="flex flex-col gap-2" aria-labelledby="annonces-campagne">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="annonces-campagne" className="text-lg font-semibold text-encre">
          Annonces
        </h2>
        <Bouton variante="secondaire" icone="ajouter" onClick={() => setCreation(true)}>
          Nouvelle annonce
        </Bouton>
      </div>
      {erreur !== null ? (
        <Message genre="erreur">Les annonces n’ont pas pu être lues. {erreur}</Message>
      ) : annonces === null ? (
        <EtatChargement />
      ) : annonces.length === 0 ? (
        <p className="text-base text-encre-douce">Aucune annonce dans cette campagne.</p>
      ) : (
        <Liste>
          {annonces.map((a) => {
            const titre = titreAnnonce(a, zones.find((z) => z.id === a.zone_id)?.nom ?? null)
            return (
              <LigneListe
                key={a.id}
                icone="biens"
                titre={titre}
                titreFiche={titre}
                finTitre={
                  a.reponse === '' ? undefined : (
                    <Etiquette>{libelleReponsePige(a.reponse)}</Etiquette>
                  )
                }
                detail={
                  <>
                    {a.prix !== null && (
                      <span className="text-encre tabular-nums">{formaterPrix(a.prix)} · </span>
                    )}
                    {phraseSuiviAnnonce(a, aujourdhui)}
                  </>
                }
                vers={`/plus/prospection/pige/${a.id}`}
              />
            )
          })}
        </Liste>
      )}
      <FenetreAnnonce
        ouverte={creation}
        onFermer={() => setCreation(false)}
        zones={zones}
        campagnes={[{ valeur: campagne.id, libelle: campagne.nom }]}
        campagneInitiale={campagne.id}
        onEnregistree={(annonce) => {
          setCreation(false)
          navigate(`/plus/prospection/pige/${annonce.id}`)
        }}
      />
    </section>
  )
}

/** Les contacts venus de la campagne ; on y rattache un contact qui s'est manifesté. */
function ContactsCampagne({ campagne, onChange }: { campagne: Campagne; onChange: () => void }) {
  const { notifier } = useNotifications()
  const [contacts, setContacts] = useState<Contact[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [choix, setChoix] = useState(false)
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let actif = true
    void lireContactsCampagne(exigerSupabase(), campagne.id).then((resultat) => {
      if (!actif) return
      if (resultat.ok) setContacts(resultat.donnees)
      else setErreur(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [campagne.id, tour])

  async function rattacher(contact: Contact) {
    const resultat = await rattacherContact(exigerSupabase(), contact.id, campagne.id)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    setChoix(false)
    notifier('succes', `${nomComplet(contact)} rattaché à la campagne`)
    setTour((t) => t + 1)
    onChange()
  }

  return (
    <section className="flex flex-col gap-2" aria-labelledby="contacts-campagne">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="contacts-campagne" className="text-lg font-semibold text-encre">
          Contacts venus de la campagne
          {contacts !== null && contacts.length > 0 && (
            <span className="ml-2 text-base font-normal text-encre-douce tabular-nums">
              {contacts.length}
            </span>
          )}
        </h2>
        {!choix && (
          <Bouton variante="secondaire" icone="ajouter" onClick={() => setChoix(true)}>
            Rattacher un contact
          </Bouton>
        )}
      </div>
      {choix && (
        <div className="flex flex-col gap-2 md:max-w-md">
          <SelecteurContact
            libelle="Chercher le contact qui s’est manifesté"
            autoFocus
            onChoisir={(contact) => void rattacher(contact)}
          />
          <Bouton variante="discret" onClick={() => setChoix(false)}>
            Annuler
          </Bouton>
        </div>
      )}
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      {contacts === null ? (
        erreur === null && <EtatChargement />
      ) : contacts.length === 0 ? (
        <p className="text-base text-encre-douce">
          {campagne.type === 'boitage'
            ? 'Personne pour l’instant. Rattachez ici chaque personne qui appelle après avoir reçu le support : elle compte dans le taux de retour.'
            : 'Personne pour l’instant.'}
        </p>
      ) : (
        <Liste>
          {contacts.map((c) => (
            <LigneListe
              key={c.id}
              icone="contacts"
              titre={nomComplet(c)}
              titreFiche={nomComplet(c)}
              detail={c.adresse === '' ? 'Fiche créée' : c.adresse}
              vers={`/contacts/${c.id}`}
            />
          ))}
        </Liste>
      )}
    </section>
  )
}

/**
 * La fiche d'une campagne : son type, sa zone, ses dates, et son bilan (effort fourni,
 * contacts, taux de retour d'un boitage, estimations, mandats). Un porte-à-porte ouvre le mode
 * terrain et liste ses portes à revoir ; une pige liste ses annonces ; toutes listent les
 * contacts qui en sont venus.
 */
export default function FicheCampagne() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const { lecture, relire } = useCampagnes()
  const zones = useZones().lecture
  const [modification, setModification] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const retour = { vers: '/plus/prospection/campagnes', libelle: 'Campagnes' }

  if (lecture.phase !== 'pret') {
    return (
      <Page titre={titreTransmis(state) ?? 'Campagne'} retour={retour}>
        {lecture.phase === 'chargement' ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">La campagne n’a pas pu être lue. {lecture.message}</Message>
        )}
      </Page>
    )
  }
  const campagne = lecture.campagnes.find((c) => c.id === id)
  if (campagne === undefined) {
    return (
      <Page titre="Campagne introuvable" retour={retour}>
        <EtatVide icone="lieu" titre="Cette campagne n’existe plus">
          Elle a peut-être été retirée.
        </EtatVide>
      </Page>
    )
  }

  const listeZones = zones.phase === 'pret' ? zones.zones : []
  const zone = listeZones.find((z) => z.id === campagne.zone_id)
  const bilan = lecture.bilans.get(campagne.id) ?? BILAN_VIDE
  const chiffres = chiffresBilan(campagne, bilan)

  async function retirer() {
    if (campagne === undefined) return
    const resultat = await retirerCampagne(exigerSupabase(), campagne.id)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', 'Campagne retirée')
    navigate('/plus/prospection/campagnes', { replace: true })
  }

  return (
    <Page
      titre={campagne.nom}
      retour={retour}
      actions={
        <MenuActions
          libelle={`Actions sur ${campagne.nom}`}
          elements={[
            { libelle: 'Modifier', icone: 'modifier', onChoisir: () => setModification(true) },
            {
              libelle: 'Retirer la campagne',
              icone: 'archiver',
              danger: true,
              onChoisir: () => void retirer(),
            },
          ]}
        />
      }
    >
      <p className="-mt-2 text-sm text-encre-douce">
        {libelleTypeCampagne(campagne.type)}
        {zone !== undefined && (
          <>
            {' · '}
            <Link
              to={`/plus/prospection/zones/${zone.id}`}
              className="font-medium text-accent-fort underline-offset-2 hover:underline"
            >
              {zone.nom}
            </Link>
          </>
        )}
        {' · '}
        {periodeCampagne(campagne, aujourdhui)}
      </p>
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}

      <section
        aria-label="Bilan de la campagne"
        className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5"
      >
        <dl className="grid grid-cols-3 gap-3 md:grid-cols-6">
          {chiffres.map((c) => (
            <div key={c.libelle} className="flex flex-col-reverse items-center text-center">
              <dt className="text-sm text-encre-douce">{c.libelle}</dt>
              <dd className="text-2xl font-bold text-encre tabular-nums">{c.valeur}</dd>
            </div>
          ))}
        </dl>
        {campagne.type === 'porte_a_porte' && bilan.portes > 0 && (
          <p className="text-sm text-encre-douce">
            {RESULTATS_PORTE.filter((r) => bilan.portesParResultat[r.valeur] > 0)
              .map((r) => `${r.libelle} : ${formaterNombre(bilan.portesParResultat[r.valeur])}`)
              .join(' · ')}
          </p>
        )}
        {chiffres.find((c) => c.aide !== undefined)?.aide !== undefined && (
          <p className="text-sm text-encre-douce">{chiffres.find((c) => c.aide)?.aide}</p>
        )}
        <p className="text-sm text-encre-douce">
          {campagne.objectif !== '' && <>Objectif : {campagne.objectif}. </>}
          {bilan.derniereActiviteLe !== null &&
            `Dernière activité le ${formaterDateCourte(bilan.derniereActiviteLe, aujourdhui)}.`}
          {campagne.type === 'boitage' &&
            campagne.support !== '' &&
            ` Support : ${campagne.support}.`}
        </p>
        {campagne.type === 'porte_a_porte' && (
          <div className="flex">
            <LienBouton
              icone="lieu"
              variante="principal"
              vers={`/plus/prospection/campagnes/${campagne.id}/terrain`}
            >
              Mode terrain
            </LienBouton>
          </div>
        )}
      </section>

      {campagne.type === 'porte_a_porte' && (
        <PortesARevoir campagne={campagne} zones={listeZones} />
      )}
      {campagne.type === 'pige' && <AnnoncesCampagne campagne={campagne} zones={listeZones} />}
      <ContactsCampagne campagne={campagne} onChange={relire} />

      {campagne.notes !== '' && (
        <Carte titre="Notes">
          <p className="text-base whitespace-pre-line text-encre">{campagne.notes}</p>
        </Carte>
      )}

      <FenetreCampagne
        ouverte={modification}
        onFermer={() => setModification(false)}
        zones={listeZones}
        campagne={campagne}
        onEnregistree={() => {
          setModification(false)
          relire()
        }}
      />
    </Page>
  )
}
