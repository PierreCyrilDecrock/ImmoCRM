import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import BarreAvancement from '../components/BarreAvancement'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampSaisie from '../components/ChampSaisie'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import MenuFiltre from '../components/MenuFiltre'
import Message from '../components/Message'
import Page from '../components/Page'
import { useNotifications } from '../components/notifications-contexte'
import {
  libelleNature,
  listerEcheances,
  NATURES_ECHEANCE,
  type PalierEcheance,
  palierEcheance,
  phraseEcheancePro,
  type EcheancePro,
  type NatureEcheance,
} from '../features/obligations/echeances-pro'
import FenetreEcheancePro from '../features/obligations/FenetreEcheancePro'
import FenetreFormation from '../features/obligations/FenetreFormation'
import {
  compteurFormation,
  formaterHeures,
  lireObjectif,
  listerFormations,
  premiereFormation,
  type Formation,
} from '../features/obligations/formations'
import { enregistrerReglages, lireReglages } from '../features/reglages/reglages'
import { anneeDemandee, anneesProposees } from '../lib/annees'
import { dateDuJour, formaterDate } from '../lib/dates'
import { formaterDecimal } from '../lib/nombres'
import type { Resultat } from '../lib/donnees'
import { exigerSupabase } from '../lib/supabase'

/** Une lecture d'un bloc de la page : chaque bloc se lit et échoue sans gêner les autres. */
type Bloc<D> =
  { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; donnees: D }

function versBloc<D>(resultat: Resultat<D>): Bloc<D> {
  return resultat.ok
    ? { phase: 'pret', donnees: resultat.donnees }
    : { phase: 'erreur', message: resultat.erreur.message }
}

type Fenetre =
  | { genre: 'formation'; formation?: Formation }
  | { genre: 'echeance'; echeance?: EcheancePro; nature?: NatureEcheance }
  | null

/** Affiche un bloc selon sa phase. */
function selonBloc<D>(bloc: Bloc<D>, quoi: string, afficher: (donnees: D) => ReactNode): ReactNode {
  if (bloc.phase === 'chargement') return <EtatChargement libelle={`Lecture ${quoi}…`} />
  if (bloc.phase === 'erreur') {
    return (
      <Message genre="erreur">
        Lecture impossible {quoi}. {bloc.message}
      </Message>
    )
  }
  return afficher(bloc.donnees)
}

/** Couleur du texte et fond d'une échéance selon son palier (60 j ambre, 30 j et dépassée rouge). */
function teintePalier(palier: PalierEcheance | null): { texte: string; fond: string } {
  if (palier === null) return { texte: 'text-encre-douce', fond: '' }
  if (palier === 60) return { texte: 'font-semibold text-alerte', fond: 'bg-alerte-doux' }
  return { texte: 'font-semibold text-danger', fond: 'bg-danger-doux' }
}

/**
 * Formation et échéances (étape 4.5, page à part à l'étape H.16, maquette m02) : les
 * obligations personnelles du mandataire. La formation continue de l'année (compteur face à
 * l'objectif réglable, formations suivies avec la photo de l'attestation) et les échéances
 * professionnelles (attestation d'habilitation, assurance RCP, autres : alerte 60 jours
 * avant, rappel à 30, rouge une fois dépassée). Le résumé des commissions qui était ici vit
 * désormais dans la Synthèse de Commissions et frais.
 *
 * Les chiffres légaux (14 heures par an) sont à faire valider : ils restent réglables.
 */
export default function FormationEcheances() {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const anneeEnCours = Number(aujourdhui.slice(0, 4))
  const [parametres, setParametres] = useSearchParams()
  const annee = anneeDemandee(parametres.get('annee'), anneeEnCours, 0)
  // Le jour de la plus ancienne formation : il ouvre la liste des années.
  const [premiere, setPremiere] = useState<string | null>(null)
  const annees = anneesProposees([premiere], anneeEnCours, annee, 0)

  const [objectif, setObjectif] = useState<Bloc<number>>({ phase: 'chargement' })
  const [formations, setFormations] = useState<Bloc<Formation[]>>({ phase: 'chargement' })
  const [echeances, setEcheances] = useState<Bloc<EcheancePro[]>>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const relire = useCallback(() => setVersion((v) => v + 1), [])
  const [fenetre, setFenetre] = useState<Fenetre>(null)
  const [saisieObjectif, setSaisieObjectif] = useState<string | null>(null)
  const [erreurObjectif, setErreurObjectif] = useState<string | undefined>(undefined)
  const [envoiObjectif, setEnvoiObjectif] = useState(false)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void lireReglages(client).then((r) => {
      if (actif)
        setObjectif(versBloc(r.ok ? { ok: true, donnees: r.donnees.formation_objectif } : r))
    })
    void listerFormations(client, annee).then((r) => {
      if (actif) setFormations(versBloc(r))
    })
    void listerEcheances(client).then((r) => {
      if (actif) setEcheances(versBloc(r.ok ? { ok: true, donnees: r.donnees.lignes } : r))
    })
    return () => {
      actif = false
    }
  }, [annee, version])

  useEffect(() => {
    let actif = true
    void premiereFormation(exigerSupabase()).then((r) => {
      if (actif && r.ok) setPremiere(r.donnees)
    })
    return () => {
      actif = false
    }
  }, [version])

  async function enregistrerObjectif(evenement: FormEvent) {
    evenement.preventDefault()
    if (saisieObjectif === null) return
    const lu = lireObjectif(saisieObjectif)
    if (!lu.ok) {
      setErreurObjectif(lu.message)
      return
    }
    setEnvoiObjectif(true)
    const resultat = await enregistrerReglages(exigerSupabase(), { formation_objectif: lu.heures })
    setEnvoiObjectif(false)
    if (!resultat.ok) {
      setErreurObjectif(`L'objectif n'a pas pu être enregistré. ${resultat.erreur.message}`)
      return
    }
    setObjectif({ phase: 'pret', donnees: resultat.donnees.formation_objectif })
    setSaisieObjectif(null)
    setErreurObjectif(undefined)
    notifier('succes', 'Objectif de formation enregistré')
  }

  const choixAnnee = (
    <MenuFiltre
      libelle="Année"
      options={annees.map((a) => ({ valeur: String(a), libelle: String(a) }))}
      valeur={String(annee)}
      onChange={(valeur) => {
        if (valeur === '') return
        setParametres(
          (actuels) => {
            const suivants = new URLSearchParams(actuels)
            suivants.set('annee', valeur)
            return suivants
          },
          { replace: true },
        )
      }}
    />
  )

  // --- Formation continue ---------------------------------------------------
  const blocObjectif: Bloc<{ objectif: number; formations: Formation[] }> =
    objectif.phase === 'erreur'
      ? objectif
      : formations.phase === 'erreur'
        ? formations
        : objectif.phase === 'pret' && formations.phase === 'pret'
          ? {
              phase: 'pret',
              donnees: { objectif: objectif.donnees, formations: formations.donnees },
            }
          : { phase: 'chargement' }

  const formation = selonBloc(
    blocObjectif,
    'des formations',
    ({ objectif: heures, formations: liste }) => {
      const compteur = compteurFormation(liste, annee, heures)
      const passee = annee < anneeEnCours
      return (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <p className="font-titre text-3xl font-extrabold tracking-tight text-encre tabular-nums">
                {formaterHeures(compteur.heures)}
              </p>
              <p className="text-encre-douce">
                sur {formaterHeures(compteur.objectif)} {passee ? `en ${annee}` : 'cette année'}
              </p>
              <span className="ml-auto">
                {compteur.atteint ? (
                  <Etiquette genre="succes">Objectif atteint</Etiquette>
                ) : (
                  <Etiquette genre="alerte">
                    {formaterHeures(compteur.reste)} {passee ? 'manquées' : 'manquantes'}
                  </Etiquette>
                )}
              </span>
            </div>
            <BarreAvancement
              libelle={`Heures de formation en ${annee}`}
              faites={Math.min(compteur.heures, compteur.objectif)}
              total={compteur.objectif}
            />
          </div>
          {saisieObjectif !== null && (
            <form
              noValidate
              className="flex flex-wrap items-end gap-2"
              onSubmit={(evenement) => void enregistrerObjectif(evenement)}
            >
              <div className="w-36">
                <ChampSaisie
                  libelle="Heures par an"
                  inputMode="decimal"
                  autoFocus
                  value={saisieObjectif}
                  onChange={(evenement) => setSaisieObjectif(evenement.target.value)}
                  erreur={erreurObjectif}
                />
              </div>
              <Bouton type="submit" disabled={envoiObjectif}>
                Enregistrer
              </Bouton>
              <Bouton
                variante="secondaire"
                onClick={() => {
                  setSaisieObjectif(null)
                  setErreurObjectif(undefined)
                }}
              >
                Annuler
              </Bouton>
            </form>
          )}
          {liste.length === 0 ? (
            <EtatVide titre={`Aucune formation notée en ${annee}`} icone="objectif">
              Notez chaque formation suivie, avec la photo de l’attestation : le compteur avance.
            </EtatVide>
          ) : (
            <Liste>
              {liste.map((f) => (
                <LigneListe
                  key={f.id}
                  titre={f.intitule}
                  titreSurDeuxLignes
                  finTitre={
                    <span className="font-semibold text-encre tabular-nums">
                      {formaterHeures(f.heures)}
                    </span>
                  }
                  detail={[
                    formaterDate(f.suivie_le),
                    f.organisme === '' ? '' : `organisme ${f.organisme}`,
                    f.justificatif === null ? '' : 'attestation jointe',
                  ]
                    .filter((m) => m !== '')
                    .join(' · ')}
                  onAction={() => setFenetre({ genre: 'formation', formation: f })}
                />
              ))}
            </Liste>
          )}
          <div>
            <Bouton icone="ajouter" onClick={() => setFenetre({ genre: 'formation' })}>
              Ajouter une formation
            </Bouton>
          </div>
        </div>
      )
    },
  )

  const modifierObjectif =
    blocObjectif.phase === 'pret' && saisieObjectif === null ? (
      <Bouton
        variante="discret"
        onClick={() => setSaisieObjectif(formaterDecimal(blocObjectif.donnees.objectif))}
      >
        Modifier l’objectif
      </Bouton>
    ) : undefined

  // --- Échéances professionnelles ------------------------------------------
  const listeEcheances = selonBloc(echeances, 'des échéances', (liste) => (
    <div className="flex flex-col gap-4">
      {liste.length === 0 ? (
        <EtatVide titre="Aucune échéance notée" icone="calendrier">
          Notez la date de fin de votre attestation d’habilitation et de votre assurance RCP : un
          rappel paraîtra dans les alertes 60 puis 30 jours avant.
          <span className="mt-3 flex flex-wrap justify-center gap-2">
            {NATURES_ECHEANCE.filter((n) => n.valeur !== 'autre').map((n) => (
              <Bouton
                key={n.valeur}
                variante="secondaire"
                icone="ajouter"
                onClick={() => setFenetre({ genre: 'echeance', nature: n.valeur })}
              >
                {n.libelle}
              </Bouton>
            ))}
          </span>
        </EtatVide>
      ) : (
        <ul className="flex flex-col gap-1">
          {liste.map((e) => {
            const palier = palierEcheance(e.fin_le, aujourdhui)
            const teinte = teintePalier(palier)
            const precision =
              e.libelle === libelleNature(e.nature)
                ? e.note
                : [libelleNature(e.nature), e.note].filter((m) => m !== '').join(' · ')
            return (
              <li
                key={e.id}
                className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2 ${teinte.fond}`}
              >
                <button
                  type="button"
                  onClick={() => setFenetre({ genre: 'echeance', echeance: e })}
                  className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center text-left focus-visible:outline-2 focus-visible:outline-accent-texte"
                >
                  <span className="font-semibold text-encre">{e.libelle}</span>
                  <span className={`text-sm ${teinte.texte}`}>
                    {phraseEcheancePro(e.fin_le, aujourdhui)}
                    {palier === 60 && ' · alerte affichée (60 j)'}
                    {palier === 30 && ' · rappel (30 j)'}
                  </span>
                  {precision !== '' && (
                    <span className="text-sm text-encre-douce">{precision}</span>
                  )}
                </button>
                {palier !== null && (
                  <Bouton
                    variante="secondaire"
                    onClick={() => setFenetre({ genre: 'echeance', echeance: e })}
                    title="Reporter la date de fin : l’alerte disparaît"
                  >
                    Renouvelée
                  </Bouton>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <div>
        <Bouton
          variante="secondaire"
          icone="ajouter"
          onClick={() => setFenetre({ genre: 'echeance', nature: 'autre' })}
        >
          {liste.length === 0 ? 'Autre échéance' : 'Ajouter une échéance'}
        </Bouton>
      </div>
      <p className="text-sm text-encre-douce">
        Alerte 60 jours avant, rappel à 30 jours même reportée, rouge une fois dépassée. Renouvelée
        ? Reportez sa date de fin : l’alerte disparaît.
      </p>
    </div>
  ))

  return (
    <Page
      titre="Formation et échéances"
      large
      enTete={
        <EnTetePage
          titre="Formation et échéances"
          sousTitre="Vos obligations personnelles. Les chiffres légaux sont résumés de mémoire : à faire valider."
          autresActions={choixAnnee}
        />
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <Carte titre="Formation continue" action={modifierObjectif}>
          {formation}
        </Carte>
        <Carte titre="Échéances professionnelles">{listeEcheances}</Carte>
      </div>
      {fenetre?.genre === 'formation' && (
        <FenetreFormation
          formation={fenetre.formation}
          onFermer={() => setFenetre(null)}
          onFait={relire}
        />
      )}
      {fenetre?.genre === 'echeance' && (
        <FenetreEcheancePro
          echeance={fenetre.echeance}
          nature={fenetre.nature}
          onFermer={() => setFenetre(null)}
          onFait={relire}
        />
      )}
    </Page>
  )
}
