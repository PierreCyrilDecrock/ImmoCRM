import ZoneListe from '../components/ZoneListe'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import ChampRecherche from '../components/ChampRecherche'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import FenetreModale from '../components/FenetreModale'
import Liste from '../components/Liste'
import MenuFiltre from '../components/MenuFiltre'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Onglets from '../components/Onglets'
import { ongletDeLAdresse, PARAMETRE_ONGLET } from '../components/onglets-page'
import Page from '../components/Page'
import Pagination from '../components/Pagination'
import { usePaginationListe } from '../components/pagination-liste'
import SuiteListe from '../components/SuiteListe'
import Tableau, { type ColonneAffichee } from '../components/Tableau'
import {
  brouillonVide,
  chercherContacts,
  creerContact,
  listerEtiquettes,
  nomAvecCivilite,
  nomComplet,
  nomDeListe,
  preparerContact,
  ROLES,
  SOURCES,
  TAILLE_PAGE_CONTACTS,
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
  memoriserAdresseListe,
  memoriserFiltres,
  nombreFiltres,
  pageDeLAdresse,
  PARAMETRE_PAGE,
  parametresAvecPage,
  triApplique,
  TRIS,
  VUES_CONTACTS,
  type FiltresContacts,
  type VueContacts,
} from '../features/contacts/filtres'
import FormulaireContact from '../features/contacts/FormulaireContact'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import { initialesDe } from '../features/saisie/recents'
import IndexLettres from '../features/contacts/IndexLettres'
import InitialesRole from '../features/contacts/InitialesRole'
import LigneContact from '../features/contacts/LigneContact'
import {
  useIndexLettres,
  useJamaisContactes,
  useListeContacts,
} from '../features/contacts/lecture-contacts'
import {
  celluleDernierEchange,
  celluleProchaineAction,
  repereContact,
  rolesDuContact,
  teinteRole,
} from '../features/contacts/ligne-contact'
import {
  ancreLettre,
  groupesParLettre,
  lettreLue,
  type EntreeIndex,
} from '../features/contacts/liste-contacts'
import PuceTemperature from '../features/contacts/PuceTemperature'
import { memoriserParcours, type EtatParcours } from '../lib/parcours'
import { dateDuJour } from '../lib/dates'
import { etatAvecTitre } from '../lib/navigation'
import { accorder, formaterNombre } from '../lib/nombres'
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

/** Les trois onglets de la liste (maquette c01). */
const LIBELLES_VUES: Record<VueContacts, string> = {
  tous: 'Tous',
  sans_action: 'Sans prochaine action',
  archives: 'Archivés',
}

/** Les colonnes du tableau (ordinateur), pour une page donnée. */
function colonnesContacts(
  aujourdhui: string,
  jamaisContactes: ReadonlyMap<string, boolean>,
  sansAction: boolean,
): ColonneAffichee<Contact>[] {
  return [
    {
      cle: 'nom',
      titre: 'Nom',
      largeur: '30%',
      rendu: (contact) => {
        const nom = nomDeListe(contact)
        return (
          <span className="flex items-center gap-3">
            <InitialesRole
              initiales={initialesDe(nomComplet(contact))}
              teinte={teinteRole(contact)}
              role={rolesDuContact(contact)}
            />
            <span className="min-w-0">
              {nom.debut !== '' && <span className="font-normal">{nom.debut} </span>}
              {nom.nom}
            </span>
          </span>
        )
      },
    },
    { cle: 'role', titre: 'Rôle', largeur: '16%', rendu: (contact) => rolesDuContact(contact) },
    {
      cle: 'temperature',
      titre: 'Température',
      largeur: '14%',
      rendu: (contact) => {
        const repere = repereContact(contact)
        return repere === null ? (
          <span className="text-encre-douce">
            <span aria-hidden="true">—</span>
            <span className="sr-only">Non renseignée</span>
          </span>
        ) : (
          <PuceTemperature temperature={repere.temperature} texte={repere.texte} />
        )
      },
    },
    {
      cle: 'prochaine',
      titre: 'Prochaine action',
      largeur: '22%',
      rendu: (contact) => {
        const cellule = celluleProchaineAction(contact, aujourdhui, sansAction)
        const couleur =
          cellule.genre === 'retard'
            ? 'font-medium text-danger'
            : cellule.genre === 'aucune'
              ? 'text-encre-douce'
              : ''
        return (
          <span className={couleur}>
            <span aria-hidden="true">{cellule.texte}</span>
            <span className="sr-only">{cellule.annonce}</span>
          </span>
        )
      },
    },
    {
      cle: 'dernier',
      titre: 'Dernier échange',
      largeur: '18%',
      rendu: (contact) =>
        celluleDernierEchange(contact, aujourdhui, jamaisContactes.get(contact.id)) ?? '',
    },
  ]
}

/**
 * Liste des contacts (étape H.7, maquette c01). En-tête « Contacts 248 » et « Nouveau
 * contact » ; onglets Tous, Sans prochaine action, Archivés (dans l'adresse) ; recherche par
 * la base et filtres en menus, gardés pendant la session. Sur ordinateur, un tableau paginé
 * « 1 à 50 sur 248 », la page dans l'adresse (`?page=3`) ; au téléphone et à la tablette, la
 * liste de A à Z avec ses titres de lettre et son index au bord droit, lue au fil du
 * défilement. La base lit 50 fiches à la fois, comme avant.
 */
export default function Contacts() {
  const [parametres, setParametres] = useSearchParams()
  const location = useLocation()
  const vue = ongletDeLAdresse(parametres.get(PARAMETRE_ONGLET), VUES_CONTACTS, 'tous')
  const page = pageDeLAdresse(parametres.get(PARAMETRE_PAGE))
  const archives = vue === 'archives'
  const sansAction = vue === 'sans_action'
  const ecran = useTailleEcran()
  const ordinateur = ecran === 'ordinateur'
  const [filtres, setFiltres] = useState<FiltresContacts>(filtresMemorises)
  const tri = triApplique(filtres.tri, vue, ordinateur)
  const [etiquettes, setEtiquettes] = useState<string[]>([])
  const [creation, setCreation] = useState(false)
  const [nbSansAction, setNbSansAction] = useState<number | null>(null)
  const liste = useListeContacts(filtres, vue, tri)
  // Une lecture au plus par page : savoir qui n'a jamais été joint (le reste est sur la fiche).
  const jamaisContactes = useJamaisContactes(liste.contacts)
  const aujourdhui = dateDuJour()
  const restreinte = listeRestreinte(filtres)
  const nbFiltres = nombreFiltres(filtres)
  const hautDuTableau = useRef<HTMLDivElement>(null)
  // Sur téléphone et tablette, le « + » crée un contact (« Nouveau contact express »).
  useCreationDeLaPage('contact')

  // Ordinateur : la page du tableau est dans l'adresse ; le retour d'une fiche y ramène.
  const pagination = usePaginationListe(
    liste,
    TAILLE_PAGE_CONTACTS,
    ordinateur ? 'pages' : 'suivants',
    false,
    {
      debut: (page - 1) * TAILLE_PAGE_CONTACTS,
      changer: (debut) => {
        setParametres(
          (actuels) => parametresAvecPage(actuels, Math.floor(debut / TAILLE_PAGE_CONTACTS) + 1),
          { replace: true },
        )
        hautDuTableau.current?.scrollIntoView({ block: 'start' })
      },
    },
  )

  // L'adresse de la liste (onglet et page), pour le lien « ‹ Contacts » de la fiche.
  useEffect(() => memoriserAdresseListe(location.search), [location.search])

  // Repères de A à Z (étape G.7), au téléphone et à la tablette : seulement dans l'ordre
  // alphabétique de toute la liste ; avec une recherche, un filtre ou la vue « Sans prochaine
  // action », pas de lettres.
  const alphabetique = !ordinateur && !restreinte && !sansAction
  const indexLettres = useIndexLettres({
    actif: alphabetique,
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
  // contact suivant de cette liste, dans cet ordre et avec ces filtres (« 12 sur 48 »).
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

  /** Change recherche, filtres ou ordre : la liste repart de la première page. */
  function changerFiltres(valeurs: Partial<FiltresContacts>) {
    const suivants = { ...filtres, ...valeurs }
    setFiltres(suivants)
    memoriserFiltres(suivants)
    if (page > 1) setParametres((actuels) => parametresAvecPage(actuels, 1), { replace: true })
  }

  /** Change d'onglet : la liste repart de la première page. */
  function changerVue(suivante: VueContacts) {
    setParametres(
      (actuels) => {
        const suite = parametresAvecPage(actuels, 1)
        if (suivante === 'tous') suite.delete(PARAMETRE_ONGLET)
        else suite.set(PARAMETRE_ONGLET, suivante)
        return suite
      },
      { replace: true },
    )
  }

  // Une étiquette mémorisée qui n'existe plus reste proposée, pour pouvoir la retirer.
  const optionsEtiquettes = [
    ...(filtres.etiquette !== '' && !etiquettes.includes(filtres.etiquette)
      ? [filtres.etiquette]
      : []),
    ...etiquettes,
  ].map((etiquette) => ({ valeur: etiquette, libelle: etiquette }))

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

  // « Contacts 248 » : le nombre de fiches actives, quand la liste les montre toutes.
  const compteur =
    vue === 'tous' && !restreinte && liste.total !== null && !liste.rafraichissement
      ? formaterNombre(liste.total)
      : undefined

  const vide = !liste.chargement && liste.erreur === null && liste.contacts.length === 0
  const ligne = (contact: Contact) => (
    <LigneContact
      key={contact.id}
      contact={contact}
      aujourdhui={aujourdhui}
      jamaisContacte={jamaisContactes.get(contact.id)}
      sansAction={sansAction}
      etat={etatLien}
    />
  )

  return (
    <Page
      titre="Contacts"
      large={ordinateur}
      enTete={
        <EnTetePage
          titre="Contacts"
          compteur={compteur}
          // Une seule façon de créer par écran : sous 1024 px, c'est le « + » flottant.
          action={
            ordinateur ? (
              <Bouton icone="ajouter" onClick={() => setCreation(true)}>
                Nouveau contact
              </Bouton>
            ) : undefined
          }
        />
      }
    >
      <Onglets
        libelle="Vues des contacts"
        forme="soulignee"
        options={VUES_CONTACTS.map((valeur) => ({
          valeur,
          libelle: LIBELLES_VUES[valeur],
          // Un compteur gris : une fiche sans suite n'est pas un retard (le rouge leur est réservé).
          ...(valeur === 'sans_action' ? { compteur: nbSansAction } : {}),
        }))}
        valeur={vue}
        onChange={changerVue}
        panneau="contacts-liste"
      />

      <div
        id="contacts-liste"
        role="tabpanel"
        aria-labelledby={`contacts-liste-${vue}`}
        className="flex min-w-0 flex-col gap-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 basis-full lg:max-w-md lg:flex-1 lg:basis-auto">
            <ChampRecherche
              libelle="Rechercher un contact"
              placeholder="Nom, téléphone, courriel ou adresse"
              valeur={filtres.recherche}
              onChange={(recherche) => changerFiltres({ recherche })}
            />
          </div>
          <MenuFiltre
            libelle="Rôle"
            optionVide="tous"
            options={ROLES}
            valeur={filtres.role}
            onChange={(role) => changerFiltres({ role })}
          />
          <MenuFiltre
            libelle="Température"
            optionVide="toutes"
            options={TEMPERATURES}
            valeur={filtres.temperature}
            onChange={(temperature) => changerFiltres({ temperature })}
          />
          <MenuFiltre
            libelle="Source"
            optionVide="toutes"
            options={SOURCES}
            valeur={filtres.source}
            onChange={(source) => changerFiltres({ source })}
          />
          {optionsEtiquettes.length > 0 && (
            <MenuFiltre
              libelle="Étiquette"
              optionVide="toutes"
              options={optionsEtiquettes}
              valeur={filtres.etiquette}
              onChange={(etiquette) => changerFiltres({ etiquette })}
            />
          )}
          {nbFiltres > 0 && (
            <Bouton
              variante="discret"
              icone="fermer"
              onClick={() =>
                changerFiltres({ ...FILTRES_VIDES, recherche: filtres.recherche, tri: filtres.tri })
              }
            >
              Retirer les filtres
            </Bouton>
          )}
          {/* Ordinateur : l'ordre se choisit ; ailleurs, la liste reste de A à Z (index). */}
          {ordinateur && !sansAction && (
            <span className="ml-auto">
              <MenuFiltre
                libelle="Tri"
                options={TRIS}
                valeur={tri}
                onChange={(choisi) => {
                  if (choisi !== '') changerFiltres({ tri: choisi })
                }}
              />
            </span>
          )}
        </div>

        {liste.chargement && <EtatChargement />}
        {liste.erreur !== null && (
          <Message genre="erreur">Les contacts n'ont pas pu être lus. {liste.erreur}</Message>
        )}

        {vide &&
          (restreinte ? (
            <EtatVide
              icone="recherche"
              titre="Aucun contact trouvé"
              action={
                <Bouton
                  variante="secondaire"
                  onClick={() => changerFiltres({ ...FILTRES_VIDES, tri: filtres.tri })}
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
          ))}

        {liste.contacts.length > 0 && liste.erreur === null && ordinateur && (
          <div
            ref={hautDuTableau}
            className={`flex scroll-mt-4 flex-col gap-4 ${liste.rafraichissement ? 'opacity-60' : ''}`}
            aria-busy={liste.rafraichissement || pagination.enCours}
          >
            {pagination.lignes.length > 0 ? (
              <Tableau
                libelle={
                  archives
                    ? 'Contacts archivés'
                    : sansAction
                      ? 'Contacts sans prochaine action'
                      : 'Contacts'
                }
                colonnes={colonnesContacts(aujourdhui, jamaisContactes, sansAction)}
                lignes={pagination.lignes}
                versLigne={(contact) => `/contacts/${contact.id}`}
                etatLigne={(contact) => etatAvecTitre(etatLien, nomAvecCivilite(contact))}
              />
            ) : (
              pagination.erreur === null && <EtatChargement />
            )}
            <Pagination pagination={pagination} quoi="contacts" />
          </div>
        )}

        {liste.contacts.length > 0 && liste.erreur === null && !ordinateur && (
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
              <ZoneListe>
                <div
                  ref={setListeAffichee}
                  className={`flex flex-col gap-2 ${indexLettres !== null && indexLettres.length > 1 ? 'pr-7 md:pr-3' : ''}`}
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
                        <Liste>{groupe.lignes.map(ligne)}</Liste>
                      </section>
                    )
                  })}
                </div>
              </ZoneListe>
            ) : (
              <Liste>{liste.contacts.map(ligne)}</Liste>
            )}
            {alphabetique && indexLettres !== null && (
              <IndexLettres
                entrees={indexLettres}
                onChoisir={choisirLettre}
                liste={listeAffichee}
              />
            )}
            <SuiteListe
              resteALire={liste.resteALire}
              suiteEnCours={liste.suiteEnCours}
              erreurSuite={liste.erreurSuite}
              chargerSuite={liste.chargerSuite}
            />
          </div>
        )}
      </div>

      {/* La fenêtre n'existe que le temps de la saisie : elle repart vide à chaque ouverture. */}
      {creation && <NouveauContact ouverte onFermer={() => setCreation(false)} />}
    </Page>
  )
}
