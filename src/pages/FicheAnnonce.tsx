import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import BoutonCopier from '../components/BoutonCopier'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import FenetreConfirmation from '../components/FenetreConfirmation'
import Etiquette from '../components/Etiquette'
import Information from '../components/Information'
import LienBouton from '../components/LienBouton'
import ResumeHistorique from '../components/ResumeHistorique'
import SuiteChangements from '../components/SuiteChangements'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import { libelleResultatAppel } from '../features/activites/activites'
import FenetreAnnonce from '../features/campagnes/FenetreAnnonce'
import NoterAppelPige from '../features/campagnes/NoterAppelPige'
import {
  libelleReponsePige,
  lireAppelsAnnonce,
  modifierAnnonce,
  phraseSuiviAnnonce,
  prerempliAnnonce,
  REGLE_PIGE,
  REPONSES_PIGE,
  retirerAnnonce,
  titreAnnonce,
  type AnnoncePige,
  type AppelAnnonce,
} from '../features/campagnes/campagnes'
import { useOptionsCampagnes } from '../features/campagnes/lecture-campagnes'
import { portailAnnonce, telephoneMasque } from '../features/campagnes/liste-pige'
import AvertissementAppel from '../features/contacts/AvertissementAppel'
import { droitAppel } from '../features/contacts/consentement'
import { nomComplet, type Contact } from '../features/contacts/contacts'
import SelecteurContact from '../features/contacts/SelecteurContact'
import { formaterTelephone, lienAppel } from '../features/contacts/telephone'
import HistoriqueIllisible from '../features/historique/HistoriqueIllisible'
import { baissesAnnonce } from '../features/historique/prix-annonce'
import { useHistorique } from '../features/historique/use-historique'
import ContactExpress from '../features/saisie/ContactExpress'
import { useZones } from '../features/zones/lecture-zones'
import { dateDuJour, formaterDate, formaterDateCourte } from '../lib/dates'
import { titreTransmis } from '../lib/navigation'
import { formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'
import { lire } from '../lib/donnees'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; annonce: AnnoncePige; vendeur: Contact | null }

type LectureAppels =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; appels: AppelAnnonce[] }

/**
 * La fiche d'une annonce de pige (étape H.14, maquette r08). En tête, le fil « Pige › … »,
 * le site et le jour où l'annonce a été notée, le bien et son prix, « Voir l'annonce en
 * ligne » ; Modifier et Retirer dans « … ». À gauche, « Noter l'appel » (accord, motif
 * obligatoire sans accord, réponse, note) ; à droite, l'annonce, le vendeur (à chercher ou à
 * créer ; son téléphone masqué tant que l'appel n'est pas permis) et les appels notés.
 * L'appel passe par la fiche du vendeur, qui porte son accord : une personne opposée au
 * démarchage n'est jamais appelée, et la base refuse tout appel sans accord ni motif du jour.
 */
export default function FicheAnnonce() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const zones = useZones().lecture
  const campagnes = useOptionsCampagnes()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [appels, setAppels] = useState<LectureAppels>({ phase: 'chargement' })
  const [tourAppels, setTourAppels] = useState(0)
  const [modification, setModification] = useState(false)
  const [creationVendeur, setCreationVendeur] = useState(false)
  const [choixVendeur, setChoixVendeur] = useState(false)
  // Le motif d'un appel sans accord, noté (« Appeler quand même… ») pendant que la fiche est ouverte.
  const [motifNote, setMotifNote] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState(false)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void lire(client, 'annonces_pige', id).then(async (resultat) => {
      if (!actif) return
      if (!resultat.ok) {
        setLecture({ phase: 'erreur', message: resultat.erreur.message })
        return
      }
      const annonce = resultat.donnees
      if (annonce === null || annonce.archived_at !== null) {
        setLecture({ phase: 'erreur', message: 'Cette annonce n’existe plus.' })
        return
      }
      let vendeur: Contact | null = null
      if (annonce.contact_id !== null) {
        const fiche = await lire(client, 'contacts', annonce.contact_id)
        if (fiche.ok) vendeur = fiche.donnees
      }
      if (actif) setLecture({ phase: 'pret', annonce, vendeur })
    })
    return () => {
      actif = false
    }
  }, [id])

  useEffect(() => {
    let actif = true
    void lireAppelsAnnonce(exigerSupabase(), id).then((resultat) => {
      if (!actif) return
      setAppels(
        resultat.ok
          ? { phase: 'pret', appels: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [id, tourAppels])

  // Les prix de l'annonce (étape J.9) : relus quand elle change.
  const historique = useHistorique(
    lecture.phase === 'pret' ? { objet: 'annonces_pige', ids: [id], champs: ['prix'] } : null,
    lecture.phase === 'pret' ? Date.parse(lecture.annonce.updated_at) : 0,
  )
  const baisses = historique.phase === 'pret' ? baissesAnnonce(historique.lignes, aujourdhui) : null

  const fil = (titre: string) => [{ libelle: 'Pige', vers: '/pige' }, { libelle: titre }]
  if (lecture.phase !== 'pret') {
    const titre = titreTransmis(state) ?? 'Annonce'
    return (
      <Page titre={titre} enTete={<EnTetePage titre={titre} fil={fil(titre)} />}>
        {lecture.phase === 'chargement' ? (
          <EtatChargement />
        ) : (
          <EtatVide icone="biens" titre="Annonce introuvable">
            {lecture.message}
          </EtatVide>
        )}
      </Page>
    )
  }

  const { annonce, vendeur } = lecture
  const listeZones = zones.phase === 'pret' ? zones.zones : []
  const zone = listeZones.find((z) => z.id === annonce.zone_id)
  const campagne = campagnes.find((c) => c.valeur === annonce.campagne_id)
  const titre = titreAnnonce(annonce, zone?.nom ?? null)
  const titrePage = annonce.prix === null ? titre : `${titre} · ${formaterPrix(annonce.prix)}`
  const portail = portailAnnonce(annonce.lien)
  const droit = vendeur === null ? null : droitAppel(vendeur)
  const numero = vendeur?.telephones[0]
  // Le numéro entier n'apparaît qu'avec l'accord, ou le motif noté avant l'appel.
  const numeroVisible =
    droit !== null && (droit.autorise || (motifNote && droit.raison !== 'opposition'))
  const genre = REPONSES_PIGE.find((r) => r.valeur === annonce.reponse)?.genre ?? 'neutre'

  async function lierVendeur(contact: Contact | null) {
    setErreur(null)
    const resultat = await modifierAnnonce(exigerSupabase(), annonce.id, {
      contact_id: contact?.id ?? null,
    })
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    setChoixVendeur(false)
    setMotifNote(false)
    setLecture({ phase: 'pret', annonce: resultat.donnees, vendeur: contact })
  }

  async function retirer() {
    const resultat = await retirerAnnonce(exigerSupabase(), annonce.id)
    setConfirmation(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', 'Annonce retirée')
    navigate('/pige', { replace: true })
  }

  return (
    <Page
      titre={titrePage}
      fiche
      enTete={
        <EnTetePage
          titre={titrePage}
          fil={fil(annonce.adresse.trim() === '' ? titre : annonce.adresse.trim())}
          surtitre={[
            portail === null ? 'Annonce' : `Annonce ${portail}`,
            `notée le ${formaterDateCourte(dateDuJour(new Date(annonce.created_at)), aujourdhui)}`,
          ].join(' · ')}
          sousTitre={
            <span className="flex flex-wrap items-center gap-2">
              {annonce.reponse !== '' && (
                <Etiquette genre={genre}>{libelleReponsePige(annonce.reponse)}</Etiquette>
              )}
              <span>{phraseSuiviAnnonce(annonce, aujourdhui)}</span>
            </span>
          }
          autresActions={
            annonce.lien === '' ? undefined : (
              <LienBouton icone="annonce" variante="secondaire" href={annonce.lien} nouvelOnglet>
                Voir l’annonce en ligne
              </LienBouton>
            )
          }
          menu={{
            libelle: 'Actions sur l’annonce',
            elements: [
              { libelle: 'Modifier', icone: 'modifier', onChoisir: () => setModification(true) },
              {
                libelle: 'Retirer l’annonce',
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
        <NoterAppelPige
          annonce={annonce}
          vendeur={vendeur}
          titre={titre}
          motifDuJour={motifNote}
          onNote={(suite, fiche) => {
            setLecture({ phase: 'pret', annonce: suite, vendeur: fiche })
            setTourAppels((t) => t + 1)
          }}
        />

        <div className="flex flex-col gap-4">
          <Carte titre="L’annonce">
            <dl className="divide-y divide-bord">
              <Information
                nom="Prix"
                suite={
                  baisses !== null ? (
                    <ResumeHistorique phrase={baisses.resume}>
                      <SuiteChangements lignes={baisses.suite} aujourdhui={aujourdhui} />
                    </ResumeHistorique>
                  ) : historique.phase === 'erreur' ? (
                    <HistoriqueIllisible reessayer={historique.reessayer} />
                  ) : undefined
                }
              >
                {annonce.prix === null ? '—' : formaterPrix(annonce.prix)}
              </Information>
              {annonce.type_bien !== '' && (
                <Information nom="Bien">{annonce.type_bien}</Information>
              )}
              <Information nom="Adresse">
                {[annonce.adresse, annonce.ville].filter((m) => m.trim() !== '').join(', ') || '—'}
              </Information>
              {zone !== undefined && <Information nom="Secteur">{zone.nom}</Information>}
              {vendeur !== null && numero !== undefined && (
                <Information nom="Téléphone">
                  {numeroVisible ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span className="tabular-nums">{formaterTelephone(numero)}</span>
                      <BoutonCopier valeur={formaterTelephone(numero)} quoi="le téléphone" />
                    </span>
                  ) : (
                    <span className="text-encre-douce tabular-nums">
                      {telephoneMasque(formaterTelephone(numero))}
                      <span className="sr-only">
                        {' '}
                        (numéro masqué tant que l’appel n’est pas permis)
                      </span>
                    </span>
                  )}
                </Information>
              )}
              {campagne !== undefined && (
                <Information nom="Campagne">
                  <Link
                    to={`/campagnes/${campagne.valeur}`}
                    className="text-accent-fort underline-offset-2 hover:underline"
                  >
                    {campagne.libelle}
                  </Link>
                </Information>
              )}
              {annonce.notes !== '' && (
                <Information nom="Notes">
                  <span className="whitespace-pre-line">{annonce.notes}</span>
                </Information>
              )}
            </dl>
          </Carte>

          <Carte titre="Vendeur">
            {vendeur === null ? (
              <div className="flex flex-col gap-3">
                <p className="text-base text-encre">
                  Chercher la fiche du vendeur ou la créer : elle porte son téléphone et son accord
                  pour être appelé.
                </p>
                {choixVendeur ? (
                  <div className="flex flex-col gap-2">
                    <SelecteurContact
                      libelle="Chercher la fiche du vendeur"
                      autoFocus
                      onChoisir={(contact) => void lierVendeur(contact)}
                    />
                    <div>
                      <Bouton variante="discret" onClick={() => setChoixVendeur(false)}>
                        Annuler
                      </Bouton>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <Bouton
                      variante="secondaire"
                      icone="recherche"
                      onClick={() => setChoixVendeur(true)}
                    >
                      Chercher sa fiche
                    </Bouton>
                    <Bouton
                      variante="secondaire"
                      icone="ajouter"
                      onClick={() => setCreationVendeur(true)}
                    >
                      Créer la fiche du vendeur
                    </Bouton>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-base text-encre">
                  <Link
                    to={`/contacts/${vendeur.id}`}
                    className="relative font-semibold text-accent-fort underline-offset-2 before:absolute before:inset-x-0 before:-inset-y-3.5 before:content-[''] hover:underline"
                  >
                    {nomComplet(vendeur)}
                  </Link>
                </p>
                {droit !== null && droit.autorise ? (
                  numero === undefined ? (
                    <p className="text-sm text-encre-douce">
                      Accord enregistré, mais aucun téléphone sur la fiche.
                    </p>
                  ) : (
                    <div className="flex">
                      <LienBouton icone="telephone" variante="secondaire" href={lienAppel(numero)}>
                        Appeler
                      </LienBouton>
                    </div>
                  )
                ) : droit !== null && droit.raison === 'opposition' ? (
                  <Message genre="erreur">
                    Appel bloqué : ce vendeur s’oppose au démarchage. La pige ne peut pas l’appeler.
                  </Message>
                ) : droit !== null ? (
                  <>
                    <AvertissementAppel
                      contact={vendeur}
                      raison={droit.raison}
                      onEnregistre={() => setMotifNote(true)}
                    />
                    {motifNote && numero !== undefined && (
                      <div className="flex">
                        <LienBouton
                          icone="telephone"
                          variante="secondaire"
                          href={lienAppel(numero)}
                        >
                          Appeler
                        </LienBouton>
                      </div>
                    )}
                  </>
                ) : null}
                <div>
                  <Bouton variante="discret" onClick={() => void lierVendeur(null)}>
                    Délier cette fiche
                  </Bouton>
                </div>
              </div>
            )}
          </Carte>

          <Carte titre="Appels notés">
            {appels.phase === 'chargement' ? (
              <p className="text-base text-encre-douce">Chargement…</p>
            ) : appels.phase === 'erreur' ? (
              <Message genre="erreur">Les appels n’ont pas pu être lus. {appels.message}</Message>
            ) : appels.appels.length === 0 ? (
              <p className="text-base text-encre-douce">Aucun appel noté pour l’instant.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-bord">
                {appels.appels.map((a) => (
                  <li key={a.id} className="flex flex-col gap-0.5 py-2">
                    <span className="text-base text-encre">
                      <span className="font-semibold">{formaterDate(a.date_activite)}</span>
                      {libelleResultatAppel(a.resultat) !== null &&
                        ` · ${libelleResultatAppel(a.resultat)}`}
                    </span>
                    {a.compte_rendu.trim() !== '' && (
                      <span className="text-sm whitespace-pre-line text-encre-douce">
                        {a.compte_rendu}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Carte>
        </div>
      </div>

      <p className="text-sm text-encre-douce">
        <span className="font-semibold text-encre">Règle du démarchage : </span>
        {REGLE_PIGE}
      </p>

      <FenetreConfirmation
        ouverte={confirmation}
        titre="Retirer cette annonce ?"
        action="Retirer l’annonce"
        onFermer={() => setConfirmation(false)}
        onConfirmer={retirer}
      >
        L’annonce quittera la pige et « Aujourd’hui ». La fiche du vendeur et les appels notés sont
        conservés. Vous pourrez la restaurer en bas de la page Pige.
      </FenetreConfirmation>
      <FenetreAnnonce
        ouverte={modification}
        onFermer={() => setModification(false)}
        zones={listeZones}
        campagnes={campagnes.filter((c) => c.type === 'pige' || c.valeur === annonce.campagne_id)}
        annonce={annonce}
        onEnregistree={(suite) => {
          setModification(false)
          setLecture({ phase: 'pret', annonce: suite, vendeur })
        }}
      />
      {creationVendeur && (
        <ContactExpress
          prerempli={prerempliAnnonce(annonce)}
          contexte={`source pige, ${titre}`}
          onFermer={() => setCreationVendeur(false)}
          onCree={(contact) => {
            setCreationVendeur(false)
            void lierVendeur(contact)
            notifier('succes', 'Fiche du vendeur créée : notez son accord en notant l’appel')
          }}
        />
      )}
    </Page>
  )
}
