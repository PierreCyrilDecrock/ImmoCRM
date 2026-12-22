import Depliant from '../../components/Depliant'
import { useEffect, useId, useState } from 'react'
import BarreEnregistrement from '../../components/BarreEnregistrement'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ConfirmationDepart from '../../components/ConfirmationDepart'
import EtatChargement from '../../components/EtatChargement'
import Etiquette from '../../components/Etiquette'
import Icone from '../../components/Icone'
import Interrupteur from '../../components/Interrupteur'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import {
  AUTOMATISATIONS_PAR_DEFAUT,
  ecartAuConseil,
  nombreReglagesModifies,
  phraseBarreReglages,
  phrasePerteReglages,
  phraseRegle,
  REGLES,
  regleModifiee,
  validerAutomatisations,
  type ErreursAutomatisations,
  type IdRegle,
  type Regle,
  type ReglagesAutomatisations,
} from '../automatisations/regles'
import CarteModelesChecklists from '../checklists/CarteModelesChecklists'
import CarteRelances from '../relances/CarteRelances'
import { DELAIS_PAR_DEFAUT, nombreDelaisModifies, type DelaisRelance } from '../relances/delais'
import { enregistrerReglages, lireReglages } from '../reglages/reglages'
import { exigerSupabase } from '../../lib/supabase'

/** Les délais saisis, en texte tant qu'ils ne sont pas enregistrés. */
type Saisie = Record<string, Record<string, string>>

/** Ce qui est enregistré : les automatisations et le rythme des relances. */
type Enregistres = { automatisations: ReglagesAutomatisations; relances: DelaisRelance }

function versSaisie(reglages: ReglagesAutomatisations): Saisie {
  return Object.fromEntries(
    REGLES.map((r) => [
      r.id,
      Object.fromEntries(
        r.delais.map((d) => [d.cle, String(reglages[r.id].delais[d.cle] ?? d.defaut)]),
      ),
    ]),
  )
}

/** Les réglages à enregistrer, depuis les interrupteurs et les délais saisis. */
function depuisSaisie(actives: Record<string, boolean>, saisie: Saisie): ReglagesAutomatisations {
  return Object.fromEntries(
    REGLES.map((r) => [
      r.id,
      {
        active: actives[r.id] ?? true,
        delais: Object.fromEntries(
          r.delais.map((d) => {
            const texte = (saisie[r.id]?.[d.cle] ?? '').trim()
            return [d.cle, texte === '' ? Number.NaN : Number(texte)]
          }),
        ),
      },
    ]),
  ) as ReglagesAutomatisations
}

/**
 * Une règle sur une ligne : nom, « quand → alors », pastille « Modifié » si un délai s'écarte
 * du conseil, interrupteur à droite. Toucher la ligne déplie ce qu'elle fait en entier et ses
 * délais ; sous un délai, rien quand il vaut la valeur conseillée.
 */
function LigneRegle({
  regle,
  active,
  courante,
  delais,
  erreurs,
  ouverte,
  onBasculer,
  onActiver,
  onDelai,
}: {
  regle: Regle
  active: boolean
  courante: ReglagesAutomatisations[IdRegle]
  delais: Record<string, string>
  erreurs: Record<string, string> | undefined
  ouverte: boolean
  onBasculer: () => void
  onActiver: (active: boolean) => void
  onDelai: (cle: string, valeur: string) => void
}) {
  const id = useId()
  const modifiee = regleModifiee(regle, delais)
  const enErreur = erreurs !== undefined && Object.keys(erreurs).length > 0
  return (
    <li className="py-1">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={ouverte}
          aria-controls={id}
          onClick={onBasculer}
          className="-ml-2 flex min-h-14 min-w-0 flex-1 items-start gap-2 rounded-lg px-2 py-2 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <Icone
            nom="chevron"
            className={`mt-0.5 size-5 shrink-0 text-encre-douce transition-transform motion-reduce:transition-none ${ouverte ? 'rotate-90' : ''}`}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-base font-semibold text-encre">{regle.nom}</span>
              {enErreur ? (
                <Etiquette genre="danger">À corriger</Etiquette>
              ) : (
                modifiee && <Etiquette genre="info">Modifié</Etiquette>
              )}
            </span>
            <span className={`text-sm ${active ? 'text-encre-douce' : 'text-encre-douce/70'}`}>
              {phraseRegle(regle, courante)}
            </span>
          </span>
        </button>
        <Interrupteur libelle={`Activer ${regle.nom}`} actif={active} onChange={onActiver} />
      </div>
      <Depliant ouvert={ouverte}>
        <div id={id} className="flex flex-col gap-3 pt-1 pb-4 pl-7">
          <p className="text-sm text-encre-douce">{regle.action}</p>
          {regle.delais.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {regle.delais.map((d) => (
                <ChampSaisie
                  key={d.cle}
                  libelle={`${d.libelle} (${d.unite === 'pourcent' ? '%' : d.unite})`}
                  type="number"
                  inputMode="numeric"
                  min={d.min}
                  max={d.max}
                  step={1}
                  disabled={!active}
                  value={delais[d.cle] ?? ''}
                  onChange={(evenement) => onDelai(d.cle, evenement.target.value)}
                  erreur={erreurs?.[d.cle]}
                  aide={ecartAuConseil(d, delais[d.cle] ?? '') ?? undefined}
                />
              ))}
            </div>
          )}
          {regle.remarque !== undefined && (
            <p className="text-sm text-encre-douce">{regle.remarque}</p>
          )}
          {regle.id === 'checklist_mise_en_vente' && <CarteModelesChecklists />}
        </div>
      </Depliant>
    </li>
  )
}

/**
 * Réglages → onglet Automatisations (étape 2.6 ; une règle par ligne depuis l'étape G.5) : chaque
 * règle du moteur s'active ou se désactive d'un interrupteur, et ses délais se règlent en
 * dépliant sa ligne ; le rythme des relances suit. Dès qu'une valeur change, une barre collée
 * en bas propose d'enregistrer le tout ; quitter la page sans enregistrer demande
 * confirmation. Un changement vaut pour les prochains déclenchements.
 */
export default function OngletAutomatisations() {
  const { notifier } = useNotifications()
  const [enregistres, setEnregistres] = useState<Enregistres | null>(null)
  const [actives, setActives] = useState<Record<string, boolean>>({})
  const [saisie, setSaisie] = useState<Saisie>({})
  const [relances, setRelances] = useState<DelaisRelance>(DELAIS_PAR_DEFAUT)
  const [ouvertes, setOuvertes] = useState<ReadonlySet<IdRegle>>(new Set())
  const [erreurs, setErreurs] = useState<ErreursAutomatisations>({})
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function remplir(automatisations: ReglagesAutomatisations, delais: DelaisRelance) {
    setActives(Object.fromEntries(REGLES.map((r) => [r.id, automatisations[r.id].active])))
    setSaisie(versSaisie(automatisations))
    setRelances(delais)
    setErreurs({})
  }

  useEffect(() => {
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (resultat.ok) {
        const { automatisations, delais_relance } = resultat.donnees
        setEnregistres({ automatisations, relances: delais_relance })
        remplir(automatisations, delais_relance)
      } else setErreurLecture(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [])

  const courants = depuisSaisie(actives, saisie)
  const modifications =
    enregistres === null
      ? 0
      : nombreReglagesModifies(courants, enregistres.automatisations) +
        nombreDelaisModifies(relances, enregistres.relances)
  const barre = phraseBarreReglages(modifications)

  function basculer(id: IdRegle) {
    const suite = new Set(ouvertes)
    if (suite.has(id)) suite.delete(id)
    else suite.add(id)
    setOuvertes(suite)
  }

  async function enregistrer() {
    const trouvees = validerAutomatisations(courants)
    setErreurs(trouvees)
    const fautives = Object.keys(trouvees) as IdRegle[]
    if (fautives.length > 0) {
      // Les règles à corriger s'ouvrent : l'erreur se lit sous le champ.
      setOuvertes(new Set([...ouvertes, ...fautives]))
      notifier('erreur', 'Certains délais ne sont pas acceptés : voyez les règles « À corriger ».')
      return
    }
    setEnvoi(true)
    const resultat = await enregistrerReglages(exigerSupabase(), {
      automatisations: courants,
      delais_relance: relances,
    })
    setEnvoi(false)
    if (resultat.ok) {
      const { automatisations, delais_relance } = resultat.donnees
      setEnregistres({ automatisations, relances: delais_relance })
      remplir(automatisations, delais_relance)
      notifier('succes', 'Réglages enregistrés')
    } else {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
    }
  }

  return (
    <>
      <Message genre="info">
        Le CRM crée des tâches et des rappels, jamais un envoi sans vous ; un changement vaut pour
        les prochains déclenchements.
      </Message>
      {erreurLecture !== null ? (
        <Message genre="erreur">Les réglages n'ont pas pu être lus. {erreurLecture}</Message>
      ) : enregistres === null ? (
        <EtatChargement />
      ) : (
        <>
          <section
            aria-labelledby="titre-regles"
            className="rounded-2xl bg-surface px-4 py-2 ring-1 ring-bord md:px-5"
          >
            <h2 id="titre-regles" className="sr-only">
              Règles
            </h2>
            <ul className="divide-y divide-bord">
              {REGLES.map((r) => (
                <LigneRegle
                  key={r.id}
                  regle={r}
                  active={actives[r.id] ?? true}
                  courante={courants[r.id]}
                  delais={saisie[r.id] ?? {}}
                  erreurs={erreurs[r.id]}
                  ouverte={ouvertes.has(r.id)}
                  onBasculer={() => basculer(r.id)}
                  onActiver={(active) => setActives({ ...actives, [r.id]: active })}
                  onDelai={(cle, valeur) =>
                    setSaisie({ ...saisie, [r.id]: { ...saisie[r.id], [cle]: valeur } })
                  }
                />
              ))}
            </ul>
          </section>
          <CarteRelances delais={relances} onChange={setRelances} />
          <div>
            <Bouton
              variante="discret"
              icone="retablir"
              onClick={() => remplir(AUTOMATISATIONS_PAR_DEFAUT, DELAIS_PAR_DEFAUT)}
            >
              Revenir aux réglages conseillés
            </Bouton>
          </div>
          {barre !== null && (
            <BarreEnregistrement
              texte={barre}
              envoi={envoi}
              onAnnuler={() => remplir(enregistres.automatisations, enregistres.relances)}
              onEnregistrer={() => void enregistrer()}
            />
          )}
          <ConfirmationDepart
            actif={modifications > 0}
            explication={phrasePerteReglages(modifications)}
          />
        </>
      )}
    </>
  )
}
