import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import ChampSaisie from '../components/ChampSaisie'
import EtatVide from '../components/EtatVide'
import { useNotifications } from '../components/notifications-contexte'
import Onglets from '../components/Onglets'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import { compteursOngletAFaire } from '../features/taches/a-faire'
import { TOUTES, useActionsTache } from '../features/taches/actions-tache'
import BlocTaches from '../features/taches/BlocTaches'
import {
  prochainLundi,
  VUES,
  vueDepuisAdresse,
  type Tranche,
  type Vue,
} from '../features/taches/echeances'
import FormulaireTache from '../features/taches/FormulaireTache'
import {
  MODES,
  modeDepuisAdresse,
  parametresSemaine,
  PARAMETRE_MODE,
  PARAMETRE_SEMAINE,
  semaineDepuisAdresse,
  type ModeTaches,
} from '../features/taches/semaine'
import {
  brouillonTacheVide,
  compterVues,
  creerTache,
  listerRetards,
  LONGUEURS_MAX_TACHE,
  preparerTache,
} from '../features/taches/taches'
import VueSemaine from '../features/taches/VueSemaine'
import { dateDuJour } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

/** Le paramètre de l'adresse qui garde l'onglet de la liste (`#/taches?vue=terminees`). */
const PARAMETRE_VUE = 'vue'

const MESSAGES_VIDES: Record<Vue, { titre: string; texte: string }> = {
  // Ni retard ni tâche du jour : rien ne contredit ce message.
  a_faire: {
    titre: "Rien de prévu aujourd'hui",
    texte: 'Ajoutez une tâche ci-dessus, ou regardez ce qui vient cette semaine.',
  },
  semaine: {
    titre: 'Rien d’autre cette semaine',
    texte: 'Les tâches prévues d’ici dimanche apparaîtront ici.',
  },
  plus_tard: {
    titre: 'Rien de prévu plus tard',
    texte: 'Les tâches au-delà de dimanche apparaîtront ici.',
  },
  terminees: {
    titre: 'Aucune tâche terminée',
    texte: 'Les tâches faites ou annulées apparaîtront ici, les plus récentes d’abord.',
  },
}

/** Le titre d'une rubrique d'« À faire » et son nombre en gris (« 3 · la plus ancienne en tête »). */
function TitreRubrique({
  id,
  titre,
  rouge,
  nombre,
  suite,
}: {
  id: string
  titre: string
  rouge: boolean
  nombre: number
  /** Après le nombre ; tue au téléphone, pour laisser la place au bouton. */
  suite?: string
}) {
  return (
    <h2 id={id} className="flex items-baseline gap-2">
      <span className={`font-titre text-base font-bold ${rouge ? 'text-danger' : 'text-encre'}`}>
        {titre}
      </span>
      <span className="text-sm text-encre-douce tabular-nums">
        {nombre}
        {suite !== undefined && <span className="max-sm:hidden"> · {suite}</span>}
      </span>
    </h2>
  )
}

/**
 * Tâches et agenda (étape H.6, maquette q03). L'en-tête porte la commande Liste / Semaine et,
 * sur ordinateur, « Nouvelle tâche » (le « + » flottant au téléphone et à la tablette).
 *
 * La liste, en onglets gardés dans l'adresse (`?vue=`) : « À faire » (les retards en rouge,
 * puis le jour), « Cette semaine », « Plus tard », « Terminées ». L'ajout rapide est en tête
 * (un titre, puis Entrée ; « Ajouter » n'apparaît qu'avec du texte). « À faire » montre deux
 * rubriques : « En retard » (la plus ancienne en tête, « Tout reporter à lundi ») puis
 * « Aujourd'hui » ; la pastille de la navigation y mène. `?vue=en_retard` et
 * `?vue=aujourdhui` (anciens liens) ouvrent « À faire », la seconde amenée à l'écran.
 * Chaque liste se montre dix par dix (« Afficher les 10 suivantes »), sans défilement
 * intérieur.
 *
 * La semaine (`?mode=semaine&semaine=AAAA-MM-JJ`) : la grille du lundi au dimanche
 * (`VueSemaine`).
 */
export default function Taches() {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [parametres, setParametres] = useSearchParams()
  const mode = modeDepuisAdresse(parametres.get(PARAMETRE_MODE))
  const lundi = semaineDepuisAdresse(parametres.get(PARAMETRE_SEMAINE), aujourdhui)
  // Les anciennes vues mènent à « À faire », à leur rubrique (`vueDepuisAdresse`).
  const [rubriqueDemandee] = useState(
    () => vueDepuisAdresse(parametres.get(PARAMETRE_VUE)).rubrique,
  )
  const [version, setVersion] = useState(0)
  const [comptes, setComptes] = useState<Partial<Record<Tranche, number | null>>>({})
  const [titreRapide, setTitreRapide] = useState('')
  const [erreurRapide, setErreurRapide] = useState<string | undefined>(undefined)
  const [envoiRapide, setEnvoiRapide] = useState(false)
  const [formulaire, setFormulaire] = useState<{ titre: string } | null>(null)
  const titreSaisi = titreRapide.trim() !== ''
  useCreationDeLaPage('tache')

  useEffect(() => {
    let actif = true
    void compterVues(exigerSupabase(), aujourdhui).then((nombres) => {
      if (actif) setComptes(nombres)
    })
    return () => {
      actif = false
    }
  }, [aujourdhui, version])

  const relire = () => setVersion((v) => v + 1)
  const actions = useActionsTache(relire)
  const reportEnCours = actions.occupee === TOUTES

  function choisirMode(nouveau: ModeTaches) {
    setParametres((actuels) => parametresSemaine(actuels, nouveau, null, aujourdhui))
  }

  function choisirSemaine(nouveau: string) {
    setParametres((actuels) => parametresSemaine(actuels, 'semaine', nouveau, aujourdhui))
  }

  /** « Tout reporter à lundi » : toutes les tâches en retard, pas seulement celles affichées. */
  async function toutReporter() {
    const retards = await listerRetards(exigerSupabase(), aujourdhui)
    if (!retards.ok) {
      notifier('erreur', `Les tâches en retard n'ont pas pu être lues. ${retards.erreur.message}`)
      return
    }
    await actions.reporterToutes(retards.donnees, prochainLundi(aujourdhui), aujourdhui)
  }

  /** Création rapide : le titre suffit, la tâche est pour aujourd'hui. */
  async function creerRapidement(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerTache({ ...brouillonTacheVide(aujourdhui), titre: titreRapide })
    if (!preparation.ok) {
      setErreurRapide(preparation.erreurs.titre)
      return
    }
    setErreurRapide(undefined)
    setEnvoiRapide(true)
    const resultat = await creerTache(exigerSupabase(), preparation.valeurs)
    setEnvoiRapide(false)
    if (!resultat.ok) {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    setTitreRapide('')
    notifier('succes', "Tâche ajoutée pour aujourd'hui")
    relire()
  }

  const ajoutRapide = (
    <form
      noValidate
      onSubmit={(evenement) => void creerRapidement(evenement)}
      className="flex flex-col gap-2 rounded-2xl bg-surface p-2 ring-1 ring-bord md:flex-row md:items-start md:py-2 md:pr-2 md:pl-4"
    >
      <div className="min-w-0 flex-1">
        <ChampSaisie
          libelle="Ajout rapide, pour aujourd'hui"
          libelleMasque
          placeholder="Ajouter une tâche pour aujourd'hui, puis Entrée…"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={LONGUEURS_MAX_TACHE.titre}
          value={titreRapide}
          onChange={(evenement) => setTitreRapide(evenement.target.value)}
          erreur={erreurRapide}
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Bouton variante="discret" onClick={() => setFormulaire({ titre: titreRapide })}>
          Plus de détails
        </Bouton>
        {/* Entrée suffit ; le bouton n'apparaît qu'avec du texte, et c'est alors le bleu. */}
        {(titreSaisi || envoiRapide) && (
          <Bouton type="submit" disabled={envoiRapide}>
            {envoiRapide ? 'Ajout…' : 'Ajouter'}
          </Bouton>
        )}
      </div>
    </form>
  )

  const aFaire = compteursOngletAFaire(comptes)
  const options = VUES.map((option) =>
    option.valeur === 'a_faire'
      ? { ...option, ...aFaire }
      : {
          ...option,
          compteur: option.valeur === 'terminees' ? undefined : (comptes[option.valeur] ?? null),
        },
  )
  const rienAFaire = comptes.en_retard === 0 && comptes.aujourdhui === 0

  function rendreOnglet(vue: Vue) {
    const vide = MESSAGES_VIDES[vue]
    const etatVide = (
      <EtatVide icone="taches" titre={vide.titre}>
        {vide.texte}
      </EtatVide>
    )
    if (vue !== 'a_faire') {
      return (
        <>
          {ajoutRapide}
          <BlocTaches
            key={vue}
            source={vue}
            aujourdhui={aujourdhui}
            version={version}
            vue={vue}
            vide={etatVide}
            onChangement={relire}
          />
        </>
      )
    }
    return (
      <>
        {ajoutRapide}
        {rienAFaire ? (
          etatVide
        ) : (
          <>
            <BlocTaches
              source="en_retard"
              id="rubrique-en_retard"
              aujourdhui={aujourdhui}
              version={version}
              vue="a_faire"
              vide={null}
              onChangement={relire}
              enTete={(total, lignes) => (
                <>
                  <TitreRubrique
                    id="rubrique-en_retard-titre"
                    titre="En retard"
                    rouge
                    nombre={total ?? lignes.length}
                    suite="la plus ancienne en tête"
                  />
                  <span className="ml-auto">
                    <Bouton
                      variante="sobre"
                      icone="reporter"
                      disabled={reportEnCours}
                      onClick={() => void toutReporter()}
                    >
                      {reportEnCours ? 'Report…' : 'Tout reporter à lundi'}
                    </Bouton>
                  </span>
                </>
              )}
            />
            <BlocTaches
              source="aujourdhui"
              id="rubrique-aujourdhui"
              defiler={rubriqueDemandee === 'aujourdhui'}
              aujourdhui={aujourdhui}
              version={version}
              vue="a_faire"
              vide={null}
              onChangement={relire}
              enTete={(total, lignes) => (
                <TitreRubrique
                  id="rubrique-aujourdhui-titre"
                  titre="Aujourd'hui"
                  rouge={false}
                  nombre={total ?? lignes.length}
                />
              )}
            />
          </>
        )}
      </>
    )
  }

  return (
    <Page
      titre="Tâches et agenda"
      large
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Onglets
            libelle="Afficher les tâches en"
            options={MODES}
            valeur={mode}
            onChange={choisirMode}
          />
          {/* Ordinateur ; au téléphone et à la tablette, le « + » flottant crée la tâche. */}
          <span className="max-lg:hidden">
            <Bouton icone="ajouter" onClick={() => setFormulaire({ titre: '' })}>
              Nouvelle tâche
            </Bouton>
          </span>
        </div>
      }
    >
      {mode === 'semaine' ? (
        <VueSemaine
          aujourdhui={aujourdhui}
          lundi={lundi}
          onChangerSemaine={choisirSemaine}
          version={version}
          onChangement={relire}
        />
      ) : (
        <OngletsPage
          libelle="Vues des tâches"
          options={options}
          defaut="a_faire"
          parametre={PARAMETRE_VUE}
          id="taches-onglets"
        >
          {rendreOnglet}
        </OngletsPage>
      )}

      {formulaire !== null && (
        <FormulaireTache
          aujourdhui={aujourdhui}
          depart={{ titre: formulaire.titre }}
          onFermer={() => setFormulaire(null)}
          onChangement={() => {
            setTitreRapide('')
            relire()
          }}
        />
      )}
    </Page>
  )
}
