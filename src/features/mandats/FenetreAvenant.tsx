import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixPropositions from '../../components/ChoixPropositions'
import ChoixSegmente from '../../components/ChoixSegmente'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { MOTIFS_PRIX } from '../../lib/propositions'
import { exigerSupabase } from '../../lib/supabase'
import { ajouterAvenant } from './mandats'
import {
  brouillonAvenant,
  LONGUEURS_MAX_MANDAT,
  NATURES_AVENANT,
  preparerAvenant,
  type BrouillonAvenant,
  type ErreursAvenant,
  type Mandat,
  type NatureAvenant,
} from './regles-mandat'

type Props = {
  mandat: Mandat
  /** La nature proposée à l'ouverture (« Baisser le prix », « Prolonger »). */
  nature: NatureAvenant
  onFermer: () => void
  onFait: () => void
}

/**
 * Ajouter un avenant signé : un nouveau prix, une nouvelle date de fin, ou autre chose. Le
 * mandat, puis le prix du bien et son historique, suivent (la base s'en charge).
 */
export default function FenetreAvenant({ mandat, nature, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonAvenant>(() =>
    brouillonAvenant(nature, mandat, aujourdhui),
  )
  const [erreurs, setErreurs] = useState<ErreursAvenant>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function changer<C extends keyof BrouillonAvenant>(champ: C, valeur: BrouillonAvenant[C]) {
    setSaisie((actuelle) => ({ ...actuelle, [champ]: valeur }))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerAvenant(saisie, mandat, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await ajouterAvenant(exigerSupabase(), preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    const { nouveau_prix: prix, nouvelle_date_fin: fin } = preparation.valeurs
    notifier(
      'succes',
      prix !== null
        ? `Avenant enregistré : le bien passe à ${formaterPrix(prix)}`
        : fin !== null
          ? `Avenant enregistré : mandat prolongé jusqu’au ${formaterDate(fin)}`
          : 'Avenant enregistré',
    )
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre="Nouvel avenant"
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="fenetre-avenant" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer l’avenant'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="fenetre-avenant"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <ChoixSegmente
          libelle="Ce que change l’avenant"
          options={NATURES_AVENANT}
          valeur={saisie.nature}
          onChange={(valeur) =>
            setSaisie({ ...brouillonAvenant(valeur, mandat, aujourdhui), details: saisie.details })
          }
        />
        <ChampSaisie
          libelle="Signé le"
          type="date"
          max={aujourdhui}
          value={saisie.dateAvenant}
          onChange={(evenement) => changer('dateAvenant', evenement.target.value)}
          erreur={erreurs.dateAvenant}
        />
        {saisie.nature === 'prix' && (
          <ChampSaisie
            libelle="Nouveau prix (€)"
            inputMode="numeric"
            autoComplete="off"
            value={saisie.nouveauPrix}
            onChange={(evenement) => changer('nouveauPrix', evenement.target.value)}
            erreur={erreurs.nouveauPrix}
            aide={`Prix actuel : ${formaterPrix(mandat.prix_vente)}. Le prix du bien et son historique suivront.`}
          />
        )}
        {saisie.nature === 'prolongation' && (
          <ChampSaisie
            libelle="Nouvelle date de fin"
            type="date"
            value={saisie.nouvelleDateFin}
            onChange={(evenement) => changer('nouvelleDateFin', evenement.target.value)}
            erreur={erreurs.nouvelleDateFin}
            aide={
              mandat.date_fin === null
                ? undefined
                : `Fin actuelle : ${formaterDate(mandat.date_fin)}.`
            }
          />
        )}
        {saisie.nature === 'prix' ? (
          <ChoixPropositions
            libelle="Motif du changement"
            mention="facultatif"
            groupes={MOTIFS_PRIX}
            valeur={{
              choix: saisie.motifPrix === null ? [] : [saisie.motifPrix],
              precision: saisie.details,
            }}
            onChange={({ choix, precision }) =>
              setSaisie({ ...saisie, motifPrix: choix[0] ?? null, details: precision })
            }
            longueurMax={LONGUEURS_MAX_MANDAT.details}
            exemple="Trois visiteurs ont cité le prix"
            erreur={erreurs.details}
          />
        ) : (
          <ChampTexteLong
            libelle={
              saisie.nature === 'autre' ? 'Ce que change l’avenant' : 'Précision (facultatif)'
            }
            rows={3}
            maxLength={LONGUEURS_MAX_MANDAT.details}
            value={saisie.details}
            onChange={(evenement) => changer('details', evenement.target.value)}
            erreur={erreurs.details}
          />
        )}
        <p className="text-sm text-encre-douce">
          Un avenant enregistré ne se modifie plus : pour revenir dessus, ajoutez-en un autre.
        </p>
      </form>
    </FenetreModale>
  )
}
