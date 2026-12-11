import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import ChampChoix from '../components/ChampChoix'
import ChampRecherche from '../components/ChampRecherche'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import FenetreModale from '../components/FenetreModale'
import Liste from '../components/Liste'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import SuiteListe from '../components/SuiteListe'
import {
  brouillonVide,
  chercherContacts,
  creerContact,
  listerEtiquettes,
  preparerContact,
  ROLES,
  SOURCES,
  TEMPERATURES,
  type BrouillonContact,
  type Contact,
  type ErreursContact,
} from '../features/contacts/contacts'
import AlerteDoublons from '../features/contacts/AlerteDoublons'
import { chercherDoublons } from '../features/contacts/doublons'
import {
  FILTRES_VIDES,
  filtresMemorises,
  listeRestreinte,
  memoriserFiltres,
  nombreFiltres,
  type FiltresContacts,
} from '../features/contacts/filtres'
import FormulaireContact from '../features/contacts/FormulaireContact'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import LigneContact from '../features/contacts/LigneContact'
import IndexLettres from '../features/contacts/IndexLettres'
import {
  useIndexLettres,
  useJamaisContactes,
  useListeContacts,
} from '../features/contacts/lecture-contacts'
import {
  ancreLettre,
  groupesParLettre,
  lettreLue,
  type EntreeIndex,
} from '../features/contacts/liste-contacts'
import { memoriserParcours, type EtatParcours } from '../lib/parcours'
import { dateDuJour } from '../lib/dates'
import { accorder } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'
import { useTailleEcran } from '../lib/ecran'

/** Fiches qui ressemblent à celle qu'on allait créer, avec le brouillon qui les a fait remonter. */
type Alerte = { brouillon: BrouillonContact; doublons: Contact[] }

/** Fenêtre de création : le strict minimum, pour noter un contact en quelques secondes. */
function NouveauContact({ ouverte, onFermer }: { ouverte: boolean; onFermer: () => void }) {
  const naviguer = useNavigate()
  const { notifier } = useNotifications()
  const [brouillon, setBrouillon] = useState(brouillonVide)
  const [erreurs, setErreurs] = useState<ErreursContact>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [alerte, setAlerte] = useState<Alerte | null>(null)
  // L'alerte ne vaut que pour la saisie qui l'a déclenchée : une correction relance le contrôle.
  const doublons = alerte !== null && alerte.brouillon === brouillon ? alerte.doublons : []

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerContact(brouillon)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    if (doublons.length === 0) {
      // Si le contrôle lui-même échoue, on n'empêche pas d'enregistrer.
      const controle = await chercherDoublons(client, preparation.valeurs)
      if (controle.ok && controle.donnees.length > 0) {
        setAlerte({ brouillon, doublons: controle.donnees })
        setEnvoi(false)
        return
      }
    }
    const resultat = await creerContact(client, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Contact enregistré')
    // On arrive sur la fiche : c'est là que le reste se complète.
    void naviguer(`/contacts/${resultat.donnees.id}`)
  }

  const preparation = doublons.length > 0 ? preparerContact(brouillon) : null

  return (
    <FenetreModale
      ouverte={ouverte}
      titre="Nouveau contact"
      onFermer={onFermer}
      pied={
        <>
          <Bouton
            type="submit"
            form="nouveau-contact"
            variante={doublons.length > 0 ? 'secondaire' : 'principal'}
            pleineLargeur
            disabled={envoi}
          >
            {envoi ? 'Enregistrement…' : doublons.length > 0 ? 'Créer quand même' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="nouveau-contact"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {/* En tête de fenêtre : visible sans faire défiler, même sur un petit écran. */}
        {doublons.length > 0 && (
          <AlerteDoublons
            doublons={doublons}
            valeurs={preparation?.ok === true ? preparation.valeurs : null}
          />
        )}
        <FormulaireContact court brouillon={brouillon} erreurs={erreurs} onChange={setBrouillon} />
      </form>
    </FenetreModale>
  )
}

const VUES = [
  { valeur: 'tous', libelle: 'Tous' },
  { valeur: 'sans_action', libelle: 'Sans prochaine action' },
] as const

/**
 * Liste des contacts : recherche instantanée, filtres combinables, défilement progressif.
 * Une vue réunit les contacts sans prochaine action (aucune tâche à faire). La recherche, les
 * filtres et la vue sont gardés en mémoire tant que l'onglet reste ouvert.
 */
export default function Contacts() {
  const [archives, setArchives] = useState(false)
  const [filtres, setFiltres] = useState<FiltresContacts>(filtresMemorises)
  const [panneau, setPanneau] = useState(() => nombreFiltres(filtres) > 0)
  const [etiquettes, setEtiquettes] = useState<string[]>([])
  const [creation, setCreation] = useState(false)
  const [nbSansAction, setNbSansAction] = useState<number | null>(null)
  // Les fiches archivées n'ont pas besoin de prochaine action : la vue ne s'y applique pas.
  const sansAction = filtres.sansAction && !archives
  const liste = useListeContacts({ ...filtres, sansAction }, archives)
  // Une lecture au plus par page : savoir qui n'a jamais été joint (le reste est sur la fiche).
  const jamaisContactes = useJamaisContactes(liste.contacts)
  const aujourdhui = dateDuJour()
  const restreinte = listeRestreinte(filtres)
  const nbFiltres = nombreFiltres(filtres)
  // Sur téléphone et tablette, le « + » crée un contact (« Nouveau contact express »).
  useCreationDeLaPage('contact')
  // Repères de A à Z (étape G.7) : seulement dans l'ordre alphabétique de toute la liste ;
  // avec une recherche, un filtre ou la vue « Sans prochaine action », pas de lettres.
  const alphabetique = !restreinte && !sansAction
  const ecran = useTailleEcran()
  const indexLettres = useIndexLettres({
    actif: alphabetique && ecran !== 'ordinateur',
    archives,
    total: liste.total,
    complete: !liste.resteALire && !liste.chargement && !liste.rafraichissement,
    contacts: liste.contacts,
  })
  const [listeAffichee, setListeAffichee] = useState<HTMLElement | null>(null)
  // La lettre touchée dans l'index, tant que ses noms ne sont pas encore lus.
  const lettreVisee = useRef<EntreeIndex | null>(null)
  const { chargerJusqua, resteALire, suiteEnCours, erreurSuite } = liste
  const nbLus = liste.contacts.length

  /** Descend aux noms d'une lettre, s'ils sont lus ; dit si c'est fait. */
  function descendreA(entree: EntreeIndex): boolean {
    if (nbLus <= entree.rang) return false
    document.getElementById(ancreLettre(entree.lettre))?.scrollIntoView({ block: 'start' })
    return true
  }

  // Toucher une lettre pas encore lue : la suite se lit jusqu'à elle, puis la page y descend.
  function choisirLettre(entree: EntreeIndex) {
    lettreVisee.current = null
    if (descendreA(entree)) return
    lettreVisee.current = entree
    chargerJusqua(entree.rang)
  }

  useEffect(() => {
    const visee = lettreVisee.current
    if (visee === null || suiteEnCours) return
    if (nbLus > visee.rang) {
      document.getElementById(ancreLettre(visee.lettre))?.scrollIntoView({ block: 'start' })
      lettreVisee.current = null
    } else if (!resteALire || erreurSuite !== null) {
      lettreVisee.current = null
    } else {
      // Au-delà de 1 000 noms, une lecture ne suffit pas : on relit jusqu'à la lettre.
      chargerJusqua(visee.rang)
    }
  }, [nbLus, resteALire, suiteEnCours, erreurSuite, chargerJusqua])

  // Nombre de fiches sans prochaine action, affiché sur l'onglet (toutes fiches actives).
  useEffect(() => {
    let actif = true
    void chercherContacts(exigerSupabase(), {
      conditions: [{ colonne: 'prochaine_action_le', genre: 'vide' }],
      taille: 1,
      compter: true,
    }).then((resultat) => {
      if (actif && resultat.ok) setNbSansAction(resultat.donnees.total)
    })
    return () => {
      actif = false
    }
  }, [])

  // La liste lue est gardée pour l'onglet : depuis une fiche ouverte ici, « suivant » mène au
  // contact suivant de cette liste, dans cet ordre et avec ces filtres.
  const { cle, total, rafraichissement, erreur, contacts } = liste
  useEffect(() => {
    if (cle === null || total === null || rafraichissement || erreur !== null) return
    memoriserParcours('contacts', { cle, total, ids: contacts.map((contact) => contact.id) })
  }, [cle, total, rafraichissement, erreur, contacts])
  const etatLien: EtatParcours | undefined = cle === null ? undefined : { parcours: cle }

  // Les étiquettes existantes alimentent le filtre ; sans elles, le reste fonctionne.
  useEffect(() => {
    let actif = true
    void listerEtiquettes(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) setEtiquettes(resultat.donnees)
    })
    return () => {
      actif = false
    }
  }, [])

  function changerFiltres(valeurs: Partial<FiltresContacts>) {
    const suivants = { ...filtres, ...valeurs }
    setFiltres(suivants)
    memoriserFiltres(suivants)
  }

  // Une étiquette mémorisée qui n'existe plus reste proposée, pour pouvoir la retirer.
  const optionsEtiquettes = [
    ...(filtres.etiquette !== '' && !etiquettes.includes(filtres.etiquette)
      ? [filtres.etiquette]
      : []),
    ...etiquettes,
  ].map((etiquette) => ({ valeur: etiquette, libelle: etiquette }))

  // Une seule façon de créer par écran : sous 1024 px, c'est le « + » flottant.
  const ajouter = (
    <div className="hidden lg:block">
      <Bouton icone="ajouter" onClick={() => setCreation(true)}>
        Ajouter
      </Bouton>
    </div>
  )

  const decompte =
    liste.total === null
      ? null
      : sansAction
        ? `${accorder(liste.total, restreinte ? 'contact trouvé' : 'contact', restreinte ? 'contacts trouvés' : 'contacts')} sans prochaine action, par ordre alphabétique`
        : archives
          ? accorder(
              liste.total,
              restreinte ? 'archivé trouvé' : 'contact archivé',
              restreinte ? 'archivés trouvés' : 'contacts archivés',
            )
          : restreinte
            ? accorder(liste.total, 'contact trouvé', 'contacts trouvés')
            : `${accorder(liste.total, 'contact')}, par ordre alphabétique`

  return (
    <Page titre={archives ? 'Contacts archivés' : 'Contacts'} actions={!archives && ajouter}>
      {!archives && (
        <Onglets
          libelle="Vues des contacts"
          options={VUES.map((vue) =>
            vue.valeur === 'sans_action' ? { ...vue, compteur: nbSansAction } : vue,
          )}
          valeur={filtres.sansAction ? 'sans_action' : 'tous'}
          onChange={(vue) => changerFiltres({ sansAction: vue === 'sans_action' })}
        />
      )}
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <ChampRecherche
            libelle="Rechercher un contact"
            placeholder="Rechercher un contact"
            data-raccourci-recherche=""
            aria-keyshortcuts="/ Control+K"
            valeur={filtres.recherche}
            onChange={(recherche) => changerFiltres({ recherche })}
          />
        </div>
        <Bouton
          variante="secondaire"
          icone="filtrer"
          aria-expanded={panneau}
          aria-controls="filtres-contacts"
          onClick={() => setPanneau(!panneau)}
        >
          <span className="sr-only md:not-sr-only">Filtres</span>
          {nbFiltres > 0 && (
            <span className="rounded-full bg-accent px-2 text-sm text-sur-plein">
              <span className="sr-only">(</span>
              {nbFiltres}
              <span className="sr-only"> choisis)</span>
            </span>
          )}
        </Bouton>
      </div>

      {panneau && (
        <div id="filtres-contacts" className="rounded-2xl bg-surface p-4 ring-1 ring-bord">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <ChampChoix
              libelle="Rôle"
              optionVide="Tous"
              options={ROLES}
              value={filtres.role}
              onChange={(evenement) =>
                changerFiltres({
                  role: ROLES.find((r) => r.valeur === evenement.target.value)?.valeur ?? '',
                })
              }
            />
            <ChampChoix
              libelle="Étiquette"
              optionVide="Toutes"
              options={optionsEtiquettes}
              value={filtres.etiquette}
              onChange={(evenement) => changerFiltres({ etiquette: evenement.target.value })}
            />
            <ChampChoix
              libelle="Source"
              optionVide="Toutes"
              options={SOURCES}
              value={filtres.source}
              onChange={(evenement) =>
                changerFiltres({
                  source: SOURCES.find((s) => s.valeur === evenement.target.value)?.valeur ?? '',
                })
              }
            />
            <ChampChoix
              libelle="Température"
              optionVide="Toutes"
              options={TEMPERATURES}
              value={filtres.temperature}
              onChange={(evenement) =>
                changerFiltres({
                  temperature:
                    TEMPERATURES.find((t) => t.valeur === evenement.target.value)?.valeur ?? '',
                })
              }
            />
          </div>
          {nbFiltres > 0 && (
            <div className="mt-2 -mb-2 -ml-2">
              <Bouton
                variante="discret"
                icone="fermer"
                onClick={() =>
                  changerFiltres({
                    ...FILTRES_VIDES,
                    recherche: filtres.recherche,
                    sansAction: filtres.sansAction,
                  })
                }
              >
                Retirer les filtres
              </Bouton>
            </div>
          )}
        </div>
      )}

      {liste.chargement && <EtatChargement />}
      {liste.erreur !== null && (
        <Message genre="erreur">Les contacts n'ont pas pu être lus. {liste.erreur}</Message>
      )}

      {!liste.chargement && liste.erreur === null && liste.contacts.length === 0 && (
        <>
          {restreinte ? (
            <EtatVide
              icone="recherche"
              titre="Aucun contact trouvé"
              action={
                <Bouton
                  variante="secondaire"
                  onClick={() =>
                    changerFiltres({ ...FILTRES_VIDES, sansAction: filtres.sansAction })
                  }
                >
                  Tout afficher
                </Bouton>
              }
            >
              Aucune fiche{archives ? ' archivée' : ''} ne correspond à cette recherche
              {nbFiltres > 0 ? ' et à ces filtres' : ''}.
            </EtatVide>
          ) : sansAction ? (
            <EtatVide icone="succes" titre="Tous vos contacts ont une prochaine action">
              Chaque fiche active a au moins une tâche datée : personne n'est oublié.
            </EtatVide>
          ) : archives ? (
            <EtatVide icone="archiver" titre="Aucun contact archivé">
              Les fiches que vous archivez sont rangées ici. Vous pouvez les restaurer à tout
              moment.
            </EtatVide>
          ) : (
            <EtatVide icone="contacts" titre="Aucun contact pour l'instant">
              Un nom et un téléphone suffisent pour commencer : le reste se complète ensuite.
            </EtatVide>
          )}
        </>
      )}

      {liste.contacts.length > 0 && liste.erreur === null && (
        <div
          className={`flex flex-col gap-4 ${liste.rafraichissement ? 'opacity-60' : ''}`}
          aria-busy={liste.rafraichissement}
        >
          {decompte !== null && (
            <p className="text-sm text-encre-douce" aria-live="polite">
              {decompte}
            </p>
          )}
          {alphabetique ? (
            <div
              ref={setListeAffichee}
              className={`flex flex-col gap-2 ${indexLettres !== null && indexLettres.length > 1 ? 'pr-7 md:pr-3 lg:pr-0' : ''}`}
            >
              {groupesParLettre(liste.contacts).map((groupe, rang, groupes) => {
                // L'ancre va au premier groupe d'une lettre (un tri inattendu peut la répéter).
                const premier =
                  groupes.findIndex((autre) => autre.lettre === groupe.lettre) === rang
                return (
                  <section
                    key={`${groupe.lettre}-${groupe.lignes[0]?.id ?? rang}`}
                    id={premier ? ancreLettre(groupe.lettre) : undefined}
                    className="flex flex-col gap-1"
                  >
                    {/* La lettre reste collée en haut tant qu'on défile dans son groupe. */}
                    <h2 className="sticky top-0 z-10 -mx-4 bg-fond/95 px-5 py-1.5 text-sm font-semibold text-encre-douce backdrop-blur-sm md:-mx-8 md:px-9">
                      <span aria-hidden="true">{groupe.lettre}</span>
                      <span className="sr-only">Noms en {lettreLue(groupe.lettre)}</span>
                    </h2>
                    <Liste>
                      {groupe.lignes.map((contact) => (
                        <LigneContact
                          key={contact.id}
                          contact={contact}
                          aujourdhui={aujourdhui}
                          jamaisContacte={jamaisContactes.get(contact.id)}
                          sansAction={sansAction}
                          etat={etatLien}
                        />
                      ))}
                    </Liste>
                  </section>
                )
              })}
            </div>
          ) : (
            <Liste>
              {liste.contacts.map((contact) => (
                <LigneContact
                  key={contact.id}
                  contact={contact}
                  aujourdhui={aujourdhui}
                  jamaisContacte={jamaisContactes.get(contact.id)}
                  sansAction={sansAction}
                  etat={etatLien}
                />
              ))}
            </Liste>
          )}
          {alphabetique && indexLettres !== null && (
            <IndexLettres entrees={indexLettres} onChoisir={choisirLettre} liste={listeAffichee} />
          )}
          <SuiteListe
            resteALire={liste.resteALire}
            suiteEnCours={liste.suiteEnCours}
            erreurSuite={liste.erreurSuite}
            chargerSuite={liste.chargerSuite}
          />
        </div>
      )}

      {!liste.chargement && (
        <div className="self-start">
          <Bouton
            variante="discret"
            icone={archives ? 'retour' : 'archiver'}
            onClick={() => setArchives(!archives)}
          >
            {archives ? 'Revenir aux contacts' : 'Voir les contacts archivés'}
          </Bouton>
        </div>
      )}
      {/* La fenêtre n'existe que le temps de la saisie : elle repart vide à chaque ouverture. */}
      {creation && <NouveauContact ouverte onFermer={() => setCreation(false)} />}
    </Page>
  )
}
