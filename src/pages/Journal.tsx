import { useState } from 'react'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import MenuFiltre from '../components/MenuFiltre'
import Message from '../components/Message'
import Page from '../components/Page'
import SuiteListe from '../components/SuiteListe'
import { useComptesTypes } from '../features/activites/comptes-types'
import {
  lirePageActivites,
  lireTypesActivites,
  TAILLE_PAGE_ACTIVITES,
  type ActiviteAffichee,
  type CritereJournal,
  type TypeActivite,
} from '../features/activites/activites'
import FilActivites from '../features/activites/FilActivites'
import FiltreTypes from '../features/activites/FiltreTypes'
import FormulaireActivite from '../features/activites/FormulaireActivite'
import { filtreTypes } from '../features/activites/historique'
import {
  bornesPeriode,
  joursComplets,
  PERIODE_PAR_DEFAUT,
  PERIODES,
  type Periode,
} from '../features/activites/periodes'
import { dateDuJour } from '../lib/dates'
import { formaterNombre } from '../lib/nombres'
import { useListePaginee, type LecteurPage } from '../lib/liste-paginee'
import { exigerSupabase } from '../lib/supabase'

/** Lit une page du journal décrit par la clé (critère, numéro de relecture). */
const lirePage: LecteurPage<ActiviteAffichee> = (cle, debut, compter) => {
  const [critere] = JSON.parse(cle) as [CritereJournal, number]
  return lirePageActivites(exigerSupabase(), { critere, debut, compter })
}

/** Lit les types du journal décrit par la clé, pour chiffrer les pastilles (une requête bornée). */
function lireTypes(cle: string) {
  const [critere] = JSON.parse(cle) as [CritereJournal, number]
  return lireTypesActivites(exigerSupabase(), critere)
}

/** « 4 sur 266 » : les échanges montrés et leur nombre total (maquette t06). */
function nombreActivites(montrees: number, total: number): string {
  if (montrees >= total) return total === 1 ? '1 activité' : `${formaterNombre(total)} activités`
  return `${formaterNombre(montrees)} sur ${formaterNombre(total)}`
}

/**
 * Page Journal (nouvelle interface, étape H.15, maquette t06) : toutes les activités
 * consignées (appels, messages, visites, portes, notes…), du plus récent au plus ancien, jour
 * par jour, filtrables par période (menu « Période : 30 derniers jours ») et par type
 * (pastilles « Appels 112 »). La liste se lit par pages et ne montre que des journées
 * entières : « Afficher les jours précédents » lit la suite.
 */
export default function Journal() {
  const aujourdhui = dateDuJour()
  const [periode, setPeriode] = useState<Periode>(PERIODE_PAR_DEFAUT)
  const [type, setType] = useState<TypeActivite | ''>('')
  const [version, setVersion] = useState(0)
  const [saisie, setSaisie] = useState(false)

  const critereTout: CritereJournal = { type: '', bornes: bornesPeriode(periode, aujourdhui) }
  const journal = useListePaginee(
    JSON.stringify([{ ...critereTout, type }, version]),
    lirePage,
    TAILLE_PAGE_ACTIVITES,
  )
  // Les nombres des pastilles suivent la période, pas le type choisi.
  const comptes = useComptesTypes(
    JSON.stringify([critereTout, version]),
    type === '',
    journal,
    lireTypes,
  )
  const pastilles = filtreTypes(comptes, type)
  const filtre = periode !== 'tout' || type !== ''

  const montrees = joursComplets(journal.lignes, journal.resteALire)

  return (
    <Page
      titre="Journal"
      large
      enTete={
        <EnTetePage
          titre="Journal"
          sousTitre="Tous les échanges"
          autresActions={
            <MenuFiltre
              libelle="Période"
              options={PERIODES.map((p) => ({ valeur: p.valeur, libelle: p.annonce }))}
              valeur={periode}
              onChange={(valeur) => {
                if (valeur !== '') setPeriode(valeur)
              }}
            />
          }
          action={
            // Une seule façon de créer par écran : sous 1024 px, le « + » flottant (Nouvelle activité).
            <span className="hidden lg:inline-flex">
              <Bouton variante="principal" icone="ajouter" onClick={() => setSaisie(true)}>
                Consigner
              </Bouton>
            </span>
          }
        />
      }
    >
      {pastilles !== null && (
        <FiltreTypes pastilles={pastilles} valeur={type} onChange={setType} bord="page" />
      )}

      {journal.chargement ? (
        <EtatChargement libelle="Lecture du journal…" />
      ) : journal.erreur !== null ? (
        <Message genre="erreur">Le journal n'a pas pu être lu. {journal.erreur}</Message>
      ) : journal.lignes.length === 0 ? (
        <EtatVide
          icone="journal"
          titre={filtre ? 'Aucune activité pour ces critères' : 'Le journal est vide'}
          action={
            <Bouton variante="secondaire" icone="ajouter" onClick={() => setSaisie(true)}>
              Consigner une activité
            </Bouton>
          }
        >
          {filtre
            ? 'Élargissez la période ou choisissez un autre type.'
            : 'Chaque appel, message, visite ou note consigné, ici ou depuis une fiche, s’affichera ici.'}
        </EtatVide>
      ) : (
        <div className={journal.rafraichissement ? 'opacity-60' : undefined}>
          <Carte>
            <div className="-mx-4 -my-2">
              <FilActivites
                activites={montrees}
                aujourdhui={aujourdhui}
                onChangement={() => setVersion((v) => v + 1)}
              />
            </div>
          </Carte>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            {journal.total !== null && (
              <p className="text-sm text-encre-douce" aria-live="polite">
                {nombreActivites(montrees.length, journal.total)}
              </p>
            )}
            <SuiteListe
              resteALire={journal.resteALire}
              suiteEnCours={journal.suiteEnCours}
              erreurSuite={journal.erreurSuite}
              chargerSuite={journal.chargerSuite}
              libelle="Afficher les jours précédents"
              automatique={false}
            />
          </div>
        </div>
      )}

      {saisie && (
        <FormulaireActivite
          onFermer={() => setSaisie(false)}
          onChangement={() => setVersion((v) => v + 1)}
        />
      )}
    </Page>
  )
}
