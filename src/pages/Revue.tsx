import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import ChampTexteLong from '../components/ChampTexteLong'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import { CLASSES_LIEN } from '../features/contacts/coordonnees'
import { lireObjectifs } from '../features/objectifs/objectifs'
import EtapePipelines from '../features/revue/EtapePipelines'
import EtapePlan from '../features/revue/EtapePlan'
import EtapeRetards from '../features/revue/EtapeRetards'
import {
  brouillonRevueMemorise,
  chiffresDeRevue,
  creerTacheRevue,
  enregistrerRevue,
  ETAPES_REVUE,
  LONGUEURS_REVUE,
  lireDernieresRevues,
  lireTacheRevue,
  lundiDeLaSemaine,
  memoriserBrouillonRevue,
  prochainVendredi,
  rangEtape,
  type BrouillonRevue,
  type Revue as RevueEnregistree,
} from '../features/revue/revue'
import CompteurEffort from '../features/tableau-de-bord/CompteurEffort'
import {
  lireEffort,
  objectifDeLAnnee,
  objectifsEffort,
  SANS_OBJECTIF,
  semaineCourante,
  type ObjectifsEffort,
  type SemaineEffort,
} from '../features/tableau-de-bord/effort'
import { lireHygiene, type CompteurHygiene } from '../features/tableau-de-bord/hygiene'
import VoletHygiene from '../features/tableau-de-bord/VoletHygiene'
import { cloturerTache, type Tache } from '../features/taches/taches'
import {
  dateDuJour,
  finDeSemaine,
  formaterDateCourte,
  formaterJourCourt,
  numeroSemaine,
} from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Contexte = {
  semaine: SemaineEffort | null
  objectifs: ObjectifsEffort
  /** Faux si les objectifs n'ont pas pu être lus : à ne pas confondre avec « aucun objectif ». */
  objectifsLus: boolean
  avecObjectif: boolean
  revues: RevueEnregistree[]
  tache: Tache | null
}

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; contexte: Contexte }

/**
 * La revue du vendredi (étape 3.4 ; nouvelle interface, étape H.15, maquette t03) : un
 * parcours guidé de vingt minutes, en cinq étapes. En tête, « Semaine 51 · 20 minutes », les
 * boutons de l'étape précédente et suivante, et les cinq étapes en pastilles avec leur durée.
 * 1) les chiffres de la semaine face aux objectifs ; 2) les trois pipelines, dossier par
 * dossier ; 3) les tâches en retard ; 4) l'hygiène ; 5) le plan de prospection de la semaine
 * suivante, avec ses créneaux bloqués dans l'agenda. La revue terminée est enregistrée avec sa
 * date, une note libre et les chiffres affichés (étape J.6) ; la tâche « Revue de la semaine » est faite et revient vendredi
 * prochain. La revue en cours est gardée dans le navigateur : on peut ouvrir une fiche et
 * revenir où on en était.
 */
export default function Revue() {
  const aujourdhui = dateDuJour()
  const lundi = lundiDeLaSemaine(aujourdhui)
  const { notifier } = useNotifications()
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [brouillon, setBrouillon] = useState<BrouillonRevue>(() => brouillonRevueMemorise(lundi))
  const [hygiene, setHygiene] = useState<CompteurHygiene[] | null>(null)
  const [bloques, setBloques] = useState(0)
  const [programmer, setProgrammer] = useState(true)
  const [envoi, setEnvoi] = useState(false)
  const [terminee, setTerminee] = useState<{ prochaine: string | null } | null>(null)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      lireEffort(client),
      lireObjectifs(client),
      lireDernieresRevues(client),
      lireTacheRevue(client),
    ]).then(([effort, objectifs, revues, tache]) => {
      if (!actif) return
      if (!revues.ok) {
        setLecture({ phase: 'erreur', message: revues.erreur.message })
        return
      }
      const objectif = objectifs.ok ? objectifDeLAnnee(objectifs.donnees, aujourdhui) : null
      setLecture({
        phase: 'pret',
        contexte: {
          semaine: effort.ok ? semaineCourante(effort.donnees) : null,
          objectifs: objectif === null ? SANS_OBJECTIF : objectifsEffort(objectif),
          objectifsLus: objectifs.ok,
          avecObjectif: objectif !== null,
          revues: revues.donnees,
          tache: tache.ok ? tache.donnees : null,
        },
      })
    })
    return () => {
      actif = false
    }
  }, [aujourdhui])

  // Le brouillon suit chaque changement : la revue reprend où on l'a laissée.
  useEffect(() => {
    if (terminee === null) memoriserBrouillonRevue(brouillon)
  }, [brouillon, terminee])

  // L'hygiène se relit à chaque passage sur son étape : les gestes des étapes 2 et 3 la changent.
  useEffect(() => {
    if (brouillon.etape !== 'hygiene') return
    let actif = true
    void lireHygiene(exigerSupabase(), aujourdhui).then((resultat) => {
      if (actif && resultat.ok) setHygiene(resultat.donnees.compteurs)
    })
    return () => {
      actif = false
    }
  }, [brouillon.etape, aujourdhui])

  const changer = useCallback((valeurs: Partial<BrouillonRevue>) => {
    setBrouillon((actuel) => ({ ...actuel, ...valeurs }))
  }, [])

  const marquerVu = useCallback((id: string, vu: boolean) => {
    setBrouillon((actuel) => ({
      ...actuel,
      vus: vu ? [...new Set([...actuel.vus, id])] : actuel.vus.filter((v) => v !== id),
    }))
  }, [])

  function allerA(rang: number) {
    const etape = ETAPES_REVUE[rang]
    if (etape === undefined) return
    changer({ etape: etape.valeur })
    window.scrollTo({ top: 0 })
  }

  async function terminer(contexte: Contexte) {
    setEnvoi(true)
    const client = exigerSupabase()
    // Les chiffres affichés pendant la revue se figent avec elle. L'étape Hygiène a pu être
    // passée : ses compteurs se lisent alors ici.
    let compteurs = hygiene
    if (compteurs === null) {
      const lue = await lireHygiene(client, aujourdhui)
      if (lue.ok) compteurs = lue.donnees.compteurs
    }
    const revue = await enregistrerRevue(client, {
      semaine: lundi,
      note: brouillon.note,
      plan: brouillon.plan,
      creneaux: bloques,
      chiffres: chiffresDeRevue(
        lundi,
        contexte.semaine,
        contexte.objectifsLus ? contexte.objectifs : null,
        compteurs,
      ),
    })
    if (!revue.ok) {
      setEnvoi(false)
      notifier('erreur', `La revue n’a pas pu être enregistrée. ${revue.erreur.message}`)
      return
    }
    // La tâche de la semaine est faite : la suivante revient vendredi prochain.
    let prochaine: string | null = null
    const tache = contexte.tache
    if (tache !== null && tache.echeance <= finDeSemaine(aujourdhui)) {
      const cloture = await cloturerTache(client, tache, { etat: 'faite', aujourdhui })
      if (cloture.ok) prochaine = cloture.donnees?.echeance ?? null
      else
        notifier(
          'erreur',
          `La tâche « Revue de la semaine » n’a pas pu être cochée. ${cloture.erreur.message}`,
        )
    } else if (tache !== null) {
      prochaine = tache.echeance
    } else if (programmer) {
      const creee = await creerTacheRevue(client, prochainVendredi(aujourdhui))
      if (creee.ok) prochaine = creee.donnees.echeance
      else notifier('erreur', `La revue n’a pas pu être programmée. ${creee.erreur.message}`)
    }
    setEnvoi(false)
    memoriserBrouillonRevue(null)
    setTerminee({ prochaine })
    window.scrollTo({ top: 0 })
  }

  const versPassees = (
    <LienBouton icone="horloge" vers="/revue/passees">
      Revues passées
    </LienBouton>
  )

  if (lecture.phase === 'chargement') {
    return (
      <Page titre="Revue du vendredi">
        <EtatChargement />
      </Page>
    )
  }
  if (lecture.phase === 'erreur') {
    return (
      <Page titre="Revue du vendredi">
        <Message genre="erreur">La revue n’a pas pu être préparée. {lecture.message}</Message>
      </Page>
    )
  }

  if (terminee !== null) {
    return (
      <Page titre="Revue du vendredi" actions={versPassees}>
        <EtatVide
          icone="succes"
          titre="Revue terminée"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <LienBouton icone="aujourdhui" vers="/" variante="principal">
                Retour à Aujourd’hui
              </LienBouton>
              <LienBouton icone="tableauDeBord" vers="/tableau-de-bord">
                Tableau de bord
              </LienBouton>
            </div>
          }
        >
          {/* « 25 déc. » finit déjà par un point : la phrase n'en prend pas un second. */}
          {`Enregistrée le ${formaterDateCourte(aujourdhui, aujourdhui)}${
            bloques > 0
              ? `, avec ${bloques} créneau${bloques > 1 ? 'x' : ''} de prospection dans l’agenda`
              : ''
          }`.replace(/\.?$/, '.')}
          {terminee.prochaine !== null &&
            ` Prochaine revue : ${formaterJourCourt(terminee.prochaine, aujourdhui).replace(/\.?$/, '.')}`}
        </EtatVide>
      </Page>
    )
  }

  const { contexte } = lecture
  const rang = rangEtape(brouillon.etape)
  const etape = ETAPES_REVUE[rang] ?? {
    valeur: 'chiffres',
    libelle: 'Chiffres',
    minutes: 3,
    consigne: '',
  }
  const derniere = contexte.revues[0] ?? null
  const faiteCetteSemaine = derniere !== null && derniere.semaine === lundi
  const precedente = contexte.revues.find((r) => r.semaine < lundi) ?? null

  const precedenteEtape = ETAPES_REVUE[rang - 1]
  const suivanteEtape = ETAPES_REVUE[rang + 1]

  return (
    <Page
      titre="Revue du vendredi"
      enTete={
        <EnTetePage
          titre="Revue du vendredi"
          surtitre={`Semaine ${numeroSemaine(lundi)} · 20 minutes`}
          autresActions={
            <>
              {versPassees}
              {precedenteEtape !== undefined && (
                <Bouton variante="secondaire" icone="retour" onClick={() => allerA(rang - 1)}>
                  {precedenteEtape.libelle}
                </Bouton>
              )}
            </>
          }
          action={
            suivanteEtape === undefined ? undefined : (
              <Bouton variante="principal" onClick={() => allerA(rang + 1)}>
                {suivanteEtape.libelle} ›
              </Bouton>
            )
          }
        />
      }
    >
      {faiteCetteSemaine && (
        <Message genre="info">
          Revue de cette semaine déjà terminée le{' '}
          {formaterDateCourte(derniere.terminee_le.slice(0, 10), aujourdhui).replace(/\.$/, '')}. La
          refaire met à jour sa note, son plan et ses chiffres.
        </Message>
      )}

      <nav aria-label="Étapes de la revue" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ol className="flex gap-2 md:flex-wrap">
          {ETAPES_REVUE.map((e, i) => {
            const courante = i === rang
            const passee = i < rang
            return (
              <li key={e.valeur} className="shrink-0">
                <button
                  type="button"
                  onClick={() => allerA(i)}
                  aria-current={courante ? 'step' : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte ${
                    courante
                      ? 'bg-encre text-surface'
                      : passee
                        ? 'bg-succes-doux text-succes hover:bg-creux'
                        : 'bg-surface text-encre-douce ring-1 ring-bord hover:text-encre'
                  }`}
                >
                  <span aria-hidden="true" className="tabular-nums">
                    {passee ? '✓' : i + 1}
                  </span>
                  <span>
                    {e.libelle} · {e.minutes} min
                  </span>
                  {passee && <span className="sr-only">, faite</span>}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <section aria-labelledby="etape-titre" className="flex flex-col gap-4">
        <div>
          <h2 id="etape-titre" className="text-xl font-semibold tracking-tight text-encre">
            {rang + 1}. {etape.libelle === 'Prospection' ? 'Plan de prospection' : etape.libelle}
          </h2>
          <p className="text-sm text-encre-douce">
            {etape.consigne} Environ {etape.minutes} minutes.
          </p>
        </div>

        {brouillon.etape === 'chiffres' && (
          <div className="flex flex-col gap-4">
            {contexte.semaine === null ? (
              <Message genre="erreur">Les chiffres de la semaine n’ont pas pu être lus.</Message>
            ) : (
              <CompteurEffort semaine={contexte.semaine} objectifs={contexte.objectifs} />
            )}
            {!contexte.avecObjectif && (
              <p className="text-sm text-encre-douce">
                Aucun objectif pour {aujourdhui.slice(0, 4)} : les nombres s’affichent sans
                comparaison.{' '}
                <Link to="/objectifs" className={CLASSES_LIEN}>
                  Fixer mes objectifs
                </Link>
              </p>
            )}
            {precedente !== null &&
              (precedente.note !== '' || precedente.plan_prospection !== '') && (
                <div className="flex flex-col gap-1 rounded-2xl bg-surface p-4 text-sm ring-1 ring-bord">
                  <p className="font-medium text-encre">
                    La semaine du {formaterDateCourte(precedente.semaine, aujourdhui)}, vous aviez
                    noté :
                  </p>
                  {precedente.note !== '' && (
                    <p className="whitespace-pre-line text-encre-douce">{precedente.note}</p>
                  )}
                  {precedente.plan_prospection !== '' && (
                    <p className="whitespace-pre-line text-encre-douce">
                      Plan : {precedente.plan_prospection}
                    </p>
                  )}
                  <p>
                    <Link to="/revue/passees" className={CLASSES_LIEN}>
                      Toutes les revues passées
                    </Link>
                  </p>
                </div>
              )}
            <p className="text-sm">
              <Link to="/tableau-de-bord" className={CLASSES_LIEN}>
                Voir le tableau de bord complet
              </Link>{' '}
              <span className="text-encre-douce">(transformation, revenu, sources)</span>
            </p>
          </div>
        )}

        {brouillon.etape === 'pipelines' && (
          <EtapePipelines aujourdhui={aujourdhui} vus={brouillon.vus} onVu={marquerVu} />
        )}

        {brouillon.etape === 'retards' && <EtapeRetards aujourdhui={aujourdhui} />}

        {brouillon.etape === 'hygiene' &&
          (hygiene === null ? <EtatChargement /> : <VoletHygiene compteurs={hygiene} niveau={3} />)}

        {brouillon.etape === 'plan' && (
          <>
            <EtapePlan
              aujourdhui={aujourdhui}
              lundiRevue={lundi}
              plan={brouillon.plan}
              creneaux={brouillon.creneaux}
              objectifs={contexte.objectifs}
              onPlan={(plan) => changer({ plan })}
              onCreneaux={(creneaux) => changer({ creneaux })}
              onBloques={setBloques}
            />

            <section
              aria-labelledby="fin-titre"
              className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord"
            >
              <h3 id="fin-titre" className="text-base font-semibold text-encre">
                Terminer la revue
              </h3>
              <ChampTexteLong
                libelle="Note de la semaine"
                aide="Ce qui a marché, ce qui coince, ce que vous changez. Vous la relirez vendredi prochain."
                maxLength={LONGUEURS_REVUE.note}
                rows={3}
                value={brouillon.note}
                onChange={(evenement) => changer({ note: evenement.target.value })}
              />
              {contexte.tache === null ? (
                <label className="flex min-h-11 items-center gap-3 text-base text-encre">
                  <input
                    type="checkbox"
                    className="size-5 accent-accent-texte"
                    checked={programmer}
                    onChange={(evenement) => setProgrammer(evenement.target.checked)}
                  />
                  Me rappeler la revue chaque vendredi
                </label>
              ) : (
                <p className="text-sm text-encre-douce">
                  La tâche « Revue de la semaine » du{' '}
                  {formaterJourCourt(contexte.tache.echeance, aujourdhui)} sera
                  {contexte.tache.echeance <= finDeSemaine(aujourdhui)
                    ? ' cochée, et reviendra vendredi prochain.'
                    : ' gardée.'}
                </p>
              )}
              {brouillon.creneaux.length > 0 && (
                <p className="text-sm font-medium text-alerte">
                  Des créneaux saisis ne sont pas encore bloqués : appuyez sur « Bloquer » plus haut
                  pour les mettre dans l’agenda.
                </p>
              )}
              <div>
                <Bouton
                  variante="principal"
                  icone="succes"
                  disabled={envoi}
                  onClick={() => void terminer(contexte)}
                >
                  {envoi ? 'Enregistrement…' : 'Terminer la revue'}
                </Bouton>
              </div>
            </section>
          </>
        )}
      </section>

      <div className="flex items-center justify-between gap-3 border-t border-bord pt-4">
        {rang > 0 ? (
          <Bouton variante="secondaire" icone="retour" onClick={() => allerA(rang - 1)}>
            {ETAPES_REVUE[rang - 1]?.libelle}
          </Bouton>
        ) : (
          <span />
        )}
        {rang < ETAPES_REVUE.length - 1 && (
          <Bouton variante="principal" onClick={() => allerA(rang + 1)}>
            Suivant : {ETAPES_REVUE[rang + 1]?.libelle}
          </Bouton>
        )}
      </div>
    </Page>
  )
}
