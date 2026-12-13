import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChoixSegmente from '../components/ChoixSegmente'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import FenetreModale from '../components/FenetreModale'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import { libelleRole, nomComplet } from '../features/contacts/contacts'
import SuppressionContact from '../features/contacts/SuppressionContact'
import {
  actionsPermises,
  anciennete,
  anonymiserContact,
  DUREES_INACTIVITE,
  dureeLisible,
  enregistrerDureeInactivite,
  listerFichesInactives,
  lireReglagesTri,
  noterTriFait,
  prochainTri,
  relancerFiche,
  separer,
  triAFaire,
  type DureeInactivite,
  type FicheInactive,
  type ReglagesTri,
} from '../features/hygiene/fiches-inactives'
import { accorder } from '../lib/nombres'
import { dateDuJour, formaterDate } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; fiches: FicheInactive[]; total: number }

type Demande = { genre: 'anonymiser' | 'supprimer'; fiche: FicheInactive } | null

/** Nom affiché d'une fiche ; « Fiche sans nom » si l'identité est vide. */
function nomFiche(fiche: FicheInactive): string {
  return nomComplet(fiche).trim() || 'Fiche sans nom'
}

function LigneFiche({
  fiche,
  aujourdhui,
  occupe,
  onRelancer,
  onDemander,
}: {
  fiche: FicheInactive
  aujourdhui: string
  occupe: boolean
  onRelancer: (fiche: FicheInactive) => void
  onDemander: (demande: NonNullable<Demande>) => void
}) {
  const actions = actionsPermises(fiche, aujourdhui)
  const roles = fiche.roles.length === 0 ? 'Prospect' : fiche.roles.map(libelleRole).join(' · ')
  return (
    <li className="flex flex-col gap-3 border-b border-bord py-4 last:border-b-0">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/contacts/${fiche.id}`}
            className="text-base font-semibold text-encre underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
          >
            {nomFiche(fiche)}
          </Link>
          {fiche.archived_at !== null && <Etiquette>Archivée</Etiquette>}
          {fiche.vente_en_cours && <Etiquette genre="info">Vente en cours</Etiquette>}
        </div>
        <p className="text-sm text-encre-douce">{roles}</p>
        <p className="text-sm text-encre">
          {fiche.dernier_contact_le === null
            ? 'Aucun échange noté'
            : `Dernier échange ${anciennete(fiche.dernier_contact_le, aujourdhui)} (${formaterDate(fiche.dernier_contact_le)})`}
        </p>
        {fiche.prochaine_action_le !== null && (
          <p className="text-sm text-encre-douce">
            Prochaine action prévue le {formaterDate(fiche.prochaine_action_le)}
          </p>
        )}
        {actions.raison !== null && <p className="text-sm text-encre-douce">{actions.raison}</p>}
      </div>
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
        {actions.relancer && (
          <Bouton
            variante="secondaire"
            icone="telephone"
            disabled={occupe}
            onClick={() => onRelancer(fiche)}
          >
            Relancer
          </Bouton>
        )}
        {actions.anonymiser && (
          <Bouton
            variante="secondaire"
            icone="cadenas"
            disabled={occupe}
            onClick={() => onDemander({ genre: 'anonymiser', fiche })}
          >
            Anonymiser…
          </Bouton>
        )}
        {actions.supprimer && (
          <Bouton
            variante="sobre"
            icone="supprimer"
            disabled={occupe}
            onClick={() => onDemander({ genre: 'supprimer', fiche })}
          >
            Supprimer…
          </Bouton>
        )}
      </div>
    </li>
  )
}

/**
 * Plus → Fiches inactives (étape 4.6) : le tri que demande le RGPD. Les fiches sans échange
 * depuis la durée choisie (3 ans par défaut, repère de la CNIL pour un prospect) ; pour
 * chacune : relancer, anonymiser ou supprimer. Rien n'est automatique. Les clients ayant une
 * vente sont listés à part : la base refuse d'anonymiser une vente en cours ou de moins de
 * 5 ans. Une alerte rappelle ce tri chaque trimestre, dans Aujourd'hui.
 */
export default function FichesInactives() {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [reglages, setReglages] = useState<ReglagesTri | null>(null)
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [occupe, setOccupe] = useState(false)
  const [demande, setDemande] = useState<Demande>(null)

  const lire = useCallback(
    async (mois: number) => {
      const resultat = await listerFichesInactives(exigerSupabase(), aujourdhui, mois)
      setLecture(
        resultat.ok
          ? { phase: 'pret', ...resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    },
    [aujourdhui],
  )

  useEffect(() => {
    let actif = true
    void lireReglagesTri(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (!resultat.ok) {
        setLecture({ phase: 'erreur', message: resultat.erreur.message })
        return
      }
      setReglages(resultat.donnees)
      void lire(resultat.donnees.mois)
    })
    return () => {
      actif = false
    }
  }, [lire])

  async function changerDuree(valeur: DureeInactivite) {
    const mois = Number(valeur)
    setLecture({ phase: 'chargement' })
    setReglages((avant) => (avant === null ? avant : { ...avant, mois }))
    const resultat = await enregistrerDureeInactivite(exigerSupabase(), mois)
    if (!resultat.ok)
      notifier('erreur', `La durée n’a pas pu être enregistrée. ${resultat.erreur.message}`)
    else setReglages(resultat.donnees)
    await lire(mois)
  }

  function retirer(id: string) {
    setLecture((avant) =>
      avant.phase === 'pret'
        ? { ...avant, fiches: avant.fiches.filter((f) => f.id !== id), total: avant.total - 1 }
        : avant,
    )
  }

  async function relancer(fiche: FicheInactive) {
    setOccupe(true)
    const resultat = await relancerFiche(exigerSupabase(), fiche, nomFiche(fiche), aujourdhui)
    setOccupe(false)
    if (!resultat.ok) {
      notifier('erreur', `La relance n’a pas pu être créée. ${resultat.erreur.message}`)
      return
    }
    setLecture((avant) =>
      avant.phase === 'pret'
        ? {
            ...avant,
            fiches: avant.fiches.map((f) =>
              f.id === fiche.id ? { ...f, prochaine_action_le: aujourdhui } : f,
            ),
          }
        : avant,
    )
    notifier('succes', 'Relance ajoutée à « À rappeler » pour aujourd’hui.')
  }

  async function anonymiser(fiche: FicheInactive) {
    setOccupe(true)
    const resultat = await anonymiserContact(exigerSupabase(), fiche.id)
    setOccupe(false)
    setDemande(null)
    if (!resultat.ok) {
      notifier('erreur', `La fiche n’a pas été anonymisée. ${resultat.erreur.message}`)
      return
    }
    retirer(fiche.id)
    notifier('succes', 'Fiche anonymisée : identité et notes effacées, statistiques gardées.')
  }

  async function marquerTriFait() {
    setOccupe(true)
    const resultat = await noterTriFait(exigerSupabase(), aujourdhui)
    setOccupe(false)
    if (!resultat.ok) {
      notifier('erreur', `Le tri n’a pas pu être noté. ${resultat.erreur.message}`)
      return
    }
    setReglages(resultat.donnees)
    notifier(
      'succes',
      `Tri noté : prochain rappel le ${formaterDate(prochainTri(aujourdhui, aujourdhui))}.`,
    )
  }

  const duree = dureeLisible(reglages?.mois)
  const { prospects, clients } =
    lecture.phase === 'pret' ? separer(lecture.fiches) : { prospects: [], clients: [] }
  const ligne = (fiche: FicheInactive) => (
    <LigneFiche
      key={fiche.id}
      fiche={fiche}
      aujourdhui={aujourdhui}
      occupe={occupe}
      onRelancer={(f) => void relancer(f)}
      onDemander={setDemande}
    />
  )

  return (
    <Page titre="Fiches inactives" retour={{ vers: '/plus', libelle: 'Plus' }}>
      <Carte titre="Le tri du trimestre">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-encre-douce">
            Le RGPD demande de ne pas garder les données d’un prospect sans raison : la CNIL retient
            3 ans après le dernier contact. Pour chaque fiche, choisissez : relancer, anonymiser
            (l’identité et les notes sont effacées, les statistiques restent) ou supprimer. Rien ne
            se fait tout seul.
          </p>
          <ChoixSegmente
            libelle="Sans échange depuis"
            options={DUREES_INACTIVITE}
            valeur={reglages === null ? null : duree}
            desactive={reglages === null || occupe}
            onChange={(valeur) => void changerDuree(valeur)}
          />
          {reglages !== null && (
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-encre">
                {reglages.triLe === null
                  ? 'Aucun tri noté pour l’instant.'
                  : `Dernier tri le ${formaterDate(reglages.triLe)} ; prochain rappel le ${formaterDate(prochainTri(reglages.triLe, aujourdhui))}.`}
              </p>
              <Bouton
                variante={triAFaire(reglages.triLe, aujourdhui) ? 'principal' : 'secondaire'}
                icone="succes"
                disabled={occupe}
                onClick={() => void marquerTriFait()}
              >
                J’ai fait le tri
              </Bouton>
            </div>
          )}
        </div>
      </Carte>

      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">
          Les fiches inactives n’ont pas pu être lues. {lecture.message}
        </Message>
      ) : (
        <>
          {lecture.total > lecture.fiches.length && (
            <Message genre="info">
              {accorder(lecture.total, 'fiche inactive', 'fiches inactives')} : les{' '}
              {lecture.fiches.length} plus anciennes sont affichées. Traitez-les, puis revenez.
            </Message>
          )}
          <Carte titre={`Prospects et contacts (${prospects.length})`}>
            {prospects.length === 0 ? (
              <EtatVide titre="Aucune fiche inactive" icone="succes">
                Aucun contact sans vente n’est resté sans échange aussi longtemps.
              </EtatVide>
            ) : (
              <ul>{prospects.map(ligne)}</ul>
            )}
          </Carte>
          <Carte titre={`Clients ayant une vente (${clients.length})`}>
            <p className="text-sm text-encre-douce">
              Un dossier de vente se garde 5 ans après la vente (obligations comptables et lutte
              contre le blanchiment). Ces fiches ne se suppriment pas ; elles ne s’anonymisent qu’au
              terme de ce délai.
            </p>
            {clients.length === 0 ? (
              <p className="mt-3 text-sm text-encre">Aucun client inactif.</p>
            ) : (
              <ul>{clients.map(ligne)}</ul>
            )}
          </Carte>
        </>
      )}

      <FenetreModale
        ouverte={demande?.genre === 'anonymiser'}
        titre="Anonymiser cette fiche ?"
        onFermer={() => setDemande(null)}
        feuille
        pied={
          <>
            <Bouton
              variante="danger"
              pleineLargeur
              disabled={occupe}
              onClick={() => demande !== null && void anonymiser(demande.fiche)}
            >
              {occupe ? 'Anonymisation…' : 'Anonymiser'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setDemande(null)}>
              Garder la fiche
            </Bouton>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-base text-encre">
          <p>
            {demande !== null && <span className="font-semibold">{nomFiche(demande.fiche)}</span>}{' '}
            deviendra « Fiche anonymisée ». Effacés pour de bon : nom, coordonnées, adresse, notes,
            comptes rendus et titres de tâches. Les relances prévues sont annulées.
          </p>
          <p>
            Gardés pour les statistiques : le type de fiche, les rôles, la source, les dates des
            échanges et les liens aux biens et aux ventes. On ne peut pas revenir en arrière.
          </p>
        </div>
      </FenetreModale>

      {demande?.genre === 'supprimer' && (
        <SuppressionContact
          contact={demande.fiche}
          onFermer={() => setDemande(null)}
          onSupprime={() => {
            retirer(demande.fiche.id)
            setDemande(null)
            notifier('succes', 'Fiche supprimée définitivement.')
          }}
        />
      )}
    </Page>
  )
}
