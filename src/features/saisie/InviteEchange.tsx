import Icone from '../../components/Icone'
import Pastille from '../../components/Pastille'
import type { TypeActivite } from '../activites/activites'
import { nomComplet, type Contact } from '../contacts/contacts'
import { TYPES_ECHANGE } from './echange'

type Props = {
  /** La personne de la fiche : « Consigner un échange avec Camille… ». */
  contact: Contact | null
  /** Vrai quand une saisie non enregistrée attend sur cet appareil. */
  brouillon: boolean
  /** Ouvre la fenêtre, avec le type touché s'il y en a un. */
  onOuvrir: (type?: TypeActivite) => void
}

/** Les types proposés d'un toucher sous le champ, les plus fréquents. */
const TYPES_RAPIDES: readonly TypeActivite[] = ['appel', 'rendez_vous', 'visite', 'sms', 'note']

/**
 * En tête de l'onglet Activité d'une fiche (étape H.4, maquette c03) : un champ d'une ligne,
 * « Consigner un échange avec Camille… », et les types les plus fréquents en pastilles. Le
 * toucher ouvre la fenêtre en trois étapes (le type déjà choisi pour une pastille).
 */
export default function InviteEchange({ contact, brouillon, onOuvrir }: Props) {
  const prenom = contact === null ? null : contact.prenom.trim() || nomComplet(contact)
  const invite = prenom === null ? 'Consigner un échange…' : `Consigner un échange avec ${prenom}…`
  return (
    <section aria-label="Consigner un échange" className="flex flex-col gap-2">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => onOuvrir()}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-surface px-4 text-left text-base text-encre-douce ring-1 ring-bord-fort/40 ring-inset hover:bg-creux focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte"
      >
        <Icone nom="journal" className="size-5 shrink-0 text-accent-texte" />
        <span className="min-w-0 flex-1 truncate">{invite}</span>
        {brouillon && (
          <span className="shrink-0 text-sm font-medium text-accent-texte">
            Brouillon à reprendre
          </span>
        )}
      </button>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Consigner directement">
        {TYPES_RAPIDES.map((type) => {
          const option = TYPES_ECHANGE.find((candidat) => candidat.valeur === type)
          if (option === undefined) return null
          return (
            <Pastille key={type} choisie={false} onClick={() => onOuvrir(type)}>
              <Icone nom={option.icone} className="size-4" />
              {option.libelle}
            </Pastille>
          )
        })}
      </div>
    </section>
  )
}
