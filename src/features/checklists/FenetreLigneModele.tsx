import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import { ajouterLigneModele, modifierLigneModele, retirerLigneModele } from './checklists'
import {
  brouillonLigneModele,
  CONDITIONS_PIECE,
  DELAI_MAX_JOURS,
  estConditionPiece,
  LONGUEURS_MAX_CHECKLIST,
  preparerLigneModele,
  type BrouillonLigneModele,
  type ErreursLigneModele,
  type LigneModele,
  type NomModele,
} from './regles-checklist'

type Props = {
  modele: NomModele
  /** La ligne à modifier ; `null` : nouvelle ligne, placée au rang `rang`. */
  ligne: LigneModele | null
  rang: number
  onFermer: () => void
  onFait: () => void
}

/**
 * Une ligne d'un modèle de checklist (Réglages) : son nom, une précision, et selon le modèle
 * le délai proposé après la signature du mandat (mise en vente) ou les ventes concernées
 * (pièces). Une ligne de contrôle (annonce, diffusion) se renomme mais ne se retire pas.
 */
export default function FenetreLigneModele({ modele, ligne, rang, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const [saisie, setSaisie] = useState<BrouillonLigneModele>(() => brouillonLigneModele(ligne))
  const [erreurs, setErreurs] = useState<ErreursLigneModele>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const nouvelle = ligne === null
  const miseEnVente = modele === 'mise_en_vente'

  const changer = <C extends keyof BrouillonLigneModele>(cle: C, valeur: BrouillonLigneModele[C]) =>
    setSaisie((avant) => ({ ...avant, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const prepare = preparerLigneModele(saisie, modele)
    if (!prepare.ok) {
      setErreurs(prepare.erreurs)
      return
    }
    setErreurs({})
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat = nouvelle
      ? await ajouterLigneModele(client, modele, rang, prepare.valeurs)
      : await modifierLigneModele(client, ligne.id, prepare.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', nouvelle ? 'Ligne ajoutée au modèle' : 'Ligne du modèle enregistrée')
    onFait()
  }

  async function retirer() {
    if (ligne === null) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await retirerLigneModele(exigerSupabase(), ligne.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`Le retrait a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Ligne retirée du modèle')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={nouvelle ? 'Nouvelle ligne du modèle' : 'Ligne du modèle'}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="ligne-modele" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="ligne-modele"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {ligne?.controle === 'annonce' && (
          <p className="text-sm text-encre-douce">
            Contrôle obligatoire : cette ligne ne se coche que si le prix, les honoraires et qui les
            paie, le DPE, le GES et votre statut d’agent commercial sont renseignés.
          </p>
        )}
        {ligne?.controle === 'diffusion' && (
          <p className="text-sm text-encre-douce">
            Contrôle obligatoire : cette ligne ne se coche pas pendant le délai de rétractation d’un
            mandat signé hors établissement, sauf demande expresse du vendeur.
          </p>
        )}
        <ChampSaisie
          libelle="Ligne"
          value={saisie.libelle}
          maxLength={LONGUEURS_MAX_CHECKLIST.libelle}
          onChange={(evenement) => changer('libelle', evenement.target.value)}
          erreur={erreurs.libelle}
          autoFocus={nouvelle}
        />
        <ChampSaisie
          libelle="Précision (facultatif)"
          value={saisie.detail}
          maxLength={LONGUEURS_MAX_CHECKLIST.detail}
          onChange={(evenement) => changer('detail', evenement.target.value)}
          erreur={erreurs.detail}
        />
        {miseEnVente ? (
          <ChampSaisie
            libelle="Délai après la signature, en jours"
            aide="Donne une date et une tâche à chaque nouveau mandat. Vide : ni date ni tâche."
            inputMode="numeric"
            value={saisie.delai}
            maxLength={String(DELAI_MAX_JOURS).length}
            onChange={(evenement) => changer('delai', evenement.target.value)}
            erreur={erreurs.delai}
          />
        ) : (
          <>
            <ChampChoix
              libelle="Pour quelles ventes"
              options={CONDITIONS_PIECE}
              value={saisie.condition}
              onChange={(evenement) => {
                const valeur = evenement.target.value
                if (estConditionPiece(valeur)) changer('condition', valeur)
              }}
            />
            <label className="flex min-h-11 items-center gap-3 text-base text-encre">
              <input
                type="checkbox"
                className="size-5 accent-accent-texte"
                checked={saisie.vigilance}
                onChange={(evenement) => changer('vigilance', evenement.target.checked)}
              />
              Pièce d’identité d’une partie (vigilance contre le blanchiment)
            </label>
          </>
        )}
        {ligne !== null && ligne.controle === null && (
          <div>
            <Bouton
              variante="sobre"
              icone="supprimer"
              disabled={envoi}
              onClick={() => void retirer()}
            >
              Retirer du modèle
            </Bouton>
          </div>
        )}
      </form>
    </FenetreModale>
  )
}
