import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BarreAvancement from '../../components/BarreAvancement'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import LienBouton from '../../components/LienBouton'
import Onglets from '../../components/Onglets'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { lire } from '../../lib/donnees'
import { exigerSupabase } from '../../lib/supabase'
import type { Contact } from '../contacts/contacts'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import type { LienProjet } from '../liens/lien-projet'
import { initialesDe } from '../saisie/recents'
import FormulaireTache from '../taches/FormulaireTache'
import {
  constatDossier,
  detailConstat,
  groupesRevue,
  libelleAvancementRevue,
  libelleConstat,
  libelleEtapeDossier,
  lienDossier,
  lireDossiersDeRevue,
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

/** Le constat en couleur : le rouge reste aux retards (règle des couleurs, étape H.1). */
const COULEUR_CONSTAT: Record<ConstatDossier, string> = {
  sans_action: 'font-medium text-alerte',
  en_retard: 'font-medium text-danger',
  sans_nouvelles: 'font-medium text-alerte',
  a_jour: 'font-medium text-succes',
}

/** Dossiers déjà revus montrés avant « Afficher les N autres » (maquette t03). */
const REVUS_MONTRES = 3

/** La tâche à prévoir pour un dossier : son contact et, pour un projet, le projet lui-même. */
type APrevoir = { dossier: DossierRevue; contact: Contact | null }

/**
 * Étape 2 de la revue : les trois pipelines, dossier par dossier (étape H.15, maquette t03).
 * « 11 dossiers sur 19 passés en revue », un onglet par pipeline, puis « Demandent un geste
 * d'abord » (rien de prévu, action en retard, sans échange depuis 15 jours), les dossiers à
 * jour, et « Déjà revus ». Sur chacun : « Rien à faire » (le dossier passe dans les revus),
 * « Ouvrir la fiche », « Prévoir une action » (une tâche liée au contact et au projet).
 */
export default function EtapePipelines({ aujourdhui, vus, onVu }: Props) {
  const { notifier } = useNotifications()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [genre, setGenre] = useState<GenreDossierRevue>('vendeur')
  const [aPrevoir, setAPrevoir] = useState<APrevoir | null>(null)
  const [ouverture, setOuverture] = useState<string | null>(null)
  const [revusMontres, setRevusMontres] = useState(REVUS_MONTRES)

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
  const { aGeste, aJour, revus } = groupesRevue(dossiers, genre, vus, aujourdhui)
  const nbVus = dossiers.filter((d) => vus.includes(d.id)).length
  const projet: LienProjet | null =
    aPrevoir === null || aPrevoir.dossier.genre === 'vente'
      ? null
      : { genre: aPrevoir.dossier.genre, id: aPrevoir.dossier.id }

  /** Une carte de dossier à passer en revue, avec ses trois gestes. */
  const carte = (dossier: DossierRevue) => {
    const constat = constatDossier(dossier, aujourdhui)
    const nom = dossier.personne ?? 'Contact non renseigné'
    return (
      <li
        key={dossier.id}
        className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:gap-4"
      >
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-creux text-sm font-semibold text-encre-douce"
          >
            {initialesDe(nom)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold text-encre">
              {nom} · {libelleEtapeDossier(dossier)}
            </span>
            <span className="text-sm">
              <span className={COULEUR_CONSTAT[constat]}>{libelleConstat(constat)}</span>{' '}
              <span className="text-encre-douce">{detailConstat(dossier, aujourdhui)}</span>
            </span>
            {dossier.titre !== null && (
              <span className="truncate text-sm text-encre-douce">{dossier.titre}</span>
            )}
          </span>
        </span>
        <span className="flex flex-wrap gap-2">
          <Bouton variante="discret" onClick={() => onVu(dossier.id, true)}>
            Rien à faire
          </Bouton>
          <LienBouton
            vers={lienDossier(dossier)}
            icone="chevron"
            aria-label={`Ouvrir la fiche de ${nom}`}
          >
            Ouvrir la fiche
          </LienBouton>
          <Bouton
            variante={constat === 'a_jour' ? 'secondaire' : 'principal'}
            icone="ajouter"
            disabled={ouverture === dossier.id}
            onClick={() => void prevoir(dossier)}
          >
            Prévoir une action
          </Bouton>
        </span>
      </li>
    )
  }

  const groupe = (id: string, titre: string, liste: DossierRevue[]) =>
    liste.length === 0 ? null : (
      <section aria-labelledby={id} className="flex flex-col gap-2">
        <h3 id={id} className="font-titre text-base font-bold text-encre">
          {titre} <span className="font-normal text-encre-douce">{liste.length}</span>
        </h3>
        <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
          {liste.map(carte)}
        </ul>
      </section>
    )

  return (
    <div className="flex flex-col gap-4">
      {dossiers.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium text-encre">
            {libelleAvancementRevue(nbVus, dossiers.length)}
          </p>
          <BarreAvancement
            libelle="Dossiers passés en revue"
            faites={nbVus}
            total={dossiers.length}
          />
        </div>
      )}

      <Onglets
        forme="soulignee"
        libelle="Pipeline"
        options={PIPELINES_REVUE.map((p) => ({
          valeur: p.valeur,
          libelle: p.libelle,
          compteur: dossiers.filter((d) => d.genre === p.valeur).length,
        }))}
        valeur={genre}
        onChange={(suivant) => {
          setGenre(suivant)
          setRevusMontres(REVUS_MONTRES)
        }}
      />

      {aGeste.length + aJour.length + revus.length === 0 ? (
        <EtatVide icone="pipelines" titre="Aucun dossier en cours ici">
          Les dossiers actifs de ce pipeline s’afficheront ici.
        </EtatVide>
      ) : (
        <>
          {groupe('revue-a-geste', 'Demandent un geste d’abord', aGeste)}
          {groupe('revue-a-jour', 'À jour, à passer en revue', aJour)}
          {aGeste.length + aJour.length === 0 && (
            <p className="text-sm text-encre-douce">Tous les dossiers de ce pipeline sont revus.</p>
          )}
          {revus.length > 0 && (
            <section aria-labelledby="revue-revus" className="flex flex-col gap-2">
              <h3 id="revue-revus" className="font-titre text-base font-bold text-encre">
                Déjà revus <span className="font-normal text-encre-douce">{revus.length}</span>
              </h3>
              <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
                {revus.slice(0, revusMontres).map((dossier) => {
                  const nom = dossier.personne ?? 'Contact non renseigné'
                  return (
                    <li key={dossier.id} className="flex min-h-11 items-center gap-3 px-4 py-2">
                      <Link
                        to={lienDossier(dossier)}
                        className={`min-w-0 flex-1 truncate text-sm ${CLASSES_LIEN}`}
                      >
                        {nom} · {libelleEtapeDossier(dossier)}
                      </Link>
                      <span className="hidden text-sm text-encre-douce sm:inline">
                        {detailConstat(dossier, aujourdhui)}
                      </span>
                      <Bouton
                        variante="discret"
                        aria-label={`Remettre ${nom} à revoir`}
                        onClick={() => onVu(dossier.id, false)}
                      >
                        Revoir
                      </Bouton>
                    </li>
                  )
                })}
              </ul>
              {revus.length > revusMontres && (
                <div>
                  <Bouton variante="secondaire" onClick={() => setRevusMontres(revus.length)}>
                    {revus.length - revusMontres === 1
                      ? 'Afficher le dernier'
                      : `Afficher les ${revus.length - revusMontres} autres`}
                  </Bouton>
                </div>
              )}
            </section>
          )}
        </>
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
