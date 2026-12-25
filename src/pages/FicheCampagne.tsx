import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import FenetreConfirmation from '../components/FenetreConfirmation'
import LienBouton from '../components/LienBouton'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import Tuile from '../components/Tuile'
import FenetreAnnonce from '../features/campagnes/FenetreAnnonce'
import FenetreCampagne from '../features/campagnes/FenetreCampagne'
import {
  BILAN_VIDE,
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
  retirerCampagne,
  ruesDeLaZone,
  titreAnnonce,
  type AnnoncePige,
  type BilanCampagne,
  type Campagne,
  type Porte,
} from '../features/campagnes/campagnes'
import { useCampagnes } from '../features/campagnes/lecture-campagnes'
import {
  formaterTauxCourt,
  partsResultatsPortes,
  ruesDeLaCampagne,
  tauxRetourCampagne,
} from '../features/campagnes/liste-campagnes'
import { nomComplet, type Contact } from '../features/contacts/contacts'
import InitialesRole from '../features/contacts/InitialesRole'
import { rolesDuContact, teinteRole } from '../features/contacts/ligne-contact'
import { initialesDe } from '../features/saisie/recents'
import SelecteurContact from '../features/contacts/SelecteurContact'
import AvertissementZone from '../features/campagnes/AvertissementZone'
import { useRuesDeLaZone, useZones, useZonesAvecArchivees } from '../features/zones/lecture-zones'
import { cheminZone, type Zone } from '../features/zones/zones'
import { dateDuJour, formaterDateCourte, terminerPhrase } from '../lib/dates'
import { etatAvecTitre, titreTransmis } from '../lib/navigation'
import { accorder, formaterNombre, formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Lu<T> =
  { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; donnees: T }

type TuileBilan = { valeur: string; libelle: string; detail?: string }

/** Les tuiles du bilan, selon le type : l'effort, les contacts, le retour, les suites. */
function tuilesBilan(campagne: Campagne, bilan: BilanCampagne): TuileBilan[] {
  const taux = tauxRetourCampagne(campagne, bilan)
  const contacts: TuileBilan = {
    valeur: formaterNombre(bilan.contacts),
    libelle:
      campagne.type === 'porte_a_porte'
        ? bilan.contacts > 1
          ? 'Contacts créés'
          : 'Contact créé'
        : bilan.contacts > 1
          ? 'Contacts venus'
          : 'Contact venu',
  }
  const retour: TuileBilan = {
    valeur: taux === null ? '—' : formaterTauxCourt(taux),
    libelle: 'Taux de retour',
    detail:
      taux === null && campagne.type === 'boitage' ? 'Indiquez le nombre d’exemplaires' : undefined,
  }
  const suites: TuileBilan[] = [
    {
      valeur: formaterNombre(bilan.estimations),
      libelle: bilan.estimations > 1 ? 'Estimations' : 'Estimation',
    },
    { valeur: formaterNombre(bilan.mandats), libelle: bilan.mandats > 1 ? 'Mandats' : 'Mandat' },
  ]
  switch (campagne.type) {
    case 'boitage':
      return [
        {
          valeur: campagne.exemplaires === null ? '—' : formaterNombre(campagne.exemplaires),
          libelle: 'Exemplaires',
          detail: campagne.support === '' ? undefined : campagne.support,
        },
        contacts,
        retour,
        ...suites,
      ]
    case 'porte_a_porte':
      return [
        {
          valeur: formaterNombre(bilan.portes),
          libelle: bilan.portes > 1 ? 'Portes frappées' : 'Porte frappée',
        },
        contacts,
        retour,
        ...suites,
      ]
    case 'pige':
      return [
        {
          valeur: formaterNombre(bilan.annonces),
          libelle: bilan.annonces > 1 ? 'Annonces' : 'Annonce',
        },
        { valeur: formaterNombre(bilan.appels), libelle: bilan.appels > 1 ? 'Appels' : 'Appel' },
        { valeur: formaterNombre(bilan.rendezVous), libelle: 'Rendez-vous' },
        contacts,
        ...suites,
      ]
    default:
      return [
        { valeur: formaterNombre(bilan.appels), libelle: bilan.appels > 1 ? 'Appels' : 'Appel' },
        contacts,
        retour,
        ...suites,
      ]
  }
}

/** Lit une liste à l'ouverture de la fiche (et à chaque `tour`). */
function useLecture<T>(
  lire: () => Promise<{ ok: true; donnees: T } | { ok: false; erreur: { message: string } }>,
  cles: readonly unknown[],
): Lu<T> {
  const [lu, setLu] = useState<Lu<T>>({ phase: 'chargement' })
  useEffect(() => {
    let actif = true
    void lire().then((resultat) => {
      if (!actif) return
      setLu(
        resultat.ok
          ? { phase: 'pret', donnees: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, cles)
  return lu
}

/** Le résultat des portes en barres : Absent, Pas intéressé, À revoir, Contact créé. */
function ResultatPortes({ bilan }: { bilan: BilanCampagne }) {
  const parts = partsResultatsPortes(bilan)
  return (
    <Carte titre="Résultat des portes">
      {bilan.portes === 0 ? (
        <p className="text-base text-encre-douce">
          Aucune porte notée pour l’instant : « Mode terrain » les note une à une.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {parts.map((p) => (
            <li key={p.valeur} className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3 text-base">
                <span className="text-encre">{p.libelle}</span>
                <span className="font-semibold text-encre tabular-nums">
                  {formaterNombre(p.nombre)}
                </span>
              </span>
              <span aria-hidden className="h-1.5 rounded-full bg-creux">
                <span
                  className={`block h-1.5 rounded-full ${p.valeur === 'contact_cree' ? 'bg-succes' : p.valeur === 'a_revoir' ? 'bg-accent' : 'bg-encre-douce'}`}
                  style={{
                    width: `${p.nombre === 0 ? 0 : Math.max(2, Math.round(p.part * 100))}%`,
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

/** Un contact de la campagne : initiales colorées selon le rôle, nom, adresse. */
function LigneContact({ contact }: { contact: Contact }) {
  return (
    <LigneListe
      debut={
        <InitialesRole
          initiales={initialesDe(nomComplet(contact))}
          teinte={teinteRole(contact)}
          role={rolesDuContact(contact)}
        />
      }
      titre={nomComplet(contact)}
      titreFiche={nomComplet(contact)}
      detail={contact.adresse === '' ? 'Fiche créée' : contact.adresse}
      vers={`/contacts/${contact.id}`}
    />
  )
}

/** « Rattacher un contact » : chercher la fiche de la personne qui s'est manifestée. */
function Rattacher({ campagne, onRattache }: { campagne: Campagne; onRattache: () => void }) {
  const { notifier } = useNotifications()
  const [choix, setChoix] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function rattacher(contact: Contact) {
    const resultat = await rattacherContact(exigerSupabase(), contact.id, campagne.id)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    setChoix(false)
    setErreur(null)
    notifier('succes', `${nomComplet(contact)} rattaché à la campagne`)
    onRattache()
  }

  return (
    <div className="flex flex-col gap-2">
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      {choix ? (
        <div className="flex flex-col gap-2 md:max-w-md">
          <SelecteurContact
            libelle="Chercher le contact qui s’est manifesté"
            autoFocus
            onChoisir={(contact) => void rattacher(contact)}
          />
          <div>
            <Bouton variante="discret" onClick={() => setChoix(false)}>
              Annuler
            </Bouton>
          </div>
        </div>
      ) : (
        <div>
          <Bouton variante="secondaire" icone="ajouter" onClick={() => setChoix(true)}>
            Rattacher un contact
          </Bouton>
        </div>
      )}
    </div>
  )
}

/** Les annonces d'une campagne de pige. */
function AnnoncesCampagne({
  campagne,
  zones,
  annonces,
}: {
  campagne: Campagne
  zones: readonly Zone[]
  annonces: Lu<AnnoncePige[]>
}) {
  const navigate = useNavigate()
  const aujourdhui = dateDuJour()
  const [creation, setCreation] = useState(false)
  return (
    <section className="flex flex-col gap-3" aria-label="Annonces de la campagne">
      <div>
        <Bouton variante="secondaire" icone="ajouter" onClick={() => setCreation(true)}>
          Noter une annonce
        </Bouton>
      </div>
      {annonces.phase === 'erreur' ? (
        <Message genre="erreur">Les annonces n’ont pas pu être lues. {annonces.message}</Message>
      ) : annonces.phase === 'chargement' ? (
        <EtatChargement />
      ) : annonces.donnees.length === 0 ? (
        <p className="text-base text-encre-douce">Aucune annonce dans cette campagne.</p>
      ) : (
        <Liste>
          {ordonnerAnnonces(annonces.donnees, aujourdhui).map((a) => {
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
                vers={`/pige/${a.id}`}
              />
            )
          })}
        </Liste>
      )}
      <FenetreAnnonce
        ouverte={creation}
        onFermer={() => setCreation(false)}
        zones={[...zones]}
        campagnes={[{ valeur: campagne.id, libelle: campagne.nom }]}
        campagneInitiale={campagne.id}
        onEnregistree={(annonce) => {
          setCreation(false)
          navigate(`/pige/${annonce.id}`)
        }}
      />
    </section>
  )
}

/** Les rues d'un porte-à-porte, puis les portes à revoir. */
function RuesCampagne({
  campagne,
  zones,
  ruesDeZone,
  portes,
}: {
  campagne: Campagne
  zones: readonly Zone[]
  /** Les rues d'une zone dessinée, lues à la base (voir `useRuesDeLaZone`). */
  ruesDeZone: ReturnType<typeof useRuesDeLaZone>
  portes: Lu<Porte[]>
}) {
  const aujourdhui = dateDuJour()
  if (portes.phase === 'chargement' || !ruesDeZone.pret) return <EtatChargement />
  if (portes.phase === 'erreur')
    return <Message genre="erreur">Les portes n’ont pas pu être lues. {portes.message}</Message>
  if (ruesDeZone.erreur !== null)
    return (
      <Message genre="erreur">
        Les rues de la zone n’ont pas pu être lues. {ruesDeZone.erreur}
      </Message>
    )
  const rues = ruesDeLaCampagne(
    portes.donnees,
    ruesDeLaZone(campagne.zone_id, zones, ruesDeZone.ids),
    zones,
  )
  const aRevoir = portesARevoir(portes.donnees)
  return (
    <div className="flex flex-col gap-4">
      {rues.length === 0 ? (
        <EtatVide icone="lieu" titre="Aucune rue pour l’instant">
          La campagne n’a pas de zone et aucune porte n’est notée : « Mode terrain » choisit la rue.
        </EtatVide>
      ) : (
        <Liste>
          {rues.map((rue) => (
            <LigneListe
              key={rue.id}
              icone="lieu"
              titre={rue.nom}
              titreFiche={rue.nom}
              detail={
                rue.portes === 0
                  ? 'Pas encore parcourue'
                  : [
                      accorder(rue.portes, 'porte frappée', 'portes frappées'),
                      rue.aRevoir > 0 ? `${rue.aRevoir} à revoir` : '',
                      rue.derniereLe === null
                        ? ''
                        : `dernière le ${formaterDateCourte(rue.derniereLe, aujourdhui)}`,
                    ]
                      .filter((m) => m !== '')
                      .join(' · ')
              }
              sousDetail={rue.horsZone ? 'Hors de la zone de la campagne' : undefined}
              vers={cheminZone(rue.id)}
              etat={etatAvecTitre(null, rue.nom)}
            />
          ))}
        </Liste>
      )}
      {aRevoir.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="portes-a-revoir">
          <h2 id="portes-a-revoir" className="text-lg font-semibold text-encre">
            Portes à revoir
            <span className="ml-2 text-base font-normal text-encre-douce tabular-nums">
              {aRevoir.length}
            </span>
          </h2>
          <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
            {aRevoir.map((p) => (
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
      )}
    </div>
  )
}

/**
 * La fiche d'une campagne (étape H.14, maquette r05). En tête, le fil « Campagnes › … », le
 * type, la zone et les dates, « Modifier » et, pour un porte-à-porte, « Mode terrain » ; le
 * retrait dans « … ». Onglets dans l'adresse : Bilan (tuiles, résultat des portes, contacts
 * de la campagne), Rues (porte-à-porte : rues parcourues, portes à revoir), Annonces (pige),
 * Contacts (Rattacher un contact), Notes.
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
  const [confirmation, setConfirmation] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [tourContacts, setTourContacts] = useState(0)

  const campagne = lecture.phase === 'pret' ? lecture.campagnes.find((c) => c.id === id) : undefined
  const type = campagne?.type ?? null
  const contacts = useLecture(() => lireContactsCampagne(exigerSupabase(), id), [id, tourContacts])
  const portes = useLecture<Porte[]>(
    () =>
      type === 'porte_a_porte'
        ? lirePortes(exigerSupabase(), id)
        : Promise.resolve({ ok: true as const, donnees: [] }),
    [id, type],
  )
  const annonces = useLecture<AnnoncePige[]>(
    () =>
      type === 'pige'
        ? lireAnnonces(exigerSupabase(), id)
        : Promise.resolve({ ok: true as const, donnees: [] }),
    [id, type],
  )

  // La zone de la campagne garde son nom même archivée (étape I.5) : on la joint aux zones actives.
  const toutesLesZones = useZonesAvecArchivees()
  const zonesActives = zones.phase === 'pret' ? zones.zones : []
  const sienne = toutesLesZones?.find((z) => z.id === campagne?.zone_id)
  const zonesDeLaFiche =
    sienne !== undefined && !zonesActives.some((z) => z.id === sienne.id)
      ? [...zonesActives, sienne]
      : zonesActives
  // Les rues d'une zone dessinée sont lues à la base ; pour une zone d'avant, par l'arbre.
  const ruesDeZone = useRuesDeLaZone(zonesDeLaFiche, campagne?.zone_id ?? null)

  const fil = (titre: string) => [{ libelle: 'Campagnes', vers: '/campagnes' }, { libelle: titre }]

  if (lecture.phase !== 'pret') {
    const titre = titreTransmis(state) ?? 'Campagne'
    return (
      <Page titre={titre} enTete={<EnTetePage titre={titre} fil={fil(titre)} />}>
        {lecture.phase === 'chargement' ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">La campagne n’a pas pu être lue. {lecture.message}</Message>
        )}
      </Page>
    )
  }
  if (campagne === undefined) {
    return (
      <Page
        titre="Campagne introuvable"
        enTete={<EnTetePage titre="Campagne introuvable" fil={fil('Campagne introuvable')} />}
      >
        <EtatVide icone="lieu" titre="Cette campagne n’existe plus">
          Elle a peut-être été retirée.
        </EtatVide>
      </Page>
    )
  }

  const listeZones = zonesDeLaFiche
  const zone = listeZones.find((z) => z.id === campagne.zone_id)
  const bilan = lecture.bilans.get(campagne.id) ?? BILAN_VIDE
  const porteAPorte = campagne.type === 'porte_a_porte'
  const listeContacts = contacts.phase === 'pret' ? contacts.donnees : null
  const rattache = () => {
    setTourContacts((t) => t + 1)
    relire()
  }

  async function retirer() {
    if (campagne === undefined) return
    const resultat = await retirerCampagne(exigerSupabase(), campagne.id)
    setConfirmation(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', 'Campagne retirée')
    navigate('/campagnes', { replace: true })
  }

  const surtitre = (
    <>
      {libelleTypeCampagne(campagne.type)}
      {zone !== undefined && (
        <>
          {' · zone '}
          <Link
            to={cheminZone(zone.id)}
            className="relative font-medium text-accent-fort underline-offset-2 before:absolute before:inset-x-0 before:-inset-y-3.5 before:content-[''] hover:underline"
          >
            {zone.nom}
          </Link>
        </>
      )}
      {' · '}
      {periodeCampagne(campagne, aujourdhui)}
    </>
  )

  const nombreRues =
    portes.phase === 'pret' && ruesDeZone.pret
      ? ruesDeLaCampagne(
          portes.donnees,
          ruesDeLaZone(campagne.zone_id, listeZones, ruesDeZone.ids),
          listeZones,
        ).length
      : null

  const options = [
    { valeur: 'bilan' as const, libelle: 'Bilan' },
    ...(porteAPorte ? [{ valeur: 'rues' as const, libelle: 'Rues', compteur: nombreRues }] : []),
    ...(campagne.type === 'pige'
      ? [
          {
            valeur: 'annonces' as const,
            libelle: 'Annonces',
            compteur: annonces.phase === 'pret' ? annonces.donnees.length : null,
          },
        ]
      : []),
    { valeur: 'contacts' as const, libelle: 'Contacts', compteur: listeContacts?.length ?? null },
    { valeur: 'notes' as const, libelle: 'Notes' },
  ]

  const listeDesContacts = (limite: number | null) =>
    contacts.phase === 'chargement' ? (
      <EtatChargement />
    ) : contacts.phase === 'erreur' ? (
      <Message genre="erreur">Les contacts n’ont pas pu être lus. {contacts.message}</Message>
    ) : contacts.donnees.length === 0 ? (
      <p className="text-base text-encre-douce">
        {campagne.type === 'boitage'
          ? 'Personne pour l’instant. Rattachez ici chaque personne qui appelle après avoir reçu le support : elle compte dans le taux de retour.'
          : 'Personne pour l’instant.'}
      </p>
    ) : (
      <Liste>
        {(limite === null ? contacts.donnees : contacts.donnees.slice(0, limite)).map((c) => (
          <LigneContact key={c.id} contact={c} />
        ))}
      </Liste>
    )

  return (
    <Page
      titre={campagne.nom}
      enTete={
        <EnTetePage
          titre={campagne.nom}
          fil={fil(campagne.nom)}
          surtitre={surtitre}
          autresActions={
            <Bouton variante="secondaire" icone="modifier" onClick={() => setModification(true)}>
              Modifier
            </Bouton>
          }
          action={
            porteAPorte ? (
              <LienBouton
                icone="lieu"
                variante="principal"
                vers={`/campagnes/${campagne.id}/terrain`}
              >
                Mode terrain
              </LienBouton>
            ) : undefined
          }
          menu={{
            libelle: `Actions sur ${campagne.nom}`,
            elements: [
              {
                libelle: 'Retirer la campagne',
                icone: 'archiver',
                danger: true,
                onChoisir: () => setConfirmation(true),
              },
            ],
          }}
        />
      }
    >
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      <AvertissementZone zone={zone} />

      <OngletsPage
        libelle="Rubriques de la campagne"
        id="campagne-onglet"
        defaut="bilan"
        options={options}
      >
        {(onglet) =>
          onglet === 'rues' ? (
            <RuesCampagne
              campagne={campagne}
              zones={listeZones}
              ruesDeZone={ruesDeZone}
              portes={portes}
            />
          ) : onglet === 'annonces' ? (
            <AnnoncesCampagne campagne={campagne} zones={listeZones} annonces={annonces} />
          ) : onglet === 'contacts' ? (
            <section className="flex flex-col gap-3" aria-label="Contacts de la campagne">
              <Rattacher campagne={campagne} onRattache={rattache} />
              {listeDesContacts(null)}
            </section>
          ) : onglet === 'notes' ? (
            <Carte titre="Notes">
              <div className="flex flex-col items-start gap-3">
                {campagne.objectif !== '' && (
                  <p className="text-base text-encre">
                    <span className="text-encre-douce">Objectif : </span>
                    {campagne.objectif}
                  </p>
                )}
                {campagne.type === 'boitage' && campagne.support !== '' && (
                  <p className="text-base text-encre">
                    <span className="text-encre-douce">Support : </span>
                    {campagne.support}
                  </p>
                )}
                {campagne.notes === '' ? (
                  <p className="text-base text-encre-douce">Aucune note.</p>
                ) : (
                  <p className="text-base whitespace-pre-line text-encre">{campagne.notes}</p>
                )}
                <Bouton variante="discret" icone="modifier" onClick={() => setModification(true)}>
                  {campagne.notes === '' ? 'Écrire une note' : 'Modifier'}
                </Bouton>
              </div>
            </Carte>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
                {tuilesBilan(campagne, bilan).map((t) => (
                  <Tuile key={t.libelle} valeur={t.valeur} libelle={t.libelle} detail={t.detail} />
                ))}
              </div>
              {bilan.derniereActiviteLe !== null && (
                <p className="-mt-2 text-sm text-encre-douce">
                  {terminerPhrase(
                    `Dernière activité le ${formaterDateCourte(bilan.derniereActiviteLe, aujourdhui)}`,
                  )}
                </p>
              )}
              <div className={`grid gap-4 ${porteAPorte ? 'lg:grid-cols-2' : ''}`}>
                {porteAPorte && <ResultatPortes bilan={bilan} />}
                <Carte titre="Contacts de la campagne">
                  <div className="flex flex-col gap-3">
                    {listeDesContacts(3)}
                    {listeContacts !== null && listeContacts.length > 3 && (
                      <Link
                        to="?onglet=contacts"
                        replace
                        className="inline-flex min-h-11 items-center self-start rounded-lg px-2 font-medium text-accent-fort hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
                      >
                        Voir les {listeContacts.length} contacts
                      </Link>
                    )}
                    <Rattacher campagne={campagne} onRattache={rattache} />
                  </div>
                </Carte>
              </div>
            </div>
          )
        }
      </OngletsPage>

      <FenetreConfirmation
        ouverte={confirmation}
        titre="Retirer cette campagne ?"
        action="Retirer la campagne"
        onFermer={() => setConfirmation(false)}
        onConfirmer={retirer}
      >
        « {campagne.nom} » quittera la liste des campagnes et son mode terrain. Les contacts et les
        portes notées sont conservés. Vous pourrez la restaurer en bas de la page Campagnes.
      </FenetreConfirmation>
      <FenetreCampagne
        ouverte={modification}
        onFermer={() => setModification(false)}
        zones={listeZones}
        syntheses={zones.phase === 'pret' ? zones.syntheses : undefined}
        campagne={campagne}
        onEnregistree={() => {
          setModification(false)
          relire()
        }}
      />
    </Page>
  )
}
