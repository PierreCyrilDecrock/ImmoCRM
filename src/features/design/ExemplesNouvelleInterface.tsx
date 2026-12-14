import Bouton from '../../components/Bouton'
import EnTetePage from '../../components/EnTetePage'
import Etiquette from '../../components/Etiquette'
import FriseEtapes from '../../components/FriseEtapes'
import OngletsPage from '../../components/OngletsPage'
import Pagination from '../../components/Pagination'
import { usePaginationListe } from '../../components/pagination-liste'
import Tableau, { type ColonneAffichee } from '../../components/Tableau'
import Tuile from '../../components/Tuile'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import InitialesRole from '../contacts/InitialesRole'
import type { TeinteRole } from '../contacts/ligne-contact'

/** Une ligne de contact inventée, pour le tableau d'exemple. */
type ContactExemple = {
  id: string
  nom: string
  initiales: string
  teinte: TeinteRole
  role: string
  prochaine: string
  retard: boolean
  dernier: string
}

const PRENOMS = ['Camille', 'Dominique', 'Alix', 'Sacha', 'Noa', 'Charlie', 'Maxime', 'Lou']
const NOMS = ['Fictif', 'Exemple', 'Modèle', 'Essai', 'Brouillon', 'Maquette']
const ROLES: readonly { teinte: TeinteRole; role: string }[] = [
  { teinte: 'vendeur', role: 'Vendeur' },
  { teinte: 'acquereur', role: 'Acquéreur' },
  { teinte: 'prospect', role: 'Prospect' },
  { teinte: 'prospect', role: 'Notaire' },
]

/** 26 contacts inventés, toujours les mêmes. */
const CONTACTS: readonly ContactExemple[] = Array.from({ length: 26 }, (_, rang) => {
  const prenom = PRENOMS[rang % PRENOMS.length] ?? 'Camille'
  const nom = NOMS[rang % NOMS.length] ?? 'Fictif'
  const role = ROLES[rang % ROLES.length] ?? { teinte: 'prospect', role: 'Prospect' }
  return {
    id: `exemple-${rang}`,
    nom: `${prenom} ${nom}`,
    initiales: `${prenom[0] ?? ''}${nom[0] ?? ''}`,
    teinte: role.teinte,
    role: role.role,
    prochaine: rang % 5 === 0 ? 'Relance en retard de 2 j' : `Rappel le ${(rang % 27) + 1} janv.`,
    retard: rang % 5 === 0,
    dernier: rang % 3 === 0 ? 'Jamais contacté' : `il y a ${rang + 1} j · appel`,
  }
})

/** Lecture inventée, page par page, avec un court délai comme la base. */
const lireExemples: LecteurPage<ContactExemple> = (_cle, debut, compter, taille = 8) =>
  new Promise((resolve) => {
    window.setTimeout(() => {
      resolve({
        ok: true,
        donnees: {
          lignes: CONTACTS.slice(debut, debut + taille),
          total: compter ? CONTACTS.length : null,
        },
      })
    }, 150)
  })

const COLONNES: readonly ColonneAffichee<ContactExemple>[] = [
  {
    cle: 'nom',
    titre: 'Nom',
    largeur: '32%',
    rendu: (c) => (
      <span className="flex items-center gap-3">
        <InitialesRole initiales={c.initiales} teinte={c.teinte} role={c.role} />
        {c.nom}
      </span>
    ),
  },
  {
    cle: 'role',
    titre: 'Rôle',
    largeur: '18%',
    telephone: 'fin',
    rendu: (c) => (
      <Etiquette
        genre={
          c.teinte === 'vendeur' ? 'vendeur' : c.teinte === 'acquereur' ? 'acquereur' : 'neutre'
        }
      >
        {c.role}
      </Etiquette>
    ),
  },
  {
    cle: 'prochaine',
    titre: 'Prochaine action',
    largeur: '26%',
    rendu: (c) => (
      <span className={c.retard ? 'font-semibold text-danger' : ''}>{c.prochaine}</span>
    ),
  },
  {
    cle: 'dernier',
    titre: 'Dernier échange',
    masqueeTablette: true,
    telephone: 'masquee',
    rendu: (c) => <span className="text-encre-douce">{c.dernier}</span>,
  },
]

/** Le tableau inventé et sa pagination, dans l'une ou l'autre forme. */
function TableauPagine({ forme }: { forme: 'pages' | 'suivants' }) {
  const liste = useListePaginee('', lireExemples, 8)
  const pagination = usePaginationListe(liste, 8, forme)
  return (
    <div className="flex flex-col gap-3">
      <Tableau
        libelle="Contacts inventés"
        colonnes={COLONNES}
        lignes={pagination.lignes}
        versLigne={() => '/plus/composants'}
      />
      <Pagination pagination={pagination} quoi="contacts inventés" />
    </div>
  )
}

/**
 * Les composants de la nouvelle interface (étape H.1), avec des données inventées : couleurs
 * qui portent un sens, typographie, en-tête de page, onglets, tableau, pagination, tuiles et
 * frise des étapes. Montrés dans la page « Composants de l'interface ».
 */
export default function ExemplesNouvelleInterface() {
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-bold text-encre">Couleurs qui portent un sens</h3>
        <div className="flex flex-wrap gap-2">
          <Etiquette genre="vendeur">Vendeur</Etiquette>
          <Etiquette genre="acquereur">Acquéreur</Etiquette>
          <Etiquette genre="danger">En retard · urgent</Etiquette>
          <Etiquette genre="alerte">À surveiller</Etiquette>
          <Etiquette genre="succes">Fait · acquis</Etiquette>
          <Etiquette genre="nouveau">Nouveau</Etiquette>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <InitialesRole initiales="CF" teinte="vendeur" role="Vendeur" />
          <InitialesRole initiales="DE" teinte="acquereur" role="Acquéreur" />
          <InitialesRole initiales="AM" teinte="prospect" role="Notaire" />
          <Bouton>Action principale</Bouton>
        </div>
        <p className="text-sm text-encre-douce">
          Le bleu marque l’action principale. Vendeur et acquéreur diffèrent aussi par la clarté ;
          le rouge est réservé aux retards.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-bold text-encre">Typographie</h3>
        <p className="font-titre text-titre font-extrabold tracking-tight text-encre">
          Titre en Manrope
        </p>
        <p className="text-base text-encre">
          Texte courant en Inter, 14 px sur ordinateur, 16 px au téléphone et à la tablette.
        </p>
        <p className="text-sm text-encre-douce">Texte secondaire, 13 px sur ordinateur.</p>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-bold text-encre">En-tête de page et onglets</h3>
        <div className="rounded-2xl bg-fond p-4 ring-1 ring-bord">
          <EnTetePage
            fil={[
              { libelle: 'Projets', vers: '/plus/composants' },
              { libelle: 'Vendeurs', vers: '/plus/composants' },
              { libelle: 'Camille Fictif' },
            ]}
            parcours={{
              position: '2 sur 3 dans « Estimation »',
              quoi: 'les projets',
              onSuivant: () => {},
            }}
            surtitre="Projet de vente · Camille Fictif"
            titre="Maison, 12 rue de l’Exemple"
            sousTitre="Estimation depuis 12 jours"
            autresActions={<Bouton variante="secondaire">Consigner</Bouton>}
            action={<Bouton>Appeler</Bouton>}
            menu={{
              libelle: 'Autres actions sur le projet',
              elements: [
                { libelle: 'À recontacter', icone: 'horloge', onChoisir: () => {} },
                { libelle: 'Perdu', icone: 'archiver', onChoisir: () => {} },
              ],
            }}
          >
            <OngletsPage
              libelle="Rubriques du projet"
              id="exemple-onglets-page"
              parametre="exemple"
              defaut="ensemble"
              options={[
                { valeur: 'ensemble', libelle: 'Vue d’ensemble' },
                { valeur: 'activite', libelle: 'Activité', compteur: 12 },
                { valeur: 'taches', libelle: 'Tâches', compteur: 3, retard: true },
                { valeur: 'details', libelle: 'Détails et notes' },
              ]}
            >
              {(onglet) => (
                <p className="text-sm text-encre-douce">
                  Onglet ouvert : « {onglet} ». Il est gardé dans l’adresse (?exemple=…).
                </p>
              )}
            </OngletsPage>
          </EnTetePage>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-bold text-encre">Tuiles</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tuile valeur={9} libelle="Mandats actifs" vers="/plus/composants" />
          <Tuile valeur={4} libelle="Exclusifs" etat="fait" />
          <Tuile valeur={1} libelle="Échu à traiter" etat="retard" onChoisir={() => {}} />
          <Tuile
            valeur={2}
            libelle="Finissent dans le mois"
            etat="surveiller"
            detail="avant le 14 janv."
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-bold text-encre">Frise des étapes</h3>
        <FriseEtapes
          etapes={[
            { valeur: 'premier', libelle: 'Premier contact', etat: 'passee' },
            { valeur: 'decouverte', libelle: 'Découverte', etat: 'passee' },
            { valeur: 'estimation', libelle: 'Estimation', etat: 'en_cours', repere: '12 j' },
            { valeur: 'suivi', libelle: 'Suivi', etat: 'a_venir' },
            { valeur: 'mandat', libelle: 'Mandat signé', etat: 'a_venir' },
          ]}
          passage={{
            titre: 'Pour passer à Suivi :',
            criteres: [
              { libelle: 'Rendez-vous d’estimation fait', acquis: true },
              { libelle: 'Fourchette notée', acquis: true },
              { libelle: 'Avis de valeur remis', acquis: false },
            ],
          }}
          action={<Bouton variante="secondaire">Passer à Suivi</Bouton>}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-bold text-encre">Tableau et pagination « 1 à 8 sur 26 »</h3>
        <TableauPagine forme="pages" />
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-bold text-encre">Pagination « Afficher les 8 suivants »</h3>
        <TableauPagine forme="suivants" />
      </section>
    </div>
  )
}
