import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import Page from '../components/Page'
import SuiteListe from '../components/SuiteListe'
import {
  libelleCreneauxRevue,
  lirePageRevues,
  lundiDeLaSemaine,
  periodeRevue,
  TAILLE_PAGE_REVUES,
  type Revue,
} from '../features/revue/revue'
import { dateDuJour, formaterJourSemaine } from '../lib/dates'
import { useListePaginee, type LecteurPage } from '../lib/liste-paginee'
import { accorder } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

const lirePage: LecteurPage<Revue> = (_cle, debut, compter, taille) =>
  lirePageRevues(exigerSupabase(), debut, compter, taille)

/** Une revue terminée : sa semaine, le jour où elle a été faite, sa note, son plan, ses créneaux. */
function CarteRevue({ revue, aujourdhui }: { revue: Revue; aujourdhui: string }) {
  const { titre, periode } = periodeRevue(revue.semaine, aujourdhui)
  const cetteSemaine = revue.semaine === lundiDeLaSemaine(aujourdhui)
  const termineeLe = formaterJourSemaine(dateDuJour(new Date(revue.terminee_le)), aujourdhui)
  return (
    <li>
      <article className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5">
        <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-encre">
            {titre}{' '}
            {cetteSemaine && (
              <span className="ml-1 text-sm font-medium text-accent-fort">cette semaine</span>
            )}
          </h2>
          <p className="text-sm text-encre-douce">
            {periode}
            {termineeLe !== '' && ` · faite le ${termineeLe}`}
          </p>
        </header>
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium text-encre">Note de la semaine</h3>
          {revue.note !== '' ? (
            <p className="text-base whitespace-pre-line text-encre">{revue.note}</p>
          ) : (
            <p className="text-sm text-encre-douce">Pas de note.</p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium text-encre">Plan de prospection</h3>
          {revue.plan_prospection !== '' ? (
            <p className="text-base whitespace-pre-line text-encre">{revue.plan_prospection}</p>
          ) : (
            <p className="text-sm text-encre-douce">Pas de plan écrit.</p>
          )}
          <p className="text-sm text-encre-douce">{libelleCreneauxRevue(revue.creneaux)}</p>
        </div>
      </article>
    </li>
  )
}

/**
 * Les revues du vendredi déjà terminées, la plus récente d'abord, lues page par page : la
 * semaine, le jour de la revue, la note, le plan de prospection et les créneaux bloqués.
 */
export default function RevuesPassees() {
  const aujourdhui = dateDuJour()
  const liste = useListePaginee('revues', lirePage, TAILLE_PAGE_REVUES)

  return (
    <Page titre="Revues passées" retour={{ vers: '/plus/revue', libelle: 'Revue du vendredi' }}>
      {liste.chargement ? (
        <EtatChargement />
      ) : liste.erreur !== null ? (
        <Message genre="erreur">Les revues n’ont pas pu être lues. {liste.erreur}</Message>
      ) : liste.lignes.length === 0 ? (
        <EtatVide
          icone="calendrier"
          titre="Aucune revue terminée"
          action={
            <LienBouton icone="calendrier" vers="/plus/revue" variante="principal">
              Faire la revue
            </LienBouton>
          }
        >
          Chaque revue terminée s’enregistre ici avec sa note et son plan de prospection.
        </EtatVide>
      ) : (
        <>
          {liste.total !== null && (
            <p className="text-sm text-encre-douce">
              {accorder(liste.total, 'revue terminée', 'revues terminées')}, la plus récente
              d’abord.
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {liste.lignes.map((revue) => (
              <CarteRevue key={revue.id} revue={revue} aujourdhui={aujourdhui} />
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
