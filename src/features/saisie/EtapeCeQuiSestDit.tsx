import Bouton from '../../components/Bouton'
import ChampTexteLong from '../../components/ChampTexteLong'
import Pastille from '../../components/Pastille'
import ChampsCompteRenduVisite from '../activites/ChampsCompteRenduVisite'
import {
  inviteCompteRendu,
  LONGUEUR_MAX_COMPTE_RENDU,
  RESULTATS_APPEL,
} from '../activites/activites'
import { REACTIONS } from '../acquereurs/biens-proposes'
import type { Tache } from '../taches/taches'
import {
  libelleTexte,
  reactionPossible,
  reactionRetenue,
  resumeEtape1,
  texteTacheClose,
  type BrouillonEchange,
  type ErreursEchange,
  type OptionLien,
} from './echange'
import GroupePastilles from './GroupePastilles'

type Props = {
  brouillon: BrouillonEchange
  lien: OptionLien
  aujourdhui: string
  /** La tâche que l'échange peut clore, cochée ou non. */
  candidate: Tache | null
  /** La tâche qui sera close (`null` si la case est décochée). */
  close: Tache | null
  erreurs: ErreursEchange
  onChange: (suivant: Partial<BrouillonEchange>) => void
  /** Revient à l'étape 1 (« Modifier » du résumé). */
  onModifier: () => void
}

/**
 * Étape 2 · Ce qui s'est dit (maquettes s02 et s03) : le résumé de l'étape 1, le résultat
 * d'un appel, le texte (à dicter avec le micro du clavier) et la case « Marquer comme faite »
 * quand une relance du jour ou en retard correspond. Pour une visite : l'intérêt, les points
 * positifs et négatifs, la suite envisagée, la réaction au bien dans la sélection du projet
 * d'achat, et une note libre.
 */
export default function EtapeCeQuiSestDit({
  brouillon,
  lien,
  aujourdhui,
  candidate,
  close,
  erreurs,
  onChange,
  onModifier,
}: Props) {
  const visite = brouillon.type === 'visite'
  const texte = (
    <ChampTexteLong
      libelle={libelleTexte(brouillon.type, brouillon.contact)}
      rows={visite ? 2 : 4}
      maxLength={LONGUEUR_MAX_COMPTE_RENDU}
      placeholder={visite ? 'Impressions, objections…' : inviteCompteRendu(brouillon.type)}
      value={brouillon.compteRendu}
      onChange={(evenement) => onChange({ compteRendu: evenement.target.value })}
      aide={visite ? undefined : 'Astuce : dictez avec le micro du clavier.'}
      erreur={erreurs.compteRendu}
      {...(visite ? {} : { 'data-autofocus': true })}
    />
  )

  return (
    <>
      <p className="flex flex-wrap items-center gap-x-2 rounded-xl bg-creux px-3 py-2 text-sm text-encre">
        <span className="min-w-0">{resumeEtape1(brouillon, lien, aujourdhui)}</span>
        <Bouton variante="discret" onClick={onModifier}>
          Modifier
        </Bouton>
      </p>

      {brouillon.type === 'appel' && (
        <GroupePastilles legende="Résultat de l’appel">
          {RESULTATS_APPEL.map((option) => (
            <Pastille
              key={option.valeur}
              choisie={brouillon.resultat === option.valeur}
              onClick={() =>
                onChange({ resultat: brouillon.resultat === option.valeur ? '' : option.valeur })
              }
            >
              {option.libelle}
            </Pastille>
          ))}
        </GroupePastilles>
      )}

      {visite && (
        <div data-autofocus className="contents">
          <ChampsCompteRenduVisite
            valeur={brouillon.visite}
            onChange={(saisie) => onChange({ visite: saisie })}
          />
        </div>
      )}
      {reactionPossible(close, brouillon.type) && (
        <div className="flex flex-col gap-1">
          <GroupePastilles legende="Réaction au bien, dans la sélection">
            {[{ valeur: 'inchangee' as const, libelle: 'Inchangée' }, ...REACTIONS].map(
              (option) => (
                <Pastille
                  key={option.valeur}
                  choisie={reactionRetenue(brouillon) === option.valeur}
                  onClick={() => onChange({ reactionBien: option.valeur })}
                >
                  {option.libelle}
                </Pastille>
              ),
            )}
          </GroupePastilles>
          <p className="text-sm text-encre-douce">
            {brouillon.reactionBien === null
              ? 'Proposée d’après la suite envisagée et l’intérêt. '
              : ''}
            {reactionRetenue(brouillon) === 'refuse'
              ? 'Les points négatifs deviennent la raison du refus.'
              : ''}
          </p>
        </div>
      )}

      {texte}

      {candidate !== null && (
        <label className="flex min-h-11 items-start gap-3 rounded-xl bg-creux px-3 py-2.5">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-accent-texte"
            checked={close !== null}
            onChange={(evenement) =>
              onChange({ relanceGardee: evenement.target.checked ? null : candidate.id })
            }
          />
          <span className="text-sm text-encre">
            Marquer comme faite {candidate.categorie === 'relance' ? 'la relance ' : ''}
            {texteTacheClose(candidate, aujourdhui)}
          </span>
        </label>
      )}
    </>
  )
}
