import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import Information from '../components/Information'
import LienAction from '../components/LienAction'
import LienBouton from '../components/LienBouton'
import MenuActions from '../components/MenuActions'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import FenetreAnnonce from '../features/campagnes/FenetreAnnonce'
import FenetreAppelPige from '../features/campagnes/FenetreAppelPige'
import RegleDemarchage from '../features/campagnes/RegleDemarchage'
import {
  libelleReponsePige,
  modifierAnnonce,
  phraseSuiviAnnonce,
  prerempliAnnonce,
  REPONSES_PIGE,
  retirerAnnonce,
  titreAnnonce,
  type AnnoncePige,
} from '../features/campagnes/campagnes'
import { useOptionsCampagnes } from '../features/campagnes/lecture-campagnes'
import AvertissementAppel from '../features/contacts/AvertissementAppel'
import { droitAppel } from '../features/contacts/consentement'
import { nomComplet, type Contact } from '../features/contacts/contacts'
import SelecteurContact from '../features/contacts/SelecteurContact'
import { formaterTelephone, lienAppel } from '../features/contacts/telephone'
import ContactExpress from '../features/saisie/ContactExpress'
import { useZones } from '../features/zones/lecture-zones'
import { dateDuJour, formaterDate } from '../lib/dates'
import { lire } from '../lib/donnees'
import { formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; annonce: AnnoncePige; vendeur: Contact | null }

/**
 * La fiche d'une annonce de pige : ce que dit l'annonce, son suivi d'appels, et le vendeur.
 * L'appel passe par la fiche contact du vendeur, qui porte son téléphone et son accord : sans
 * fiche, pas d'appel ; sans accord, un motif est demandé (et noté) ; une personne opposée au
 * démarchage n'est jamais appelée. La base applique les mêmes règles en notant l'appel.
 */
export default function FicheAnnonce() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const zones = useZones().lecture
  const campagnes = useOptionsCampagnes()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [tour, setTour] = useState(0)
  const [modification, setModification] = useState(false)
  const [appel, setAppel] = useState(false)
  const [creationVendeur, setCreationVendeur] = useState(false)
  const [choixVendeur, setChoixVendeur] = useState(false)
  // Le motif d'un appel sans accord, enregistré pendant que la fiche est ouverte.
  const [motifNote, setMotifNote] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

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
  }, [id, tour])

  const retour = { vers: '/plus/prospection/pige', libelle: 'Pige' }
  if (lecture.phase !== 'pret') {
    return (
      <Page titre="Annonce" retour={retour}>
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
  const droit = vendeur === null ? null : droitAppel(vendeur)
  const peutNoter =
    vendeur !== null &&
    droit !== null &&
    (droit.autorise || (motifNote && droit.raison !== 'opposition'))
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
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', 'Annonce retirée')
    navigate('/plus/prospection/pige', { replace: true })
  }

  return (
    <Page
      titre={titre}
      retour={retour}
      actions={
        <MenuActions
          libelle="Actions sur l’annonce"
          elements={[
            { libelle: 'Modifier', icone: 'modifier', onChoisir: () => setModification(true) },
            {
              libelle: 'Retirer l’annonce',
              icone: 'archiver',
              danger: true,
              onChoisir: () => void retirer(),
            },
          ]}
        />
      }
    >
      <p className="-mt-2 text-sm text-encre-douce">
        {[annonce.ville, annonce.prix === null ? '' : formaterPrix(annonce.prix)]
          .filter((m) => m !== '')
          .join(' · ')}
      </p>
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}

      <section
        aria-label="Suivi des appels"
        className="flex flex-col gap-2 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          {annonce.reponse !== '' && (
            <Etiquette genre={genre}>{libelleReponsePige(annonce.reponse)}</Etiquette>
          )}
          <span className="text-base text-encre">{phraseSuiviAnnonce(annonce, aujourdhui)}</span>
        </div>
        {annonce.premier_appel_le !== null && (
          <p className="text-sm text-encre-douce">
            Premier appel le {formaterDate(annonce.premier_appel_le)}
          </p>
        )}
      </section>

      <Carte titre="Vendeur">
        {vendeur === null ? (
          <div className="flex flex-col gap-3">
            <p className="text-base text-encre">
              Pour appeler, créez la fiche du vendeur : elle porte son téléphone et son accord pour
              être appelé.
            </p>
            {choixVendeur ? (
              <SelecteurContact
                libelle="Chercher la fiche du vendeur"
                autoFocus
                onChoisir={(contact) => void lierVendeur(contact)}
              />
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Bouton icone="ajouter" onClick={() => setCreationVendeur(true)}>
                  Créer la fiche du vendeur
                </Bouton>
                <Bouton variante="secondaire" onClick={() => setChoixVendeur(true)}>
                  Il a déjà sa fiche
                </Bouton>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-base text-encre">
              <Link
                to={`/contacts/${vendeur.id}`}
                className="font-semibold text-accent-fort underline-offset-2 hover:underline"
              >
                {nomComplet(vendeur)}
              </Link>
              {vendeur.telephones[0] !== undefined && (
                <span className="text-encre-douce">
                  {' · '}
                  {formaterTelephone(vendeur.telephones[0])}
                </span>
              )}
            </p>
            {droit !== null && droit.autorise ? (
              vendeur.telephones[0] === undefined ? (
                <p className="text-sm text-encre-douce">
                  Accord enregistré, mais aucun téléphone sur la fiche.
                </p>
              ) : (
                <div className="flex">
                  <LienAction
                    libelle="Appeler"
                    icone="telephone"
                    href={lienAppel(vendeur.telephones[0])}
                  />
                </div>
              )
            ) : droit !== null && droit.raison === 'opposition' ? (
              <Message genre="erreur">
                Appel bloqué : ce vendeur s’oppose au démarchage. La pige ne peut pas l’appeler ;
                vous pouvez seulement lui écrire s’il vous a sollicité.
              </Message>
            ) : droit !== null ? (
              <AvertissementAppel
                contact={vendeur}
                raison={droit.raison}
                onEnregistre={() => setMotifNote(true)}
              />
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Bouton
                variante="secondaire"
                icone="telephone"
                disabled={!peutNoter}
                onClick={() => setAppel(true)}
              >
                {peutNoter ? 'Noter l’appel' : 'Noter l’appel : accord ou motif d’abord'}
              </Bouton>
              <Bouton variante="discret" onClick={() => void lierVendeur(null)}>
                Délier cette fiche
              </Bouton>
            </div>
          </div>
        )}
      </Carte>

      <Carte titre="L’annonce">
        <dl className="divide-y divide-bord">
          <Information nom="Adresse">{annonce.adresse === '' ? '—' : annonce.adresse}</Information>
          {zone !== undefined && <Information nom="Secteur">{zone.nom}</Information>}
          {annonce.type_bien !== '' && <Information nom="Bien">{annonce.type_bien}</Information>}
          {campagne !== undefined && (
            <Information nom="Campagne">
              <Link
                to={`/plus/prospection/campagnes/${campagne.valeur}`}
                className="text-accent-fort underline-offset-2 hover:underline"
              >
                {campagne.libelle}
              </Link>
            </Information>
          )}
          <Information nom="Saisie le">{formaterDate(annonce.created_at.slice(0, 10))}</Information>
          {annonce.notes !== '' && (
            <Information nom="Notes">
              <span className="whitespace-pre-line">{annonce.notes}</span>
            </Information>
          )}
        </dl>
        {annonce.lien !== '' && (
          <div className="mt-3 flex">
            <LienBouton icone="itineraire" href={annonce.lien} nouvelOnglet>
              Ouvrir l’annonce
            </LienBouton>
          </div>
        )}
      </Carte>

      <RegleDemarchage />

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
      <FenetreAppelPige
        ouverte={appel}
        onFermer={() => setAppel(false)}
        annonce={annonce}
        onNote={(suite) => {
          setAppel(false)
          setLecture({ phase: 'pret', annonce: suite, vendeur })
          setTour((t) => t + 1)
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
            notifier('succes', 'Fiche du vendeur créée : notez son accord avant d’appeler')
          }}
        />
      )}
    </Page>
  )
}
