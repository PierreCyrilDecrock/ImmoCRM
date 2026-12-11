import BarreEtapes from '../../components/BarreEtapes'
import Etiquette from '../../components/Etiquette'
import { useNotifications } from '../../components/notifications-contexte'
import { ajouterJours, formaterJourMois } from '../../lib/dates'
import { etatsEtapes } from '../../lib/etapes'
import { formaterPrix } from '../../lib/nombres'
import {
  echeancierDossier,
  LIBELLES_NATURE,
  type EcheanceVente,
  type NatureEcheance,
} from './echeancier'
import EcheancierVente from './EcheancierVente'
import {
  attentePassage,
  ETAPES_TRANSACTION,
  finRetractationAcquereur,
  lignePartiesVente,
  repereEtapeFrise,
} from './regles-transaction'
import { transactionEssai } from './transaction-essai'

type Props = { aujourdhui: string }

/**
 * La fiche de la vente de la page « Composants de l'interface » (étape G.3) : l'en-tête titré
 * par l'adresse, la frise datée (« Compromis · signé le … ») avec le bouton qui dit quand
 * (« Financement possible le … »), puis le même dossier un an plus tard, le bouton redevenu
 * bleu, et l'échéancier qui réunit étapes faites et échéances. Données fictives.
 */
export default function ExemplesVente({ aujourdhui }: Props) {
  const { notifier } = useNotifications()
  const jour = (ecart: number) => ajouterJours(aujourdhui, ecart)
  const vente = transactionEssai({
    prix_vente: 210000,
    etape: 'compromis',
    etape_le: jour(-3),
    offre_acceptee_le: jour(-20),
    compromis_le: jour(-3),
    pret_limite_le: jour(42),
    acte_prevu_le: jour(87),
  })
  const fin = finRetractationAcquereur(vente) ?? jour(7)
  const echeance = (
    id: string,
    nature: NatureEcheance,
    date: string,
    valeurs: Partial<EcheanceVente> = {},
  ): EcheanceVente => ({
    id,
    user_id: 'u',
    created_at: `${jour(-3)}T10:00:00Z`,
    updated_at: `${jour(-3)}T10:00:00Z`,
    archived_at: null,
    transaction_id: vente.id,
    nature,
    libelle: LIBELLES_NATURE[nature],
    echeance_le: date,
    faite_le: null,
    note: '',
    ...valeurs,
  })
  const echeances = [
    echeance('r', 'retractation', fin),
    echeance('d', 'depot_pret', jour(-1)),
    echeance('p', 'obtention_pret', jour(42)),
    echeance('a', 'acte', jour(87)),
  ]
  const attente = attentePassage(vente, 'financement', aujourdhui)
  const passer = () => notifier('succes', 'Passer à Financement (exemple).')
  const frise = (pour: typeof vente, jourVu: string) => {
    const enAttente = attentePassage(pour, 'financement', jourVu)
    return (
      <BarreEtapes
        etapes={etatsEtapes(ETAPES_TRANSACTION, pour.etape, false)}
        anciennete={{ ...repereEtapeFrise(pour, jourVu), alerte: false, datee: true }}
        attente={enAttente ?? undefined}
        suivante={{ libelle: 'Financement', onPasser: passer, principal: true }}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-encre-douce">
          <Etiquette genre="info">En cours</Etiquette>
        </p>
        <p className="line-clamp-2 text-titre-fiche leading-tight font-bold tracking-tight text-encre">
          12 rue de l’Exemple
        </p>
        <p className="text-base font-semibold text-encre">
          Vente à {formaterPrix(vente.prix_vente)}
        </p>
        <p className="text-sm text-encre-douce">
          {lignePartiesVente('Camille Exemple', 'Noa Fictif', null)}
        </p>
      </div>
      <div className="rounded-2xl p-4 ring-1 ring-bord">{frise(vente, aujourdhui)}</div>
      {attente !== null && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-encre-douce">
            Le {formaterJourMois(attente.possibleLe, aujourdhui)}, lendemain de la fin du délai, le
            bouton redevient bleu :
          </p>
          <div className="rounded-2xl p-4 ring-1 ring-bord">{frise(vente, attente.possibleLe)}</div>
        </div>
      )}
      <EcheancierVente
        {...echeancierDossier(vente, echeances, aujourdhui)}
        aujourdhui={aujourdhui}
        modifiable
        compromisSigne
        delaisProposes
        onOuvrir={(id) => notifier('succes', `Ouvrir l’échéance ${id} (exemple).`)}
        onAjouter={() => notifier('succes', 'Ajouter une condition suspensive (exemple).')}
      />
    </div>
  )
}
