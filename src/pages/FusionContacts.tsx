import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import Icone from '../components/Icone'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  adresseComplete,
  libelleRole,
  libelleSource,
  libelleTemperature,
  lireContact,
  nomComplet,
  type Contact,
} from '../features/contacts/contacts'
import { lireCompteursContact, type CompteursContact } from '../features/contacts/compteurs-fiche'
import {
  fusionnerContacts,
  lignesFusion,
  preparerFusion,
  type BlocFusion,
  type ChoixFusion,
  type LigneFusion,
} from '../features/contacts/fusion'
import { resumeAccord } from '../features/contacts/consentement'
import { formaterTelephone } from '../features/contacts/telephone'
import { dateDuJour, formaterDate, formaterDateCourte } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { exigerSupabase } from '../lib/supabase'
import { retirerDesRecentes } from '../features/saisie/recents'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      garde: Contact
      absorbe: Contact
      /** Échanges, tâches et projets des deux fiches (pour le résumé), s'ils ont pu être comptés. */
      compteurs: [CompteursContact, CompteursContact]
    }

/** Une ligne du résumé « Fiche après fusion ». */
function Ligne({ nom, valeur }: { nom: string; valeur: string }) {
  if (valeur === '') return null
  return (
    <div className="flex flex-col gap-0.5 py-2 md:flex-row md:gap-4">
      <dt className="text-sm text-encre-douce md:w-36 md:shrink-0 md:pt-0.5">{nom}</dt>
      <dd className="min-w-0 text-base break-words whitespace-pre-wrap text-encre">{valeur}</dd>
    </div>
  )
}

/** « créée le 2 oct. » : le jour de création d'une fiche, à Paris. */
function creeeLe(contact: Contact): string {
  return `créée le ${formaterDateCourte(dateDuJour(new Date(contact.created_at)))}`
}

/** « 7 échanges, 3 tâches, 2 projets » : ce que les deux fiches apportent, ou rien si inconnu. */
function apports(compteurs: readonly CompteursContact[]): string {
  const somme = (cle: 'activites' | 'taches' | 'projets') =>
    compteurs.some((lus) => lus[cle] === null)
      ? null
      : compteurs.reduce((total, lus) => total + (lus[cle] ?? 0), 0)
  const morceaux = [
    [somme('activites'), 'échange', 'échanges'],
    [somme('taches'), 'tâche à faire', 'tâches à faire'],
    [somme('projets'), 'projet', 'projets'],
  ] as const
  return morceaux
    .filter(([nombre]) => nombre !== null)
    .map(([nombre, un, plusieurs]) => `${nombre} ${nombre === 1 ? un : plusieurs}`)
    .join(', ')
}

/**
 * Fusion de deux fiches (maquette c05, étape H.8) : la première (dans l'adresse) est gardée,
 * la seconde lui est réunie puis archivée. Un tableau compare les deux fiches champ par
 * champ ; là où elles se contredisent, on choisit ligne par ligne la valeur à garder (l'autre
 * est recopiée dans les notes). Le résumé « Fiche après fusion » dit le résultat avant toute
 * action ; la fusion passe par la même fonction de la base (`fusionner_contacts`).
 */
export default function FusionContacts() {
  const { id = '', autreId = '' } = useParams()
  const telephone = useTailleEcran() === 'telephone'
  const naviguer = useNavigate()
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [choix, setChoix] = useState<ChoixFusion>({})
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState<string | null>(null)
  const retour = { vers: `/contacts/${id}`, libelle: 'Fiche' }

  useEffect(() => {
    let actif = true
    async function charger(): Promise<Etat> {
      if (id === autreId) {
        return { phase: 'erreur', message: 'Une fiche ne peut pas être fusionnée avec elle-même.' }
      }
      const client = exigerSupabase()
      const [garde, absorbe] = await Promise.all([
        lireContact(client, id),
        lireContact(client, autreId),
      ])
      if (!garde.ok) return { phase: 'erreur', message: garde.erreur.message }
      if (!absorbe.ok) return { phase: 'erreur', message: absorbe.erreur.message }
      if (garde.donnees.fusionne_dans_id !== null || absorbe.donnees.fusionne_dans_id !== null) {
        return { phase: 'erreur', message: "L'une de ces fiches a déjà été fusionnée." }
      }
      const compteurs = await Promise.all([
        lireCompteursContact(client, garde.donnees.id),
        lireCompteursContact(client, absorbe.donnees.id),
      ])
      return { phase: 'pret', garde: garde.donnees, absorbe: absorbe.donnees, compteurs }
    }
    void charger().then((suivant) => {
      if (actif) setEtat(suivant)
    })
    return () => {
      actif = false
      setEtat({ phase: 'chargement' })
      setChoix({})
      setEchec(null)
    }
  }, [id, autreId])

  if (etat.phase !== 'pret') {
    return (
      <Page titre="Fusionner deux fiches" retour={retour}>
        {etat.phase === 'chargement' ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">La fusion n'est pas possible. {etat.message}</Message>
        )}
      </Page>
    )
  }

  const { garde, absorbe, compteurs } = etat
  const lignes = lignesFusion(garde, absorbe)
  const preparation = preparerFusion(garde, absorbe, choix)

  async function fusionner() {
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await fusionnerContacts(
      exigerSupabase(),
      garde.id,
      absorbe.id,
      preparation.valeurs,
    )
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La fusion a échoué : rien n'a été modifié. ${resultat.erreur.message}`)
      return
    }
    retirerDesRecentes({ genre: 'contact', id: absorbe.id })
    notifier('succes', 'Fiches fusionnées')
    void naviguer(`/contacts/${garde.id}`, { replace: true })
  }

  const valeurs = preparation.ok ? preparation.valeurs : null
  const choisie = (bloc: BlocFusion) => choix[bloc] ?? 'garde'
  const fiches = [
    { origine: 'garde' as const, contact: garde, role: 'gardée' },
    { origine: 'absorbe' as const, contact: absorbe, role: 'réunie, puis archivée' },
  ]

  /** Une valeur du tableau : un bouton radio si la ligne est à choisir, sinon le texte. */
  function cellule(ligne: LigneFusion, rang: 0 | 1) {
    const valeur = ligne.valeurs[rang]
    const origine = rang === 0 ? 'garde' : 'absorbe'
    if (ligne.mode === 'choix' && ligne.bloc !== undefined) {
      const bloc = ligne.bloc
      return (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ring-1 ring-bord-fort ring-inset has-checked:bg-accent-doux has-checked:ring-accent-texte">
          <input
            type="radio"
            name={`fusion-${bloc}`}
            className="size-5 shrink-0 accent-accent-texte"
            checked={choisie(bloc) === origine}
            onChange={() => setChoix({ ...choix, [bloc]: origine })}
          />
          <span className="min-w-0 text-base break-words text-encre">{valeur}</span>
        </label>
      )
    }
    return (
      <span
        className={`block min-w-0 px-3 py-2 text-base break-words whitespace-pre-wrap ${
          valeur === '' ? 'text-encre-douce' : 'text-encre'
        }`}
      >
        {valeur === '' ? '—' : valeur}
      </span>
    )
  }

  /** Sous le nom du champ : ce que fait la fusion quand il n'y a rien à choisir. */
  function regle(ligne: LigneFusion): string {
    if (ligne.mode === 'choix') return 'À choisir'
    if (ligne.mode === 'reunis') return 'Les deux sont gardés'
    if (ligne.mode === 'prudence') return 'Réuni par prudence'
    return 'Gardé'
  }

  const nomApres =
    valeurs === null
      ? ''
      : nomComplet({
          type: valeurs.type ?? 'personne',
          civilite: null,
          prenom: valeurs.prenom ?? '',
          nom: valeurs.nom ?? '',
          raison_sociale: valeurs.raison_sociale ?? '',
        })
  const resume =
    valeurs === null
      ? ''
      : [
          nomApres,
          ...(valeurs.telephones ?? []).map(formaterTelephone),
          ...(valeurs.courriels ?? []),
          apports(compteurs),
        ]
          .filter((morceau) => morceau !== '')
          .join(' · ')

  const boutons = (
    <>
      <Bouton variante="secondaire" onClick={() => void naviguer(retour.vers)}>
        Annuler
      </Bouton>
      <Bouton disabled={envoi || valeurs === null} onClick={() => void fusionner()}>
        {envoi ? 'Fusion…' : 'Fusionner les deux fiches'}
      </Bouton>
    </>
  )

  return (
    <Page
      titre="Fusionner deux fiches"
      enTete={
        <EnTetePage
          fil={[
            { libelle: 'Contacts', vers: '/contacts' },
            { libelle: nomComplet(garde), vers: retour.vers },
            { libelle: 'Fusionner' },
          ]}
          titre="Fusionner deux fiches"
          {...(telephone ? {} : { autresActions: boutons })}
        />
      }
    >
      <p className="text-base text-encre">
        Choisissez, ligne par ligne, la valeur à garder ; l'autre est recopiée dans les notes.
        Échanges, tâches et projets des deux fiches sont tous conservés.
      </p>
      <div className="-mt-3 self-start">
        <Bouton
          variante="discret"
          icone="fusionner"
          onClick={() =>
            void naviguer(`/contacts/${absorbe.id}/fusionner/${garde.id}`, { replace: true })
          }
        >
          Garder plutôt l'autre fiche
        </Bouton>
      </div>

      {telephone ? (
        <div className="flex flex-col gap-3">
          {lignes.map((ligne) => (
            <Carte key={ligne.cle}>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 flex w-full items-baseline justify-between gap-2">
                  <span className="text-base font-semibold text-encre">{ligne.champ}</span>
                  <span className="text-sm text-encre-douce">{regle(ligne)}</span>
                </legend>
                {fiches.map(({ contact }, rang) => (
                  <div key={contact.id} className="flex flex-col gap-0.5">
                    <span className="text-sm text-encre-douce">
                      {nomComplet(contact)} · {creeeLe(contact)}
                    </span>
                    {cellule(ligne, rang === 0 ? 0 : 1)}
                  </div>
                ))}
              </fieldset>
            </Carte>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-surface ring-1 ring-bord">
          <table className="w-full table-fixed border-collapse text-left">
            <caption className="sr-only">Les deux fiches, champ par champ</caption>
            <thead>
              <tr className="border-b border-bord">
                <th scope="col" className="w-48 px-4 py-3 text-sm font-semibold text-encre-douce">
                  Champ
                </th>
                {fiches.map(({ contact, role }) => (
                  <th key={contact.id} scope="col" className="px-4 py-3 align-bottom">
                    <span className="block text-base font-semibold text-encre">
                      {nomComplet(contact)} · {creeeLe(contact)}
                    </span>
                    <span className="block text-sm font-normal text-encre-douce">Fiche {role}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {lignes.map((ligne) => (
                <tr key={ligne.cle} className="align-top">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span className="block text-base font-semibold text-encre">{ligne.champ}</span>
                    <span className="block text-sm text-encre-douce">{regle(ligne)}</span>
                  </th>
                  <td className="px-2 py-1.5">{cellule(ligne, 0)}</td>
                  <td className="px-2 py-1.5">{cellule(ligne, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {valeurs === null ? (
        <Message genre="erreur">{preparation.ok ? '' : preparation.message}</Message>
      ) : (
        <Carte titre="Fiche après fusion">
          <p className="text-base text-encre">
            {resume}. La fiche « {nomComplet(absorbe)} » ({creeeLe(absorbe)}) est archivée et
            renvoie vers celle-ci : rien n'est supprimé.
          </p>
          <details className="group mt-3">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-accent-texte focus-visible:outline-2 focus-visible:outline-accent-texte">
              Tout le détail
              <Icone nom="chevron" className="size-4 transition-transform group-open:rotate-90" />
            </summary>
            <dl className="divide-y divide-bord">
              <Ligne nom="Nom" valeur={nomApres} />
              <Ligne
                nom="Téléphones"
                valeur={(valeurs.telephones ?? []).map(formaterTelephone).join('\n')}
              />
              <Ligne nom="Courriels" valeur={(valeurs.courriels ?? []).join('\n')} />
              <Ligne
                nom="Adresse"
                valeur={adresseComplete({
                  adresse: valeurs.adresse ?? '',
                  code_postal: valeurs.code_postal ?? '',
                  ville: valeurs.ville ?? '',
                })}
              />
              <Ligne nom="Rôles" valeur={(valeurs.roles ?? []).map(libelleRole).join(', ')} />
              <Ligne nom="Étiquettes" valeur={(valeurs.etiquettes ?? []).join(', ')} />
              <Ligne
                nom="Source"
                valeur={[libelleSource(valeurs.source ?? null), valeurs.source_detail]
                  .filter(Boolean)
                  .join(' — ')}
              />
              <Ligne
                nom="Température"
                valeur={libelleTemperature(valeurs.temperature ?? null) ?? ''}
              />
              <Ligne
                nom="Accord pour être appelé"
                valeur={[
                  resumeAccord({
                    accord_appel: valeurs.accord_appel ?? 'inconnu',
                    accord_appel_date: valeurs.accord_appel_date ?? null,
                  }),
                  valeurs.client_existant === true ? 'client existant' : '',
                  valeurs.opposition_demarchage === true ? 's’oppose au démarchage' : '',
                ]
                  .filter(Boolean)
                  .join(' — ')}
              />
              <Ligne nom="Données collectées le" valeur={formaterDate(valeurs.collecte_date)} />
              <Ligne nom="Notes" valeur={valeurs.notes ?? ''} />
            </dl>
          </details>
        </Carte>
      )}

      {echec !== null && <Message genre="erreur">{echec}</Message>}
      {telephone && (
        <BarreActionsFiche libelle="Fusionner les deux fiches">
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">{boutons}</div>
        </BarreActionsFiche>
      )}
    </Page>
  )
}
