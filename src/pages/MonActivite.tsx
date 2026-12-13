import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import BarreAvancement from '../components/BarreAvancement'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampSaisie from '../components/ChampSaisie'
import ChoixSegmente from '../components/ChoixSegmente'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Icone from '../components/Icone'
import LienBouton from '../components/LienBouton'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import Page from '../components/Page'
import { useNotifications } from '../components/notifications-contexte'
import { commissionsDeLAnnee } from '../features/finances/commissions'
import { listerDepenses } from '../features/finances/depenses'
import { formaterCentimes, formaterKilometres } from '../features/finances/montants'
import { synthese, type Synthese } from '../features/finances/synthese'
import { listerTrajets } from '../features/finances/trajets'
import {
  libelleNature,
  listerEcheances,
  NATURES_ECHEANCE,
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
  phraseCompteur,
  phraseReste,
  type Formation,
} from '../features/obligations/formations'
import { enregistrerReglages, lireReglages } from '../features/reglages/reglages'
import { lireDossiers } from '../features/tableau-de-bord/pilotage'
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

/**
 * Mon activité (étape 4.5) : les obligations personnelles du mandataire et ses chiffres, en
 * une page. La formation continue de l'année (compteur face à l'objectif réglable, formations
 * suivies), les échéances professionnelles (attestation d'habilitation, assurance RCP, autres)
 * et le résumé des commissions et des frais, qui mène à leur page détaillée.
 *
 * Les chiffres légaux (14 heures par an) sont à faire valider : ils restent réglables.
 */
export default function MonActivite() {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const anneeEnCours = Number(aujourdhui.slice(0, 4))
  const [parametres, setParametres] = useSearchParams()
  const annees = [anneeEnCours - 1, anneeEnCours]
  const anneeLue = Number(parametres.get('annee'))
  const annee = annees.includes(anneeLue) ? anneeLue : anneeEnCours

  const [objectif, setObjectif] = useState<Bloc<number>>({ phase: 'chargement' })
  const [formations, setFormations] = useState<Bloc<Formation[]>>({ phase: 'chargement' })
  const [echeances, setEcheances] = useState<Bloc<EcheancePro[]>>({ phase: 'chargement' })
  const [chiffres, setChiffres] = useState<Bloc<Synthese>>({ phase: 'chargement' })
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
    void Promise.all([
      lireDossiers(client, aujourdhui),
      listerDepenses(client, annee),
      listerTrajets(client, annee),
    ]).then(([dossiers, depenses, trajets]) => {
      if (!actif) return
      if (!dossiers.ok) return setChiffres(versBloc(dossiers))
      if (!depenses.ok) return setChiffres(versBloc(depenses))
      if (!trajets.ok) return setChiffres(versBloc(trajets))
      const commissions = commissionsDeLAnnee(dossiers.donnees, annee, anneeEnCours)
      setChiffres({
        phase: 'pret',
        donnees: synthese(annee, commissions, depenses.donnees, trajets.donnees),
      })
    })
    return () => {
      actif = false
    }
  }, [annee, anneeEnCours, aujourdhui, version])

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
    <ChoixSegmente
      libelle="Année"
      options={annees.map((a) => ({ valeur: String(a), libelle: String(a) }))}
      valeur={String(annee)}
      onChange={(valeur) =>
        setParametres(
          (actuels) => {
            const suivants = new URLSearchParams(actuels)
            suivants.set('annee', valeur)
            return suivants
          },
          { replace: true },
        )
      }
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
      return (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-2xl font-bold tracking-tight text-encre tabular-nums">
              {phraseCompteur(compteur)}
            </p>
            <BarreAvancement
              libelle={`Heures de formation en ${annee}`}
              faites={Math.min(compteur.heures, compteur.objectif)}
              total={compteur.objectif}
            />
            <p className={`text-sm ${compteur.atteint ? 'text-succes' : 'text-encre-douce'}`}>
              {phraseReste(compteur, aujourdhui)}
            </p>
          </div>
          {saisieObjectif === null ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-encre-douce">
                Objectif : {formaterHeures(heures)} par année civile
              </p>
              <Bouton
                variante="sobre"
                icone="modifier"
                onClick={() => setSaisieObjectif(formaterDecimal(heures))}
              >
                Modifier l’objectif
              </Bouton>
            </div>
          ) : (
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
                  icone="objectif"
                  titre={`${formaterHeures(f.heures)} · ${f.intitule}`}
                  titreSurDeuxLignes
                  finTitre={
                    f.justificatif === null ? undefined : (
                      <span className="inline-flex items-center gap-1 text-sm text-encre-douce">
                        <Icone nom="photo" className="size-4" />
                        <span className="sr-only">Attestation jointe</span>
                      </span>
                    )
                  }
                  detail={[formaterDate(f.suivie_le), f.organisme]
                    .filter((m) => m !== '')
                    .join(' · ')}
                  onAction={() => setFenetre({ genre: 'formation', formation: f })}
                />
              ))}
            </Liste>
          )}
          <Bouton
            variante="secondaire"
            icone="ajouter"
            onClick={() => setFenetre({ genre: 'formation' })}
          >
            Ajouter une formation
          </Bouton>
        </div>
      )
    },
  )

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
        <Liste>
          {liste.map((e) => {
            const palier = palierEcheance(e.fin_le, aujourdhui)
            const couleur =
              palier === null ? 'text-encre-douce' : palier === 60 ? 'text-alerte' : 'text-danger'
            return (
              <LigneListe
                key={e.id}
                icone="document"
                titre={e.libelle}
                titreSurDeuxLignes
                detail={
                  <span className={palier === null ? undefined : `font-semibold ${couleur}`}>
                    {phraseEcheancePro(e.fin_le, aujourdhui)}
                  </span>
                }
                sousDetail={
                  e.libelle === libelleNature(e.nature)
                    ? e.note || undefined
                    : [libelleNature(e.nature), e.note].filter((m) => m !== '').join(' · ')
                }
                onAction={() => setFenetre({ genre: 'echeance', echeance: e })}
              />
            )
          })}
        </Liste>
      )}
      <Bouton
        variante={liste.length === 0 ? 'sobre' : 'secondaire'}
        icone="ajouter"
        onClick={() => setFenetre({ genre: 'echeance', nature: 'autre' })}
      >
        {liste.length === 0 ? 'Autre échéance' : 'Ajouter une échéance'}
      </Bouton>
      <p className="text-sm text-encre-douce">
        Renouvelée ? Touchez l’échéance et reportez sa date de fin : l’alerte disparaît.
      </p>
    </div>
  ))

  // --- Commissions et frais -------------------------------------------------
  const resume = selonBloc(chiffres, 'des commissions et des frais', ({ total }) => (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { libelle: 'Encaissé', valeur: formaterCentimes(total.encaisse) },
          { libelle: 'Frais', valeur: formaterCentimes(total.frais) },
          { libelle: 'Encaissé moins frais', valeur: formaterCentimes(total.solde) },
          { libelle: 'Kilomètres', valeur: formaterKilometres(total.kilometres) },
        ].map((c) => (
          <div key={c.libelle} className="flex min-w-0 flex-col gap-1 rounded-xl bg-creux p-3">
            <dt className="text-sm text-encre-douce">{c.libelle}</dt>
            <dd className="text-lg font-bold text-encre tabular-nums">{c.valeur}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-encre-douce">
        Une aide, pas une comptabilité : sans TVA, charges ni impôt.
      </p>
      <LienBouton variante="secondaire" icone="euro" vers={`/plus/finances?annee=${annee}`}>
        Commissions et frais en détail
      </LienBouton>
    </div>
  ))

  return (
    <Page titre="Mon activité" retour={{ vers: '/plus', libelle: 'Plus' }}>
      {choixAnnee}
      <Carte titre={`Formation continue ${annee}`}>{formation}</Carte>
      <Carte titre="Échéances professionnelles">{listeEcheances}</Carte>
      <Carte titre={`Commissions et frais ${annee}`}>{resume}</Carte>
      <p className="text-sm text-encre-douce">
        Les obligations (14 heures de formation par an, renouvellement de l’attestation
        d’habilitation et de l’assurance RCP) sont résumées de mémoire : à faire valider. L’objectif
        et les échéances restent réglables.
      </p>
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
