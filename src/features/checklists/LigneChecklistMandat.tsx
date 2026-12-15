import Icone from '../../components/Icone'
import LienBouton from '../../components/LienBouton'
import { formaterDate } from '../../lib/dates'
import { LIEN_MENTION_AGENT } from '../reglages/reglages'
import CaseTache from '../taches/CaseTache'
import type { DelaiLigne, LigneChecklist } from './regles-checklist'

type Props = {
  ligne: Pick<LigneChecklist, 'libelle' | 'detail' | 'note' | 'faite_le' | 'echeance_le'>
  /** Le délai relatif à droite (`delaiLigne`) ; `null` pour une ligne faite ou sans date. */
  delai: DelaiLigne | null
  /** « Fait le 12 décembre 2026 », pour une ligne faite (lu, et en info-bulle). */
  phraseFaite: string | null
  /**
   * « Fait le 14 déc. », à droite d'une ligne faite, en vert (maquette b07, étape H.11) ;
   * `null` : la phrase entière sous le libellé, comme avant.
   */
  faiteLe?: string | null
  /** Pourquoi la ligne ne peut pas encore être cochée (`blocageLigne`). */
  raison: string | null
  /** Il manque la mention d'agent commercial : « L'ajouter » ouvre Réglages sur le champ. */
  ajouterMention: boolean
  modifiable: boolean
  occupee: boolean
  onBasculer: () => void
  onOuvrir: () => void
}

const TON_DELAI: Record<DelaiLigne['ton'], string> = {
  normal: 'text-encre-douce',
  alerte: 'text-alerte',
  danger: 'text-danger',
}

/**
 * Une ligne de la checklist de mise en vente (revue de design n° 3, proposition 13) : la case
 * ronde des tâches (règle 5 : la ligne est aussi une tâche), le libellé, le délai relatif à
 * droite (« dans 3 j », ambre sous 7 jours, rouge dépassé ; la date exacte en info-bulle), et
 * sous le libellé ce qui empêche encore de la cocher, avec « L'ajouter » quand il manque la
 * mention d'agent commercial. Toucher le libellé ouvre la ligne (date, note).
 */
export default function LigneChecklistMandat({
  ligne,
  delai,
  phraseFaite,
  faiteLe = null,
  raison,
  ajouterMention,
  modifiable,
  occupee,
  onBasculer,
  onOuvrir,
}: Props) {
  const faite = ligne.faite_le !== null
  return (
    <li className="flex items-start gap-1 px-2">
      <CaseTache
        titre={ligne.libelle}
        faite={faite}
        occupee={occupee}
        desactivee={!modifiable}
        onCocher={onBasculer}
      />
      <div className="flex min-w-0 flex-1 flex-col pb-1">
        <button
          type="button"
          disabled={!modifiable}
          onClick={onOuvrir}
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 py-1.5 text-left enabled:hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              className={`block text-base break-words ${faite ? 'text-encre-douce' : 'text-encre'}`}
            >
              {ligne.libelle}
            </span>
            {phraseFaite !== null && faiteLe === null && (
              <span className="block text-sm text-encre-douce">{phraseFaite}</span>
            )}
            {ligne.detail !== '' && !faite && (
              <span className="block text-sm text-encre-douce">{ligne.detail}</span>
            )}
            {ligne.note !== '' && (
              <span className="block text-sm break-words text-encre-douce">{ligne.note}</span>
            )}
          </span>
          {faiteLe !== null && (
            <span
              title={phraseFaite ?? undefined}
              className="shrink-0 text-sm font-medium whitespace-nowrap text-succes"
            >
              {faiteLe}
            </span>
          )}
          {delai !== null && (
            <span
              title={
                ligne.echeance_le === null
                  ? undefined
                  : `Avant le ${formaterDate(ligne.echeance_le)}`
              }
              className={`shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums ${TON_DELAI[delai.ton]}`}
            >
              {delai.texte}
              {ligne.echeance_le !== null && (
                <span className="sr-only">, avant le {formaterDate(ligne.echeance_le)}</span>
              )}
            </span>
          )}
        </button>
        {raison !== null && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
            <p className="flex min-w-0 flex-1 basis-56 items-start gap-1 text-sm text-alerte">
              <Icone nom="alerte" className="mt-0.5 size-4 shrink-0" />
              <span>{raison}</span>
            </p>
            {ajouterMention && (
              <LienBouton
                icone="reglages"
                variante="discret"
                vers={LIEN_MENTION_AGENT}
                aria-label="Ajouter la mention de votre statut d’agent commercial, dans Réglages"
              >
                L’ajouter
              </LienBouton>
            )}
          </div>
        )}
      </div>
    </li>
  )
}
