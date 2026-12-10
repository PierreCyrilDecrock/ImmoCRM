import { useEffect, useState, type FormEvent } from 'react'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampSaisie from '../components/ChampSaisie'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  AUTOMATISATIONS_PAR_DEFAUT,
  libelleDuree,
  memesAutomatisations,
  REGLES,
  validerAutomatisations,
  type ErreursAutomatisations,
  type Regle,
  type ReglagesAutomatisations,
} from '../features/automatisations/regles'
import CarteRelances from '../features/relances/CarteRelances'
import { enregistrerReglages, lireReglages } from '../features/reglages/reglages'
import { exigerSupabase } from '../lib/supabase'

const LIBELLES_EFFET: Record<Regle['effet'], string> = {
  taches: 'Crée des tâches',
  proposition: 'Propose, vous validez',
  alertes: 'Alerte',
  liste: 'Liste de revue',
}

/** Les délais saisis, en texte tant qu'ils ne sont pas enregistrés. */
type Saisie = Record<string, Record<string, string>>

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

function CarteRegle({
  regle,
  active,
  delais,
  erreurs,
  onActiver,
  onDelai,
}: {
  regle: Regle
  active: boolean
  delais: Record<string, string>
  erreurs: Record<string, string> | undefined
  onActiver: (active: boolean) => void
  onDelai: (cle: string, valeur: string) => void
}) {
  return (
    <Carte>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-encre">{regle.nom}</h2>
            <span className="mt-1 flex flex-wrap gap-1.5">
              <Etiquette genre={active ? 'succes' : 'neutre'}>
                {active ? 'Active' : 'Désactivée'}
              </Etiquette>
              <Etiquette>{LIBELLES_EFFET[regle.effet]}</Etiquette>
            </span>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-base font-medium text-encre">
            <input
              type="checkbox"
              className="size-5 accent-accent"
              checked={active}
              onChange={(evenement) => onActiver(evenement.target.checked)}
            />
            Activer
          </label>
        </div>
        <dl className="flex flex-col gap-1 text-sm">
          <div>
            <dt className="inline font-semibold text-encre">Quand : </dt>
            <dd className="inline text-encre-douce">{regle.declencheur}</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-encre">Alors : </dt>
            <dd className="inline text-encre-douce">{regle.action}</dd>
          </div>
        </dl>
        {regle.delais.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {regle.delais.map((d) => {
              const valeur = Number(delais[d.cle])
              const lisible = Number.isInteger(valeur) && valeur >= 0
              return (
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
                  aide={
                    lisible
                      ? `Conseillé : ${libelleDuree(d.defaut, d.unite)}. Actuel : ${libelleDuree(valeur, d.unite)}.`
                      : `Conseillé : ${libelleDuree(d.defaut, d.unite)}.`
                  }
                />
              )
            })}
          </div>
        )}
        {regle.remarque !== undefined && (
          <p className="text-sm text-encre-douce">{regle.remarque}</p>
        )}
      </div>
    </Carte>
  )
}

/**
 * Réglages → Automatisations : chaque règle du moteur peut être activée, désactivée et ses
 * délais ajustés. Un changement vaut pour les prochains déclenchements ; les tâches déjà
 * créées restent telles quelles.
 */
export default function Automatisations() {
  const { notifier } = useNotifications()
  const [enregistres, setEnregistres] = useState<ReglagesAutomatisations | null>(null)
  const [actives, setActives] = useState<Record<string, boolean>>({})
  const [saisie, setSaisie] = useState<Saisie>({})
  const [erreurs, setErreurs] = useState<ErreursAutomatisations>({})
  const [erreurLecture, setErreurLecture] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function remplir(reglages: ReglagesAutomatisations) {
    setActives(Object.fromEntries(REGLES.map((r) => [r.id, reglages[r.id].active])))
    setSaisie(versSaisie(reglages))
    setErreurs({})
  }

  useEffect(() => {
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (!actif) return
      if (resultat.ok) {
        setEnregistres(resultat.donnees.automatisations)
        remplir(resultat.donnees.automatisations)
      } else setErreurLecture(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [])

  const courants = depuisSaisie(actives, saisie)
  const modifie = enregistres !== null && !memesAutomatisations(courants, enregistres)

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const trouvees = validerAutomatisations(courants)
    setErreurs(trouvees)
    if (Object.keys(trouvees).length > 0) {
      notifier('erreur', 'Certains délais ne sont pas acceptés : voyez les règles en rouge.')
      return
    }
    setEnvoi(true)
    const resultat = await enregistrerReglages(exigerSupabase(), { automatisations: courants })
    setEnvoi(false)
    if (resultat.ok) {
      setEnregistres(resultat.donnees.automatisations)
      remplir(resultat.donnees.automatisations)
      notifier('succes', 'Automatisations enregistrées')
    } else {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
    }
  }

  return (
    <Page titre="Automatisations" retour={{ vers: '/plus/reglages', libelle: 'Réglages' }}>
      <Message genre="info">
        Le CRM crée des tâches et des rappels ; il n’envoie jamais rien sans vous. Chaque tâche
        créée automatiquement porte le nom de la règle qui l’a créée, et un même événement ne crée
        jamais deux fois la même tâche. Un changement vaut pour les prochains déclenchements.
      </Message>
      {erreurLecture !== null ? (
        <Message genre="erreur">Les réglages n'ont pas pu être lus. {erreurLecture}</Message>
      ) : enregistres === null ? (
        <EtatChargement />
      ) : (
        <form className="flex flex-col gap-4" onSubmit={(evenement) => void enregistrer(evenement)}>
          {REGLES.map((r) => (
            <CarteRegle
              key={r.id}
              regle={r}
              active={actives[r.id] ?? true}
              delais={saisie[r.id] ?? {}}
              erreurs={erreurs[r.id]}
              onActiver={(active) => setActives({ ...actives, [r.id]: active })}
              onDelai={(cle, valeur) =>
                setSaisie({ ...saisie, [r.id]: { ...saisie[r.id], [cle]: valeur } })
              }
            />
          ))}
          <div className="flex flex-col gap-2 md:flex-row">
            <Bouton
              type="submit"
              variante={modifie ? 'principal' : 'secondaire'}
              pleineLargeur
              disabled={envoi}
            >
              {envoi ? 'Enregistrement…' : 'Enregistrer les automatisations'}
            </Bouton>
            <Bouton variante="discret" onClick={() => remplir(AUTOMATISATIONS_PAR_DEFAUT)}>
              Revenir aux réglages conseillés
            </Bouton>
          </div>
        </form>
      )}
      <CarteRelances />
    </Page>
  )
}
