import { useEffect, useState } from 'react'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import Page from '../components/Page'
import SuiteListe from '../components/SuiteListe'
import { lireChiffresRevue } from '../features/revue/chiffres-figes'
import ChiffresRevuePassee from '../features/revue/ChiffresRevuePassee'
import {
  creneauxParRevue,
  libelleCreneauxRevue,
  lireCreneauxDesRevues,
  lirePageRevues,
  lundiDeLaSemaine,
  periodeRevue,
  TAILLE_PAGE_REVUES,
  type Revue,
} from '../features/revue/revue'
import { dateDuJour, formaterJourSemaine } from '../lib/dates'
import { useListePaginee, type LecteurPage } from '../lib/liste-paginee'
import { exigerSupabase } from '../lib/supabase'

const lirePage: LecteurPage<Revue> = (_cle, debut, compter, taille) =>
  lirePageRevues(exigerSupabase(), debut, compter, taille)

/**
 * Une revue terminée (maquette t04) : « Semaine 50 », faite le ven. 11 déc., sa note entre
 * guillemets, le plan écrit s'il y en a un, les créneaux bloqués (« Lun. 9 h · Pige 1 h ») et
 * les chiffres figés ce jour-là (étape J.10).
 */
function CarteRevue({
  revue,
  creneaux,
  aujourdhui,
}: {
  revue: Revue
  /** Les créneaux bloqués par cette revue ; `null` tant qu'ils ne sont pas lus. */
  creneaux: string[] | null
  aujourdhui: string
}) {
  const { titre, periode } = periodeRevue(revue.semaine, aujourdhui)
  const cetteSemaine = revue.semaine === lundiDeLaSemaine(aujourdhui)
  const termineeLe = formaterJourSemaine(dateDuJour(new Date(revue.terminee_le)), aujourdhui)
  return (
    <li>
      <article className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord md:flex-row md:gap-6 md:p-5">
        <header className="flex shrink-0 flex-col md:w-40">
          <h2 className="font-titre text-lg font-bold text-encre">
            {titre}
            {cetteSemaine && (
              <span className="ml-2 text-sm font-medium text-accent-fort">cette semaine</span>
            )}
          </h2>
          <p className="text-sm text-encre-douce">
            {termineeLe !== '' ? `faite le ${termineeLe}` : periode}
          </p>
        </header>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {revue.note !== '' ? (
            <p className="text-base whitespace-pre-line text-encre">« {revue.note} »</p>
          ) : (
            <p className="text-sm text-encre-douce">Pas de note.</p>
          )}
          {revue.plan_prospection !== '' && (
            <p className="text-sm whitespace-pre-line text-encre-douce">
              Plan : {revue.plan_prospection}
            </p>
          )}
          {creneaux !== null && creneaux.length > 0 ? (
            <ul className="flex flex-wrap gap-2" aria-label="Créneaux bloqués">
              {creneaux.map((creneau, rang) => (
                <li
                  key={`${creneau}-${rang}`}
                  className="rounded-full bg-creux px-3 py-1 text-sm text-encre"
                >
                  {creneau}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-encre-douce">{libelleCreneauxRevue(revue.creneaux)}</p>
          )}
          <ChiffresRevuePassee chiffres={lireChiffresRevue(revue.chiffres)} />
        </div>
      </article>
    </li>
  )
}

/**
 * Les revues du vendredi déjà terminées (étape 3.4 ; nouvelle interface, étape H.15, maquette
 * t04), la plus récente d'abord, lues page par page ; les créneaux bloqués de chaque page sont
 * lus en une fois.
 */
export default function RevuesPassees() {
  const aujourdhui = dateDuJour()
  const liste = useListePaginee('revues', lirePage, TAILLE_PAGE_REVUES)
  const [creneaux, setCreneaux] = useState<Map<string, string[]> | null>(null)
  const semaines = liste.lignes.map((r) => r.semaine).join(',')

  useEffect(() => {
    if (semaines === '') return
    let actif = true
    void lireCreneauxDesRevues(exigerSupabase(), semaines.split(',')).then((resultat) => {
      // Sans créneaux lisibles, chaque revue dit seulement leur nombre.
      if (actif) setCreneaux(resultat.ok ? creneauxParRevue(resultat.donnees) : new Map())
    })
    return () => {
      actif = false
    }
  }, [semaines])

  return (
    <Page
      titre="Revues passées"
      enTete={
        <EnTetePage
          titre="Revues passées"
          compteur={liste.total ?? undefined}
          fil={[{ libelle: 'Revue du vendredi', vers: '/revue' }, { libelle: 'Revues passées' }]}
        />
      }
    >
      {liste.chargement ? (
        <EtatChargement />
      ) : liste.erreur !== null ? (
        <Message genre="erreur">Les revues n’ont pas pu être lues. {liste.erreur}</Message>
      ) : liste.lignes.length === 0 ? (
        <EtatVide
          icone="calendrier"
          titre="Aucune revue terminée"
          action={
            <LienBouton icone="calendrier" vers="/revue" variante="principal">
              Faire la revue
            </LienBouton>
          }
        >
          Chaque revue terminée s’enregistre ici avec sa note, ses créneaux de prospection et les
          chiffres de la semaine.
        </EtatVide>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {liste.lignes.map((revue) => (
              <CarteRevue
                key={revue.id}
                revue={revue}
                creneaux={creneaux === null ? null : (creneaux.get(revue.semaine) ?? [])}
                aujourdhui={aujourdhui}
              />
            ))}
          </ul>
          <SuiteListe
            resteALire={liste.resteALire}
            suiteEnCours={liste.suiteEnCours}
            erreurSuite={liste.erreurSuite}
            chargerSuite={liste.chargerSuite}
          />
        </>
      )}
    </Page>
  )
}
