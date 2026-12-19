import { useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { formaterJourCourt } from '../../lib/dates'
import { nomComplet, TEMPERATURES } from '../contacts/contacts'
import type { SuitePrevue } from '../relances/boucle'
import type { DelaisRelance } from '../relances/delais'
import { LONGUEURS_MAX_TACHE, type Tache } from '../taches/taches'
import {
  dateDuDelai,
  DELAIS_ECHANGE,
  libelleDelaiEchange,
  origineProposition,
  prochaineEffective,
  prochaineProposee,
  recapitulatif,
  temperatureRetenue,
  texteDejaPrevu,
  type BrouillonEchange,
  type ErreursEchange,
  type OptionLien,
} from './echange'
import GroupePastilles from './GroupePastilles'
import { prochaineAffichee, type BrouillonProchaine } from './prochaine-action'

type Props = {
  brouillon: BrouillonEchange
  lien: OptionLien
  close: Tache | null
  /** Ce qui reste prévu pour la personne après l'enregistrement. */
  suite: SuitePrevue | null
  /** Faux tant que les tâches de la personne ne sont pas lues. */
  tachesLues: boolean
  aujourdhui: string
  delais: DelaisRelance
  erreurs: ErreursEchange
  onChange: (suivant: Partial<BrouillonEchange>) => void
}

/**
 * Étape 3 · Et ensuite (maquette s04) : la prochaine action proposée selon la température
 * (le lendemain d'une visite), les délais en pastilles, « Modifier » (titre, heure, motif),
 * « Déjà prévu » et « Ajouter une relance quand même », « Ne rien prévoir (à confirmer) »,
 * la température modifiable, puis le récapitulatif « Ce qui sera enregistré ».
 */
export default function EtapeEtEnsuite({
  brouillon,
  lien,
  close,
  suite,
  tachesLues,
  aujourdhui,
  delais,
  erreurs,
  onChange,
}: Props) {
  const [detail, setDetail] = useState(false)
  const [autreDate, setAutreDate] = useState(false)
  const contact = brouillon.contact
  const prochaine = prochaineEffective(brouillon.prochaine, suite)
  const proposee = prochaineProposee(brouillon, aujourdhui, delais)
  const affichee = prochaineAffichee(prochaine, proposee)
  const changerProchaine = (valeurs: Partial<BrouillonProchaine>) =>
    onChange({ prochaine: { ...prochaine, ...valeurs } })
  const recap = recapitulatif(brouillon, { lien, close, suite, aujourdhui, delais })
  const delaiChoisi = DELAIS_ECHANGE.find(
    (code) => dateDuDelai(aujourdhui, code) === affichee.echeance,
  )
  const deplie = detail || erreurs.titre !== undefined || erreurs.heureProchaine !== undefined
  const calendrier = autreDate || erreurs.echeance !== undefined

  const recapitulatifBloc = (
    <section
      aria-label="Ce qui sera enregistré"
      className="flex flex-col gap-1 rounded-xl bg-creux px-4 py-3"
    >
      <h3 className="text-xs font-semibold tracking-wide text-encre-douce uppercase">
        Ce qui sera enregistré
      </h3>
      {recap.map((ligne) => (
        <p key={ligne} className="text-sm text-encre">
          {ligne}
        </p>
      ))}
    </section>
  )

  if (contact === null) {
    return (
      <>
        <p className="text-sm text-encre-douce" data-autofocus tabIndex={-1}>
          Sans contact, rien n’est prévu ensuite. Une tâche s’ajoute depuis l’onglet Tâches du bien.
        </p>
        {recapitulatifBloc}
      </>
    )
  }
  if (!tachesLues) {
    return <p className="text-sm text-encre-douce">Lecture des tâches de {nomComplet(contact)}…</p>
  }

  const prenom = contact.prenom.trim() || nomComplet(contact)
  const temperature = temperatureRetenue(brouillon)

  return (
    <>
      {prochaine.mode === 'aucune' ? (
        <div role="alert" className="flex flex-col gap-2 rounded-2xl bg-alerte-doux p-3">
          <p className="text-base font-semibold text-encre">Aucune prochaine action ?</p>
          <p className="text-sm text-encre">
            {nomComplet(contact)} n’aura plus rien de prévu : la fiche rejoindra les contacts « sans
            prochaine action » d’Aujourd’hui jusqu’à une nouvelle tâche.
          </p>
          <div className="-ml-2 self-start">
            <Bouton
              variante="discret"
              data-autofocus
              onClick={() => changerProchaine({ mode: 'planifier' })}
            >
              Prévoir une relance
            </Bouton>
          </div>
        </div>
      ) : prochaine.mode === 'deja_prevue' && suite !== null ? (
        <div className="flex flex-col gap-2 rounded-xl bg-accent-doux px-4 py-3 text-sm text-encre">
          <p>
            Déjà prévu pour {prenom} : <strong>{texteDejaPrevu(suite, aujourdhui)}</strong>
            {suite.regle === undefined ? '' : ` (règle « ${suite.regle} »)`}. Rien de plus ne sera
            ajouté.
          </p>
          <div className="-ml-2 self-start">
            <Bouton
              variante="discret"
              icone="ajouter"
              data-autofocus
              onClick={() => changerProchaine({ mode: 'planifier' })}
            >
              Ajouter une relance quand même
            </Bouton>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-encre">Prochaine action proposée</p>
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-accent-doux px-4 py-3 ring-2 ring-accent-texte">
              <div className="min-w-0 flex-1 max-sm:basis-full">
                <p className="text-base font-semibold break-words text-encre">{affichee.titre}</p>
                <p className="text-sm text-encre-douce">
                  {brouillon.motif.trim() === '' ? '' : `Motif : ${brouillon.motif.trim()} · `}
                  {prochaine.echeance === null
                    ? origineProposition(brouillon, aujourdhui, delais)
                    : 'date choisie'}
                </p>
              </div>
              <p className="font-semibold text-encre first-letter:uppercase max-sm:flex-1">
                {formaterJourCourt(affichee.echeance, aujourdhui)}
              </p>
              <Bouton
                variante="secondaire"
                aria-expanded={deplie}
                data-autofocus
                onClick={() => setDetail(!deplie)}
              >
                Modifier
              </Bouton>
            </div>
          </div>
          {deplie && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr]">
              <ChampSaisie
                libelle="À faire"
                maxLength={LONGUEURS_MAX_TACHE.titre}
                value={affichee.titre}
                onChange={(evenement) => changerProchaine({ titre: evenement.target.value })}
                erreur={erreurs.titre}
              />
              <ChampSaisie
                libelle="Heure (facultatif)"
                type="time"
                value={brouillon.heureProchaine}
                onChange={(evenement) => onChange({ heureProchaine: evenement.target.value })}
                erreur={erreurs.heureProchaine}
              />
              <div className="md:col-span-2">
                <ChampSaisie
                  libelle="Motif (facultatif)"
                  maxLength={LONGUEURS_MAX_TACHE.motif}
                  placeholder="Pourquoi rappeler, ce qu’il faut avoir en tête"
                  value={brouillon.motif}
                  onChange={(evenement) => onChange({ motif: evenement.target.value })}
                />
              </div>
            </div>
          )}
          <GroupePastilles
            legende="Changer le délai"
            complement={
              calendrier && (
                <ChampSaisie
                  libelle="Autre date"
                  type="date"
                  min={aujourdhui}
                  value={affichee.echeance}
                  onChange={(evenement) => changerProchaine({ echeance: evenement.target.value })}
                  erreur={erreurs.echeance}
                />
              )
            }
          >
            {DELAIS_ECHANGE.map((code) => (
              <Pastille
                key={code}
                choisie={delaiChoisi === code && !calendrier}
                onClick={() => {
                  setAutreDate(false)
                  changerProchaine({ echeance: dateDuDelai(aujourdhui, code) })
                }}
              >
                {libelleDelaiEchange(code)}
              </Pastille>
            ))}
            <Pastille deplie={calendrier} onClick={() => setAutreDate(!calendrier)}>
              Autre date…
            </Pastille>
          </GroupePastilles>
          {suite !== null && (
            <p className="text-sm text-encre-douce">
              Déjà prévu pour {prenom} : {texteDejaPrevu(suite, aujourdhui)}.{' '}
              <button
                type="button"
                className="min-h-11 font-medium text-accent-texte underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
                onClick={() => changerProchaine({ mode: 'deja_prevue' })}
              >
                Ne rien ajouter
              </button>
            </p>
          )}
          {suite === null && (
            <div className="-ml-2 self-start">
              <Bouton variante="discret" onClick={() => changerProchaine({ mode: 'aucune' })}>
                Ne rien prévoir (à confirmer)
              </Bouton>
            </div>
          )}
        </>
      )}

      <GroupePastilles legende={`Température de ${prenom}`}>
        {TEMPERATURES.map((option) => (
          <Pastille
            key={option.valeur}
            choisie={temperature === option.valeur}
            onClick={() =>
              // Une autre température : la date proposée suit son rythme.
              onChange({
                temperature: option.valeur,
                prochaine: { ...prochaine, echeance: null },
              })
            }
          >
            {option.libelle}
          </Pastille>
        ))}
      </GroupePastilles>

      {erreurs.titre !== undefined && prochaine.mode !== 'planifier' && (
        <Message genre="erreur">{erreurs.titre}</Message>
      )}
      {recapitulatifBloc}
    </>
  )
}
