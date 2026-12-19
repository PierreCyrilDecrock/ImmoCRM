import { useCallback, useEffect, useId, useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import {
  ajouterJours,
  formaterDuree,
  formaterHeure,
  formaterJourCourt,
  heureDeFin,
} from '../../lib/dates'
import { creer } from '../../lib/donnees'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import type { Tache } from '../taches/taches'
import type { ObjectifsEffort } from '../tableau-de-bord/effort'
import {
  DUREES_CRENEAU,
  LONGUEURS_REVUE,
  lireCreneauxBloques,
  minutesBloquees,
  nouveauCreneau,
  semaineSuivante,
  tacheDeCreneau,
  TYPES_CRENEAU,
  verifierCreneaux,
  type Creneau,
  type ErreurCreneau,
  type TypeCreneau,
} from './revue'

type Props = {
  aujourdhui: string
  /** Lundi de la semaine passée en revue. */
  lundiRevue: string
  plan: string
  creneaux: readonly Creneau[]
  objectifs: ObjectifsEffort
  onPlan: (plan: string) => void
  onCreneaux: (creneaux: Creneau[]) => void
  /** Prévient du nombre de créneaux bloqués sur la semaine suivante, à chaque relecture. */
  onBloques: (nombre: number) => void
}

/** Les objectifs d'effort de la semaine, en une phrase : « 50 appels, 30 portes… ». */
function phraseObjectifs(objectifs: ObjectifsEffort): string | null {
  const morceaux = [
    objectifs.appels === null ? null : accorder(objectifs.appels, 'appel'),
    objectifs.portes === null ? null : accorder(objectifs.portes, 'porte'),
    objectifs.contacts === null
      ? null
      : accorder(objectifs.contacts, 'nouveau contact', 'nouveaux contacts'),
    objectifs.estimations === null ? null : accorder(objectifs.estimations, 'estimation'),
  ].filter((m): m is string => m !== null)
  return morceaux.length === 0 ? null : morceaux.join(', ')
}

/**
 * Étape 5 de la revue : le plan de prospection de la semaine suivante. Un texte libre (zones,
 * cibles), puis des créneaux bloqués dans l'agenda comme des rendez-vous : chaque créneau
 * devient une tâche « Prospection » avec une heure et une durée, qui apparaît dans les tâches
 * de la semaine et dans l'agenda synchronisé.
 */
export default function EtapePlan({
  aujourdhui,
  lundiRevue,
  plan,
  creneaux,
  objectifs,
  onPlan,
  onCreneaux,
  onBloques,
}: Props) {
  const { notifier } = useNotifications()
  const id = useId()
  const semaine = semaineSuivante(aujourdhui)
  const [bloques, setBloques] = useState<Tache[] | null>(null)
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [erreurs, setErreurs] = useState<ErreurCreneau[]>([])
  const [envoi, setEnvoi] = useState(false)
  const objectifsTexte = phraseObjectifs(objectifs)
  const jours = Array.from({ length: 7 }, (_, rang) => ajouterJours(semaine.debut, rang))

  const relire = useCallback(() => {
    void lireCreneauxBloques(exigerSupabase(), semaine).then((resultat) => {
      if (resultat.ok) {
        setBloques(resultat.donnees)
        setErreurLecture(null)
        onBloques(resultat.donnees.length)
      } else {
        setErreurLecture(resultat.erreur.message)
      }
    })
    // La semaine se résume à son lundi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semaine.debut, onBloques])

  useEffect(relire, [relire])

  function changer(cle: string, valeurs: Partial<Creneau>) {
    onCreneaux(creneaux.map((c) => (c.cle === cle ? { ...c, ...valeurs } : c)))
    setErreurs([])
  }

  function ajouter() {
    const cle = `${Date.now()}-${creneaux.length}`
    onCreneaux([...creneaux, nouveauCreneau(creneaux, aujourdhui, cle)])
  }

  async function bloquer() {
    const verification = verifierCreneaux(creneaux, aujourdhui)
    setErreurs(verification)
    if (verification.length > 0) return
    setEnvoi(true)
    const client = exigerSupabase()
    const restants: Creneau[] = []
    for (const creneau of creneaux) {
      const resultat = await creer(client, 'taches', tacheDeCreneau(creneau, lundiRevue))
      if (!resultat.ok) restants.push(creneau)
    }
    setEnvoi(false)
    const crees = creneaux.length - restants.length
    onCreneaux(restants)
    if (crees > 0) {
      notifier(
        'succes',
        `${accorder(crees, 'créneau bloqué', 'créneaux bloqués')} dans l’agenda de la semaine prochaine.`,
      )
    }
    if (restants.length > 0) {
      notifier(
        'erreur',
        `${accorder(restants.length, 'créneau n’a', 'créneaux n’ont')} pas pu être enregistré${restants.length > 1 ? 's' : ''}. Réessayez.`,
      )
    }
    relire()
  }

  return (
    <div className="flex flex-col gap-4">
      <ChampTexteLong
        libelle="Plan de prospection de la semaine prochaine"
        aide={
          objectifsTexte === null
            ? 'Où, qui, combien : les rues à faire, les annonces à piger, les anciens clients à rappeler.'
            : `Vos objectifs de la semaine : ${objectifsTexte}. Où, qui, combien ?`
        }
        maxLength={LONGUEURS_REVUE.plan}
        rows={3}
        value={plan}
        onChange={(evenement) => onPlan(evenement.target.value)}
      />

      <section aria-labelledby={`${id}-creneaux`} className="flex flex-col gap-3">
        <div>
          <h3 id={`${id}-creneaux`} className="text-base font-semibold text-encre">
            Créneaux de prospection
          </h3>
          <p className="text-sm text-encre-douce">
            Le temps de prospection se bloque comme un rendez-vous client, sinon il disparaît.
            Semaine du {formaterJourCourt(semaine.debut, aujourdhui)} au{' '}
            {formaterJourCourt(semaine.fin, aujourdhui).replace(/\.?$/, '.')}
          </p>
        </div>

        {erreurLecture !== null && (
          <Message genre="erreur">
            Les créneaux déjà bloqués n’ont pas pu être lus. {erreurLecture}
          </Message>
        )}
        {bloques !== null && bloques.length > 0 && (
          <div className="flex flex-col gap-1 rounded-2xl bg-succes-doux p-3 text-sm text-succes">
            <p className="font-medium">
              Déjà dans l’agenda : {accorder(bloques.length, 'créneau', 'créneaux')},{' '}
              {formaterDuree(bloques.reduce((t, b) => t + (b.duree ?? 0), 0))}
            </p>
            <ul className="flex flex-col gap-0.5">
              {bloques.map((b) => (
                <li key={b.id}>
                  {formaterJourCourt(b.echeance, aujourdhui)}, {formaterHeure(b.heure)}
                  {b.heure !== null && b.duree !== null && heureDeFin(b.heure, b.duree) !== null
                    ? ` à ${formaterHeure(heureDeFin(b.heure, b.duree))}`
                    : ''}{' '}
                  · {b.titre.replace(/^Prospection : /, '')}
                </li>
              ))}
            </ul>
          </div>
        )}

        {creneaux.length > 0 && (
          <ul className="flex flex-col gap-3">
            {creneaux.map((creneau, rang) => {
              const erreur = erreurs.find((e) => e.cle === creneau.cle)
              return (
                <li
                  key={creneau.cle}
                  className="flex flex-col gap-3 rounded-2xl bg-surface p-3 ring-1 ring-bord md:p-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <ChampChoix
                      libelle="Prospection"
                      options={TYPES_CRENEAU}
                      value={creneau.type}
                      onChange={(e) =>
                        changer(creneau.cle, { type: e.target.value as TypeCreneau })
                      }
                    />
                    <ChampChoix
                      libelle="Jour"
                      options={jours.map((jour) => ({
                        valeur: jour,
                        libelle: formaterJourCourt(jour, aujourdhui),
                      }))}
                      value={creneau.jour}
                      onChange={(e) => changer(creneau.cle, { jour: e.target.value })}
                    />
                    <ChampSaisie
                      libelle="Heure"
                      type="time"
                      value={creneau.heure}
                      onChange={(e) => changer(creneau.cle, { heure: e.target.value })}
                    />
                    <ChampChoix
                      libelle="Durée"
                      options={DUREES_CRENEAU.map((d) => ({
                        valeur: String(d),
                        libelle: formaterDuree(d),
                      }))}
                      value={String(creneau.duree)}
                      onChange={(e) => changer(creneau.cle, { duree: Number(e.target.value) })}
                    />
                  </div>
                  {erreur !== undefined && (
                    <p className="text-sm font-medium text-danger">{erreur.message}</p>
                  )}
                  <div>
                    <Bouton
                      variante="discret"
                      icone="supprimer"
                      onClick={() => onCreneaux(creneaux.filter((c) => c.cle !== creneau.cle))}
                    >
                      Retirer le créneau {rang + 1}
                    </Bouton>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex flex-wrap gap-2">
          <Bouton variante="secondaire" icone="ajouter" onClick={ajouter} disabled={envoi}>
            Ajouter un créneau
          </Bouton>
          {creneaux.length > 0 && (
            <Bouton
              variante="principal"
              icone="calendrier"
              onClick={() => void bloquer()}
              disabled={envoi}
            >
              {envoi
                ? 'Enregistrement…'
                : `Bloquer ${accorder(creneaux.length, 'créneau', 'créneaux')} (${formaterDuree(minutesBloquees(creneaux))})`}
            </Bouton>
          )}
        </div>
      </section>
    </div>
  )
}
