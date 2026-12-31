import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import FenetreModale from '../components/FenetreModale'
import MenuFiltre from '../components/MenuFiltre'
import Message from '../components/Message'
import OngletsPage from '../components/OngletsPage'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import SuiteLocale from '../components/SuiteLocale'
import { nomComplet } from '../features/contacts/contacts'
import InitialesRole from '../features/contacts/InitialesRole'
import { teinteRole } from '../features/contacts/ligne-contact'
import SuppressionContact from '../features/contacts/SuppressionContact'
import {
  actionsPermises,
  anonymiserContact,
  DUREES_INACTIVITE,
  dureeLisible,
  FICHES_PAR_PAGE,
  enregistrerDureeInactivite,
  listerFichesInactives,
  lireReglagesTri,
  noterTriFait,
  prochainTri,
  relancerFiche,
  resumeFicheInactive,
  separer,
  triAFaire,
  type DureeInactivite,
  type FicheInactive,
  type ReglagesTri,
} from '../features/hygiene/fiches-inactives'
import { initialesDe } from '../features/saisie/recents'
import { accorder } from '../lib/nombres'
import { dateDuJour, formaterDate, formaterDateCourte } from '../lib/dates'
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
  const nom = nomFiche(fiche)
  return (
    <li className="flex flex-col gap-3 border-b border-bord px-4 py-3 last:border-b-0 md:flex-row md:items-center md:px-5">
      <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center">
        <InitialesRole
          initiales={nom === 'Fiche sans nom' ? '' : initialesDe(nom)}
          teinte={teinteRole(fiche)}
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/contacts/${fiche.id}`}
              className="font-semibold text-encre underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
            >
              {nom}
            </Link>
            {fiche.archived_at !== null && <Etiquette>Archivée</Etiquette>}
            {fiche.vente_en_cours && <Etiquette genre="info">Vente en cours</Etiquette>}
          </div>
          <p className="text-sm text-encre-douce">{resumeFicheInactive(fiche, aujourdhui)}</p>
          {fiche.prochaine_action_le !== null && (
            <p className="text-sm text-encre-douce">
              Relance prévue le {formaterDateCourte(fiche.prochaine_action_le, aujourdhui)}
            </p>
          )}
          {actions.raison !== null && <p className="text-sm text-encre-douce">{actions.raison}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 md:shrink-0 md:justify-end">
        {actions.relancer && (
          <Bouton variante="secondaire" disabled={occupe} onClick={() => onRelancer(fiche)}>
            Relancer
          </Bouton>
        )}
        {actions.anonymiser && (
          <Bouton
            variante="secondaire"
            disabled={occupe}
            onClick={() => onDemander({ genre: 'anonymiser', fiche })}
          >
            Anonymiser…
          </Bouton>
        )}
        {actions.supprimer && (
          <Bouton
            variante="danger"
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

/** Un onglet : ses fiches, dix par dix, et ce qu'il faut savoir dessous. */
function ListeFiches({
  fiches,
  vide,
  ligne,
}: {
  fiches: readonly FicheInactive[]
  vide: ReactNode
  ligne: (fiche: FicheInactive) => ReactNode
}) {
  const [montrees, setMontrees] = useState(FICHES_PAR_PAGE)
  if (fiches.length === 0) return <>{vide}</>
  return (
    <>
      <ul className="overflow-hidden rounded-2xl bg-surface ring-1 ring-bord">
        {fiches.slice(0, montrees).map(ligne)}
      </ul>
      <SuiteLocale
        montrees={montrees}
        total={fiches.length}
        taille={FICHES_PAR_PAGE}
        feminin
        onPlus={() => setMontrees((n) => n + FICHES_PAR_PAGE)}
      />
    </>
  )
}

/**
 * Fiches inactives (Mon activité, étape 4.6 ; nouvelle mise en page à l'étape H.16, maquette m03) : le tri que demande le RGPD. Les fiches sans échange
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

  const sousTitre =
    reglages === null
      ? 'Tri du trimestre · rien n’est jamais supprimé tout seul'
      : reglages.triLe === null
        ? 'Tri du trimestre · aucun tri noté · rien n’est jamais supprimé tout seul'
        : `Tri du trimestre · dernier tri le ${formaterDateCourte(reglages.triLe, aujourdhui)} · rien n’est jamais supprimé tout seul`

  const pret = lecture.phase === 'pret'

  return (
    <Page
      titre="Fiches inactives"
      large
      enTete={
        <EnTetePage
          titre="Fiches inactives"
          sousTitre={sousTitre}
          autresActions={
            reglages === null ? undefined : (
              <MenuFiltre
                libelle="Sans échange depuis"
                options={DUREES_INACTIVITE}
                valeur={duree}
                onChange={(valeur) => {
                  if (valeur !== '' && !occupe) void changerDuree(valeur)
                }}
              />
            )
          }
          action={
            reglages === null ? undefined : (
              <Bouton
                variante={triAFaire(reglages.triLe, aujourdhui) ? 'principal' : 'secondaire'}
                icone="succes"
                disabled={occupe}
                onClick={() => void marquerTriFait()}
              >
                J’ai fait le tri
              </Bouton>
            )
          }
        />
      }
    >
      {lecture.phase === 'erreur' && (
        <Message genre="erreur">
          Les fiches inactives n’ont pas pu être lues. {lecture.message}
        </Message>
      )}
      {lecture.phase === 'pret' && lecture.total > lecture.fiches.length && (
        <Message genre="info">
          {accorder(lecture.total, 'fiche inactive', 'fiches inactives')} : les{' '}
          {lecture.fiches.length} plus anciennes sont affichées. Traitez-les, puis revenez.
        </Message>
      )}
      <OngletsPage
        libelle="Fiches inactives"
        defaut="prospects"
        id="inactives-onglet"
        options={[
          {
            valeur: 'prospects',
            libelle: 'Prospects et contacts',
            compteur: pret ? prospects.length : null,
          },
          {
            valeur: 'clients',
            libelle: 'Clients avec une vente',
            compteur: pret ? clients.length : null,
          },
        ]}
      >
        {(onglet) =>
          lecture.phase === 'chargement' ? (
            <EtatChargement />
          ) : lecture.phase === 'erreur' ? null : onglet === 'prospects' ? (
            <ListeFiches
              key={`prospects-${duree}`}
              fiches={prospects}
              ligne={ligne}
              vide={
                <EtatVide titre="Aucune fiche inactive" icone="succes">
                  Aucun contact sans vente n’est resté sans échange depuis{' '}
                  {DUREES_INACTIVITE.find((d) => d.valeur === duree)?.libelle ?? '3 ans'}.
                </EtatVide>
              }
            />
          ) : (
            <>
              <p className="text-sm text-encre-douce">
                Un dossier de vente se garde 5 ans après la vente (obligations comptables et lutte
                contre le blanchiment). Ces fiches ne se suppriment pas ; elles ne s’anonymisent
                qu’au terme de ce délai.
              </p>
              <ListeFiches
                key={`clients-${duree}`}
                fiches={clients}
                ligne={ligne}
                vide={
                  <EtatVide titre="Aucun client inactif" icone="succes">
                    Aucun client avec une vente n’est resté sans échange aussi longtemps.
                  </EtatVide>
                }
              />
            </>
          )
        }
      </OngletsPage>
      <p className="text-sm text-encre-douce">
        Le RGPD demande de ne pas garder les données d’un prospect sans raison : la CNIL retient 3
        ans après le dernier contact. Anonymiser efface le nom, les coordonnées et les notes, et
        garde les statistiques. Les clients ayant une vente sont gardés 5 ans après la vente, dans
        leur propre onglet.
      </p>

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
            comptes rendus et titres de tâches ; dans ses projets, motif de la vente, agences
            consultées et critères écrits. Les relances prévues sont annulées.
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
          onAnonymise={() => {
            retirer(demande.fiche.id)
            setDemande(null)
            notifier('succes', 'Fiche anonymisée.')
          }}
        />
      )}
    </Page>
  )
}
