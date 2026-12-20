import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import Message from '../../components/Message'
import { phraseChevauchement } from '../zones/contour'
import { consigneTrace, phraseRuesTouchees } from '../zones/trace'
import { LONGUEURS_MAX_ZONE } from '../zones/zones'
import type { DecompteTrace, TraceZone } from './tracer-zone'

const nombre = (n: number) => n.toLocaleString('fr-FR')

/** Un chiffre du décompte : « – » avant trois points, « … » le temps que la base réponde. */
function chiffre(valeur: number | null | undefined, avant: string): string {
  if (valeur === undefined) return '…'
  if (valeur === null) return avant
  return nombre(valeur)
}

/** Le décompte en direct : rues, biens, contacts. */
export function DecompteTraceZone({ decompte }: { decompte: DecompteTrace }) {
  const elements: { libelle: string; valeur: string }[] = [
    { libelle: 'rues', valeur: chiffre(decompte.rues, '–') },
    { libelle: 'biens', valeur: chiffre(decompte.biens, '–') },
    { libelle: 'contacts', valeur: chiffre(decompte.contacts, '–') },
  ]
  return (
    <dl className="grid grid-cols-3 gap-2 text-center" aria-live="polite">
      {elements.map((element) => (
        <div key={element.libelle} className="rounded-xl bg-creux px-2 py-2">
          <dd className="font-titre text-2xl font-extrabold text-encre tabular-nums">
            {element.valeur}
          </dd>
          <dt className="text-sm text-encre-douce">{element.libelle}</dt>
        </div>
      ))}
    </dl>
  )
}

/** Les rues touchées et les chevauchements : à lire, sans rien bloquer. */
export function DetailsTrace({ t }: { t: TraceZone }) {
  const rues = phraseRuesTouchees(t.decompte.ruesNoms)
  return (
    <>
      {rues !== null && <p className="text-sm text-encre-douce">{rues}</p>}
      {t.chevauchements.length > 0 && (
        <Message genre="info">
          <ul className="flex flex-col gap-1">
            {t.chevauchements.map((chevauchement) => (
              <li key={chevauchement.zoneId}>{phraseChevauchement(chevauchement)}</li>
            ))}
          </ul>
        </Message>
      )}
      {t.erreur !== null && <Message genre="erreur">{t.erreur}</Message>}
    </>
  )
}

/** Le champ « Nom de la zone », obligatoire. */
export function ChampNomZone({ t, autoFocus = false }: { t: TraceZone; autoFocus?: boolean }) {
  return (
    <ChampSaisie
      libelle="Nom de la zone"
      value={t.nom}
      onChange={(evenement) => t.setNom(evenement.target.value)}
      maxLength={LONGUEURS_MAX_ZONE.nom}
      autoFocus={autoFocus}
      placeholder="Par exemple : Les Brosses"
      autoComplete="off"
      onKeyDown={(evenement) => {
        if (evenement.key === 'Enter' && t.peutEnregistrer) t.enregistrer()
      }}
    />
  )
}

/**
 * Le tracé d'une zone, sur ordinateur : dans la colonne de gauche, à la place des filtres. La
 * consigne, le décompte en direct, les avertissements, le nom et les boutons (maquette
 * « Option 1 retenue »). Au téléphone et à la tablette, c'est `BarreTrace`.
 */
export default function PanneauTrace({ t }: { t: TraceZone }) {
  const titre = t.retouche === null ? 'Nouvelle zone' : 'Modifier le tracé'
  const consigne = consigneTrace(t.trace, t.retouche !== null)
  return (
    <section
      aria-label={titre}
      className="flex flex-col gap-4 rounded-2xl bg-surface p-4 shadow-xs ring-1 ring-bord"
    >
      <h2 className="font-titre text-lg font-extrabold text-encre">{titre}</h2>
      <p className="text-sm text-encre-douce" aria-live="polite">
        {consigne}
      </p>
      <DecompteTraceZone decompte={t.decompte} />
      <DetailsTrace t={t} />
      <ChampNomZone t={t} />
      <div className="flex flex-col gap-2">
        <Bouton
          pleineLargeur
          icone="succes"
          disabled={!t.peutEnregistrer || t.enregistrement}
          onClick={t.enregistrer}
        >
          {t.enregistrement
            ? 'Enregistrement…'
            : t.retouche === null
              ? 'Enregistrer la zone'
              : 'Enregistrer'}
        </Bouton>
        <div className="grid grid-cols-2 gap-2">
          <Bouton
            variante="secondaire"
            disabled={t.trace.ferme || t.trace.sommets.length < 3}
            onClick={() => t.terminer()}
          >
            Terminer
          </Bouton>
          <Bouton variante="secondaire" disabled={t.trace.sommets.length === 0} onClick={t.annuler}>
            Annuler un point
          </Bouton>
        </div>
        <Bouton variante="sobre" onClick={t.abandonner}>
          Abandonner
        </Bouton>
      </div>
      <p className="text-xs text-encre-douce">
        Clavier : Entrée termine, Retour arrière annule un point, Échap abandonne.
      </p>
    </section>
  )
}
