import { useEffect, useRef, useState, type FormEvent } from 'react'
import Bouton from '../components/Bouton'
import ChampSaisie from '../components/ChampSaisie'
import ChampTexteLong from '../components/ChampTexteLong'
import ChoixSegmente from '../components/ChoixSegmente'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import FenetreModale from '../components/FenetreModale'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  creerModeleMessage,
  lireModelesMessages,
  lireSignature,
  modifierModeleMessage,
  retablirModeleMessage,
  retirerModeleMessage,
} from '../features/messages/messages'
import {
  brouillonModele,
  CANAUX_MESSAGE,
  contexteExemple,
  GROUPES_VARIABLES,
  libelleCanal,
  LONGUEURS_MAX_MODELE,
  remplir,
  trierModeles,
  validerModele,
  valeursVariables,
  VARIABLES,
  type BrouillonModele,
  type ErreursModele,
  type ModeleMessage,
} from '../features/messages/modeles'
import { dateDuJour } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; modeles: ModeleMessage[]; signature: string }

/** Le modèle ouvert : un modèle existant, ou `null` pour un nouveau. */
type Ouvert = { modele: ModeleMessage | null }

/** La première ligne du texte, pour la liste. */
function extrait(texte: string): string {
  return texte.split('\n').find((ligne) => ligne.trim() !== '') ?? ''
}

function FenetreModele({
  modele,
  signature,
  onFermer,
  onEnregistre,
}: {
  modele: ModeleMessage | null
  signature: string
  onFermer: () => void
  /**
   * Le modèle après l'enregistrement, le rétablissement ou le retrait ; `rester` : la fenêtre
   * reste ouverte (texte conseillé rétabli, à relire).
   */
  onEnregistre: (modele: ModeleMessage, message: string, rester?: boolean) => void
}) {
  const [brouillon, setBrouillon] = useState<BrouillonModele>(() => brouillonModele(modele))
  const [erreurs, setErreurs] = useState<ErreursModele>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [retrait, setRetrait] = useState(false)
  const zoneTexte = useRef<HTMLDivElement>(null)
  const aujourdhui = dateDuJour()
  const valeurs = valeursVariables(contexteExemple(signature, aujourdhui), aujourdhui)
  const apercuObjet = remplir(brouillon.objet === '' ? brouillon.nom : brouillon.objet, valeurs)
  const apercu = remplir(brouillon.texte, valeurs)

  function changer(valeurs: Partial<BrouillonModele>) {
    setBrouillon((actuel) => ({ ...actuel, ...valeurs }))
  }

  /** Insère la variable à l'endroit du curseur dans le texte. */
  function inserer(nom: string) {
    const champ = zoneTexte.current?.querySelector('textarea') ?? null
    const morceau = `{${nom}}`
    const debut = champ?.selectionStart ?? brouillon.texte.length
    const fin = champ?.selectionEnd ?? debut
    changer({ texte: brouillon.texte.slice(0, debut) + morceau + brouillon.texte.slice(fin) })
    window.setTimeout(() => {
      if (champ === null) return
      champ.focus()
      champ.setSelectionRange(debut + morceau.length, debut + morceau.length)
    })
  }

  async function executer(action: () => Promise<void>) {
    setEnvoi(true)
    setEchec(null)
    await action()
    setEnvoi(false)
  }

  function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const trouvees = validerModele(brouillon)
    setErreurs(trouvees)
    if (Object.keys(trouvees).length > 0) return
    void executer(async () => {
      const client = exigerSupabase()
      const resultat =
        modele === null
          ? await creerModeleMessage(client, brouillon)
          : await modifierModeleMessage(client, modele.id, brouillon)
      if (!resultat.ok) setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      else onEnregistre(resultat.donnees, modele === null ? 'Modèle ajouté' : 'Modèle enregistré')
    })
  }

  function retablir() {
    if (modele === null) return
    void executer(async () => {
      const resultat = await retablirModeleMessage(exigerSupabase(), modele.id)
      if (!resultat.ok)
        setEchec(`Le retour au texte conseillé a échoué. ${resultat.erreur.message}`)
      else {
        setBrouillon(brouillonModele(resultat.donnees))
        onEnregistre(resultat.donnees, 'Texte conseillé rétabli', true)
      }
    })
  }

  function retirer() {
    if (modele === null) return
    void executer(async () => {
      const resultat = await retirerModeleMessage(exigerSupabase(), modele.id)
      if (!resultat.ok) setEchec(`Le retrait a échoué. ${resultat.erreur.message}`)
      else onEnregistre(resultat.donnees, 'Modèle retiré : il n’est plus proposé')
    })
  }

  return (
    <FenetreModale
      ouverte
      titre={modele === null ? 'Nouveau modèle' : modele.nom}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="formulaire-modele" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Fermer
          </Bouton>
        </>
      }
    >
      <form
        id="formulaire-modele"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={enregistrer}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <ChampSaisie
          libelle="Nom du modèle"
          autoFocus={modele === null}
          maxLength={LONGUEURS_MAX_MODELE.nom}
          value={brouillon.nom}
          onChange={(evenement) => changer({ nom: evenement.target.value })}
          erreur={erreurs.nom}
        />
        <ChoixSegmente
          libelle="Envoyé par"
          options={CANAUX_MESSAGE}
          valeur={brouillon.canal}
          onChange={(canal) => changer({ canal })}
        />
        {brouillon.canal === 'courriel' && (
          <ChampSaisie
            libelle="Objet"
            aide="Vide : le nom du modèle."
            maxLength={LONGUEURS_MAX_MODELE.objet}
            value={brouillon.objet}
            onChange={(evenement) => changer({ objet: evenement.target.value })}
            erreur={erreurs.objet}
          />
        )}
        <div ref={zoneTexte}>
          <ChampTexteLong
            libelle="Texte"
            aide="Les variables entre accolades se remplissent avec les données de la fiche."
            rows={8}
            maxLength={LONGUEURS_MAX_MODELE.texte}
            value={brouillon.texte}
            onChange={(evenement) => changer({ texte: evenement.target.value })}
            erreur={erreurs.texte}
          />
        </div>
        <details className="group rounded-lg bg-creux p-3">
          <summary className="cursor-pointer text-sm font-semibold text-encre">
            Insérer une variable
          </summary>
          <div className="mt-2 flex flex-col gap-3">
            {GROUPES_VARIABLES.map((groupe) => (
              <div key={groupe.valeur}>
                <h3 className="text-sm text-encre-douce">
                  {groupe.libelle}
                  {groupe.valeur === 'suivi' && ' (compte rendu au vendeur seulement)'}
                </h3>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {VARIABLES.filter((v) => v.groupe === groupe.valeur).map((v) => (
                    <button
                      key={v.nom}
                      type="button"
                      title={`Exemple : ${v.exemple}`}
                      className="min-h-9 rounded-full bg-surface px-3 text-sm text-encre ring-1 ring-bord hover:bg-accent-doux focus-visible:outline-2 focus-visible:outline-accent"
                      onClick={() => inserer(v.nom)}
                    >
                      {`{${v.nom}}`}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>
        <label className="flex min-h-11 items-start gap-3 text-base text-encre">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-accent"
            checked={brouillon.prospection}
            onChange={(evenement) => changer({ prospection: evenement.target.checked })}
          />
          <span>
            Message de prospection
            <span className="block text-sm text-encre-douce">
              Jamais proposé à un contact qui a refusé le démarchage.
            </span>
          </span>
        </label>

        <section aria-label="Aperçu" className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-encre-douce">Aperçu, avec un contact fictif</h3>
          <div className="rounded-lg bg-surface p-3 text-sm break-words whitespace-pre-wrap text-encre ring-1 ring-bord">
            {brouillon.canal === 'courriel' && (
              <p className="mb-2 font-semibold">Objet : {apercuObjet.texte}</p>
            )}
            {apercu.texte === '' ? (
              <span className="text-encre-douce">Le texte apparaîtra ici.</span>
            ) : (
              apercu.texte
            )}
          </div>
          <p className="text-sm text-encre-douce">
            {libelleCanal(brouillon.canal)} · {apercu.texte.length} caractères
            {brouillon.canal === 'sms' && apercu.texte.length > 160 && ' (plusieurs SMS)'}
          </p>
        </section>
      </form>

      {modele !== null && (
        <div className="mt-6 flex flex-col gap-2 border-t border-bord pt-4 md:flex-row">
          {modele.usage !== null && (
            <Bouton variante="secondaire" icone="retablir" disabled={envoi} onClick={retablir}>
              Revenir au texte conseillé
            </Bouton>
          )}
          {retrait ? (
            <>
              <Bouton variante="danger" disabled={envoi} onClick={retirer}>
                Confirmer le retrait
              </Bouton>
              <Bouton variante="secondaire" onClick={() => setRetrait(false)}>
                Garder le modèle
              </Bouton>
            </>
          ) : (
            <Bouton variante="secondaire" icone="archiver" onClick={() => setRetrait(true)}>
              Retirer le modèle…
            </Bouton>
          )}
        </div>
      )}
    </FenetreModale>
  )
}

/**
 * Réglages → Modèles de messages (étape 2.8) : créer, modifier et retirer les modèles, avec un
 * aperçu rempli sur un contact fictif. Les modèles de départ reviennent à leur texte conseillé
 * d'un geste.
 */
export default function ModelesMessages() {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [ouvert, setOuvert] = useState<Ouvert | null>(null)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireModelesMessages(client), lireSignature(client)]).then(
      ([modeles, signature]) => {
        if (!actif) return
        setEtat(
          modeles.ok
            ? { phase: 'pret', modeles: trierModeles(modeles.donnees), signature }
            : { phase: 'erreur', message: modeles.erreur.message },
        )
      },
    )
    return () => {
      actif = false
    }
  }, [])

  function remplacer(modele: ModeleMessage, message: string, rester = false) {
    setEtat((actuel) => {
      if (actuel.phase !== 'pret') return actuel
      const autres = actuel.modeles.filter((m) => m.id !== modele.id)
      return {
        ...actuel,
        modeles: trierModeles(modele.archived_at === null ? [...autres, modele] : autres),
      }
    })
    notifier('succes', message)
    setOuvert(rester ? { modele } : null)
  }

  return (
    <Page
      titre="Modèles de messages"
      retour={{ vers: '/plus/reglages', libelle: 'Réglages' }}
      actions={
        <Bouton icone="ajouter" onClick={() => setOuvert({ modele: null })}>
          Nouveau modèle
        </Bouton>
      }
    >
      <Message genre="info">
        Un message part d’un modèle rempli avec les données de la fiche ; vous le relisez, puis
        l’envoyez depuis l’application de SMS ou de messagerie de votre téléphone. Le CRM n’envoie
        jamais rien lui-même.
      </Message>
      {etat.phase === 'chargement' && <EtatChargement />}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">Les modèles n'ont pas pu être lus. {etat.message}</Message>
      )}
      {etat.phase === 'pret' &&
        (etat.modeles.length === 0 ? (
          <Message genre="info">
            Aucun modèle : touchez « Nouveau modèle » pour en créer un.
          </Message>
        ) : (
          <Liste>
            {etat.modeles.map((modele) => (
              <LigneListe
                key={modele.id}
                icone={modele.canal === 'courriel' ? 'courriel' : 'sms'}
                titre={modele.nom}
                detail={extrait(modele.texte)}
                finDetail={
                  modele.prospection ? <Etiquette genre="alerte">Prospection</Etiquette> : undefined
                }
                onAction={() => setOuvert({ modele })}
              />
            ))}
          </Liste>
        ))}
      {ouvert !== null && etat.phase === 'pret' && (
        <FenetreModele
          key={ouvert.modele?.id ?? 'nouveau'}
          modele={ouvert.modele}
          signature={etat.signature}
          onFermer={() => setOuvert(null)}
          onEnregistre={remplacer}
        />
      )}
    </Page>
  )
}
