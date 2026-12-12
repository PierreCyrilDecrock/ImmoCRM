import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BarreAvancement from '../../components/BarreAvancement'
import Bouton from '../../components/Bouton'
import ChoixSegmente from '../../components/ChoixSegmente'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Etiquette from '../../components/Etiquette'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { depuisQuand, ecartJours, formaterJourCourt } from '../../lib/dates'
import { lire } from '../../lib/donnees'
import { exigerSupabase } from '../../lib/supabase'
import type { Contact } from '../contacts/contacts'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import type { LienProjet } from '../liens/lien-projet'
import FormulaireTache from '../taches/FormulaireTache'
import {
  constatDossier,
  libelleConstat,
  libelleEtapeDossier,
  lienDossier,
  lireDossiersDeRevue,
  ordreRevue,
  PIPELINES_REVUE,
  type ConstatDossier,
  type DossierRevue,
  type GenreDossierRevue,
} from './revue'

type Props = {
  aujourdhui: string
  /** Dossiers déjà passés en revue (gardés dans le brouillon de la revue). */
  vus: readonly string[]
  onVu: (id: string, vu: boolean) => void
}

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; dossiers: DossierRevue[] }

const GENRE_CONSTAT: Record<ConstatDossier, 'danger' | 'alerte' | 'neutre' | 'succes'> = {
  sans_action: 'danger',
  en_retard: 'alerte',
  sans_nouvelles: 'alerte',
  a_jour: 'succes',
}

/** La tâche à prévoir pour un dossier : son contact et, pour un projet, le projet lui-même. */
type APrevoir = { dossier: DossierRevue; contact: Contact | null }

/**
 * Étape 2 de la revue : les trois pipelines, dossier par dossier. Ceux qui demandent un geste
 * viennent d'abord (rien de prévu, action en retard, sans échange depuis 15 jours). Sur chacun :
 * « Prévoir une action » (une tâche liée au contact et au projet), ouvrir la fiche, ou le cocher
 * comme vu.
 */
export default function EtapePipelines({ aujourdhui, vus, onVu }: Props) {
  const { notifier } = useNotifications()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [genre, setGenre] = useState<GenreDossierRevue>('vendeur')
  const [aPrevoir, setAPrevoir] = useState<APrevoir | null>(null)
  const [ouverture, setOuverture] = useState<string | null>(null)

  const relire = useCallback(() => {
    void lireDossiersDeRevue(exigerSupabase()).then((resultat) => {
      setLecture(
        resultat.ok
          ? { phase: 'pret', dossiers: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
  }, [])

  useEffect(relire, [relire])

  async function prevoir(dossier: DossierRevue) {
    if (dossier.contactId === null) {
      setAPrevoir({ dossier, contact: null })
      return
    }
    setOuverture(dossier.id)
    const contact = await lire(exigerSupabase(), 'contacts', dossier.contactId)
    setOuverture(null)
    if (!contact.ok) {
      notifier('erreur', `La fiche du contact n’a pas pu être lue. ${contact.erreur.message}`)
      return
    }
    setAPrevoir({ dossier, contact: contact.donnees })
  }

  if (lecture.phase === 'chargement') return <EtatChargement />
  if (lecture.phase === 'erreur') {
    return <Message genre="erreur">Les dossiers n’ont pas pu être lus. {lecture.message}</Message>
  }

  const { dossiers } = lecture
  const liste = ordreRevue(dossiers, genre, aujourdhui)
  const nbVus = dossiers.filter((d) => vus.includes(d.id)).length
  const projet: LienProjet | null =
    aPrevoir === null || aPrevoir.dossier.genre === 'vente'
      ? null
      : { genre: aPrevoir.dossier.genre, id: aPrevoir.dossier.id }

  return (
    <div className="flex flex-col gap-4">
      {dossiers.length > 0 && (
        <BarreAvancement
          libelle="Dossiers passés en revue"
          faites={nbVus}
          total={dossiers.length}
        />
      )}

      <ChoixSegmente
        libelle="Pipeline"
        options={PIPELINES_REVUE.map((p) => {
          const nombre = dossiers.filter((d) => d.genre === p.valeur).length
          return {
            valeur: p.valeur,
            libelle: `${p.libelle} ${nombre}`,
            annonce: `${p.libelle}, ${nombre}`,
          }
        })}
        valeur={genre}
        onChange={setGenre}
      />

      {liste.length === 0 ? (
        <EtatVide icone="pipelines" titre="Aucun dossier en cours ici">
          Les dossiers actifs de ce pipeline s’afficheront ici.
        </EtatVide>
      ) : (
        <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
          {liste.map((dossier) => {
            const constat = constatDossier(dossier, aujourdhui)
            const vu = vus.includes(dossier.id)
            const nom = dossier.personne ?? 'Contact non renseigné'
            return (
              <li key={dossier.id} className="flex gap-3 p-3 md:p-4">
                <input
                  type="checkbox"
                  className="mt-1 size-5 shrink-0 accent-accent"
                  checked={vu}
                  onChange={(evenement) => onVu(dossier.id, evenement.target.checked)}
                  aria-label={`${nom} : passé en revue`}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link
                      to={lienDossier(dossier)}
                      className={`font-medium ${CLASSES_LIEN} ${vu ? 'opacity-70' : ''}`}
                    >
                      {nom}
                    </Link>
                    <Etiquette genre={GENRE_CONSTAT[constat]}>{libelleConstat(constat)}</Etiquette>
                  </div>
                  {dossier.titre !== null && (
                    <p className="truncate text-sm text-encre-douce">{dossier.titre}</p>
                  )}
                  <p className="text-sm text-encre-douce">
                    {libelleEtapeDossier(dossier)} · depuis{' '}
                    {depuisQuand(ecartJours(dossier.etapeLe, aujourdhui)).replace(/^il y a /, '')}
                  </p>
                  <p className="text-sm text-encre-douce">
                    {dossier.derniereActivite === null
                      ? 'Aucun échange noté'
                      : `Dernier échange : ${depuisQuand(ecartJours(dossier.derniereActivite, aujourdhui))}`}
                    {' · '}
                    {dossier.prochaineAction === null
                      ? 'rien de prévu'
                      : `prochaine action ${formaterJourCourt(dossier.prochaineAction, aujourdhui)}`}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Bouton
                      variante={constat === 'a_jour' ? 'sobre' : 'secondaire'}
                      icone="ajouter"
                      disabled={ouverture === dossier.id}
                      onClick={() => void prevoir(dossier)}
                    >
                      Prévoir une action
                    </Bouton>
                    {!vu && (
                      <Bouton variante="discret" onClick={() => onVu(dossier.id, true)}>
                        Rien à faire
                      </Bouton>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {aPrevoir !== null && (
        <FormulaireTache
          aujourdhui={aujourdhui}
          depart={{ contact: aPrevoir.contact, projet }}
          onFermer={() => setAPrevoir(null)}
          onChangement={() => {
            onVu(aPrevoir.dossier.id, true)
            relire()
          }}
        />
      )}
    </div>
  )
}
