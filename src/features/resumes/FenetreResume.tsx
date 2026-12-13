import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampTexteLong from '../../components/ChampTexteLong'
import EtatChargement from '../../components/EtatChargement'
import Etiquette from '../../components/Etiquette'
import FenetreModale from '../../components/FenetreModale'
import Icone from '../../components/Icone'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { copierTexte } from '../../lib/presse-papiers'
import { exigerSupabase } from '../../lib/supabase'
import { horaireActivite, titreActivite, type Activite } from '../activites/activites'
import { deNom, nomComplet, type Contact } from '../contacts/contacts'
import { rassemblerDonneesContact } from '../contacts/export-contact'
import {
  erreurReponse,
  lireLignesResume,
  preparerDemande,
  resumeAJour,
  sourcesDuResume,
  type Demande,
  type EtatJournal,
  type ResumeContact,
} from './resume-contact'
import {
  enregistrerResumeContact,
  lireActivitesSources,
  lireEtatJournal,
  lireResumeContact,
} from './resumes'

type Props = {
  contact: Pick<Contact, 'id' | 'type' | 'civilite' | 'prenom' | 'nom' | 'raison_sociale'>
  onFermer: () => void
  /** Un lien « Voir le journal » vers la fiche (depuis l'écran Aujourd'hui). */
  lienFiche?: boolean
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'resume'
      resume: ResumeContact
      aJour: boolean
      sources: Map<string, Activite>
    }
  | { phase: 'preparation' }
  | { phase: 'demande'; demande: Demande; journal: EtatJournal; precedent: ResumeContact | null }

/**
 * Le résumé d'une fiche avant un appel (étape 4.2). Le résumé enregistré s'affiche d'abord,
 * marqué « à jour » ou « dépassé » selon le journal, avec les activités dont il est tiré.
 * Pour le faire (ou le refaire), l'application prépare une demande complète à copier dans
 * l'assistant d'IA de son choix : elle n'envoie rien elle-même. On colle ensuite la réponse,
 * qui est enregistrée sur la fiche.
 */
export default function FenetreResume({ contact, onFermer, lienFiche = false }: Props) {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [reponse, setReponse] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [copiee, setCopiee] = useState(false)
  const nom = nomComplet(contact)

  async function preparer(precedent: ResumeContact | null) {
    setEtat({ phase: 'preparation' })
    const client = exigerSupabase()
    const [donnees, journal] = await Promise.all([
      rassemblerDonneesContact(client, contact.id),
      lireEtatJournal(client, contact.id),
    ])
    if (!donnees.ok || !journal.ok) {
      const echec = !donnees.ok ? donnees.erreur : !journal.ok ? journal.erreur : null
      setEtat({ phase: 'erreur', message: echec?.message ?? '' })
      return
    }
    setReponse('')
    setErreur(null)
    setCopiee(false)
    setEtat({
      phase: 'demande',
      demande: preparerDemande(donnees.donnees, dateDuJour()),
      journal: journal.donnees,
      precedent,
    })
  }

  async function montrer(resume: ResumeContact) {
    const client = exigerSupabase()
    const [journal, sources] = await Promise.all([
      lireEtatJournal(client, contact.id),
      lireActivitesSources(client, resume.activites_ids),
    ])
    setEtat({
      phase: 'resume',
      resume,
      // Une lecture en échec ne dit rien : le résumé n'est pas déclaré dépassé à tort.
      aJour: journal.ok ? resumeAJour(resume, journal.donnees) : true,
      sources: sources.ok ? sources.donnees : new Map(),
    })
  }

  useEffect(() => {
    let actif = true
    void lireResumeContact(exigerSupabase(), contact.id).then((lu) => {
      if (!actif) return
      if (!lu.ok) setEtat({ phase: 'erreur', message: lu.erreur.message })
      else if (lu.donnees === null) void preparer(null)
      else void montrer(lu.donnees)
    })
    return () => {
      actif = false
    }
    // Lu une fois, à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contact.id])

  async function copier(texte: string) {
    if (await copierTexte(texte)) {
      setCopiee(true)
      notifier('succes', "Demande copiée : collez-la dans l'assistant d'IA de votre choix")
    } else
      notifier(
        'erreur',
        'Le navigateur a refusé la copie : ouvrez « Voir la demande » et sélectionnez le texte à la main.',
      )
  }

  async function enregistrer() {
    if (etat.phase !== 'demande') return
    const probleme = erreurReponse(reponse)
    setErreur(probleme)
    if (probleme !== null) return
    setEnvoi(true)
    const resultat = await enregistrerResumeContact(exigerSupabase(), contact.id, reponse, {
      activitesIds: etat.demande.activitesIds,
      journal: etat.journal,
    })
    setEnvoi(false)
    if (!resultat.ok) {
      setErreur(`Le résumé n'a pas pu être enregistré. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Résumé enregistré')
    await montrer(resultat.donnees)
  }

  const lienJournal = `/contacts/${contact.id}?onglet=activite`

  let contenu
  let pied
  if (etat.phase === 'chargement' || etat.phase === 'preparation') {
    contenu = <EtatChargement />
  } else if (etat.phase === 'erreur') {
    contenu = <Message genre="erreur">Le résumé n'a pas pu être lu. {etat.message}</Message>
  } else if (etat.phase === 'resume') {
    const { resume, aJour, sources } = etat
    const lignes = lireLignesResume(resume.texte)
    const tirees = sourcesDuResume(resume.texte, resume.activites_ids)
    contenu = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Etiquette genre={aJour ? 'succes' : 'alerte'}>{aJour ? 'À jour' : 'Dépassé'}</Etiquette>
          <span className="text-sm text-encre-douce">
            Résumé du {formaterDate(resume.updated_at)}
          </span>
        </div>
        {!aJour && (
          <Message genre="info">
            Le journal a changé depuis ce résumé (activité ajoutée, modifiée ou retirée).
            Refaites-le pour en tenir compte.
          </Message>
        )}
        {lignes.length > 0 ? (
          <dl className="flex flex-col gap-3">
            {lignes.map((ligne) => (
              <div key={ligne.cle}>
                <dt className="text-sm font-semibold text-encre-douce">{ligne.libelle}</dt>
                <dd className="text-base text-encre">{ligne.texte}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-base whitespace-pre-line text-encre">{resume.texte}</p>
        )}
        <p className="flex items-start gap-2 text-sm text-encre-douce">
          <Icone nom="info" className="mt-0.5 size-4 shrink-0" />
          Résumé généré automatiquement par une IA : il peut contenir des erreurs. Le journal fait
          foi.
        </p>
        <section aria-labelledby="sources-resume" className="flex flex-col gap-1">
          <h3 id="sources-resume" className="text-sm font-semibold text-encre">
            Tiré de ces activités du journal
          </h3>
          {tirees.length === 0 ? (
            <p className="text-sm text-encre-douce">
              Aucune : le journal était vide quand le résumé a été fait.
            </p>
          ) : (
            <ul className="flex flex-col gap-0.5 text-sm text-encre-douce">
              {tirees.map(({ repere, id }) => {
                const activite = sources.get(id)
                return (
                  <li key={repere}>
                    <span className="font-semibold text-encre">A{repere}</span>{' '}
                    {activite === undefined
                      ? '· activité introuvable'
                      : `· ${formaterDate(`${activite.date_activite}T12:00:00Z`)}, ${horaireActivite(activite)} · ${titreActivite(activite)}${activite.archived_at === null ? '' : ' (retirée du journal)'}`}
                  </li>
                )
              })}
            </ul>
          )}
          {lienFiche && (
            <Link
              to={lienJournal}
              className="mt-1 text-sm font-semibold text-accent underline-offset-2 hover:underline"
            >
              Voir le journal {deNom(nom)}
            </Link>
          )}
        </section>
      </div>
    )
    pied = (
      <>
        <Bouton
          variante={aJour ? 'secondaire' : 'principal'}
          icone="retablir"
          onClick={() => void preparer(resume)}
        >
          Refaire le résumé
        </Bouton>
        <Bouton variante="secondaire" onClick={onFermer}>
          Fermer
        </Bouton>
      </>
    )
  } else {
    const { demande, precedent } = etat
    contenu = (
      <div className="flex flex-col gap-4">
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-base text-encre">
          <li>Copiez la demande ci-dessous.</li>
          <li>
            Collez-la dans l'assistant d'IA de votre choix (ChatGPT, Claude, Le Chat, Gemini…).
          </li>
          <li>Collez sa réponse ici, puis enregistrez.</li>
        </ol>
        <p className="text-sm text-encre-douce">
          L'application n'envoie rien elle-même : vous choisissez à qui vous confiez ces
          informations. La demande contient la fiche, les projets, les tâches à venir et les
          dernières activités du journal ; ni téléphone, ni courriel, ni adresse.
        </p>
        <div>
          <Bouton
            variante={copiee ? 'secondaire' : 'principal'}
            icone={copiee ? 'succes' : 'copier'}
            onClick={() => void copier(demande.texte)}
          >
            {copiee ? 'Demande copiée' : 'Copier la demande'}
          </Bouton>
        </div>
        <details className="group rounded-xl ring-1 ring-bord">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold text-encre focus-visible:outline-2 focus-visible:outline-accent">
            Voir la demande
            <Icone
              nom="chevron"
              className="size-4 text-encre-douce transition-transform group-open:rotate-90"
            />
          </summary>
          <pre className="max-h-64 overflow-auto px-3 pb-3 font-sans text-sm whitespace-pre-wrap text-encre-douce select-text">
            {demande.texte}
          </pre>
        </details>
        <ChampTexteLong
          libelle="Réponse de l'IA"
          aide="Les cinq lignes : Qui, Projet, Où on en est, Promis, À aborder."
          rows={6}
          value={reponse}
          erreur={erreur ?? undefined}
          onChange={(evenement) => setReponse(evenement.target.value)}
        />
      </div>
    )
    pied = (
      <>
        <Bouton variante="principal" disabled={envoi} onClick={() => void enregistrer()}>
          {envoi ? 'Enregistrement…' : 'Enregistrer le résumé'}
        </Bouton>
        <Bouton
          variante="secondaire"
          onClick={() => (precedent === null ? onFermer() : void montrer(precedent))}
        >
          {precedent === null ? 'Fermer' : 'Revenir au résumé'}
        </Bouton>
      </>
    )
  }

  return (
    <FenetreModale ouverte titre={`Résumé ${deNom(nom)}`} onFermer={onFermer} pied={pied}>
      {contenu}
    </FenetreModale>
  )
}
