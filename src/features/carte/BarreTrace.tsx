import Bouton from '../../components/Bouton'
import FenetreModale from '../../components/FenetreModale'
import { consigneTactile, consigneTrace } from '../zones/trace'
import { ChampNomZone, DecompteTraceZone, DetailsTrace } from './PanneauTrace'
import type { TraceZone } from './tracer-zone'

const nombre = (n: number | null | undefined, vide: string) =>
  n === undefined ? '…' : n === null ? vide : n.toLocaleString('fr-FR')

/**
 * Le tracé d'une zone au téléphone et à la tablette : une consigne en haut de la carte, et en
 * bas, dans le cadre de la carte (au-dessus de la barre de navigation), un bandeau de
 * décompte sur une ligne et une barre d'outils aux boutons de 44 px (Annuler un point,
 * Terminer, Abandonner). « Terminer » ouvre la feuille du nom, qui garde « Enregistrer la
 * zone » au-dessus du clavier. La page ne défile pas : la carte occupe l'écran.
 */
export default function BarreTrace({
  t,
  feuille,
  onFeuille,
}: {
  t: TraceZone
  feuille: boolean
  onFeuille: (ouverte: boolean) => void
}) {
  const titre = t.titre
  const { decompte } = t
  const pose = t.trace.sommets.length
  return (
    <>
      <p
        className="pointer-events-none absolute top-3 left-3 z-[900] max-w-[calc(100%-10rem)] rounded-xl bg-surface/95 px-3 py-2 text-sm font-medium text-encre shadow-md ring-1 ring-bord"
        aria-live="polite"
      >
        {consigneTactile(consigneTrace(t.trace, t.retouche !== null))}
      </p>

      {/* « data-masque-plus » : le « + » flottant s'efface tant que cette barre est là. */}
      <div
        data-masque-plus
        className="absolute inset-x-0 bottom-0 z-[900] flex flex-col gap-2 bg-surface/95 p-2 shadow-[0_-2px_8px_rgb(0_0_0/0.15)] ring-1 ring-bord"
      >
        <button
          type="button"
          onClick={() => onFeuille(true)}
          aria-haspopup="dialog"
          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm text-encre hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <span className="font-semibold tabular-nums">
            {nombre(decompte.rues, '–')} rues · {nombre(decompte.biens, '–')} biens ·{' '}
            {nombre(decompte.contacts, '–')} contacts
          </span>
          {t.chevauchements.length > 0 && (
            <span className="text-encre-douce">
              Chevauche{' '}
              {t.chevauchements.length === 1 ? '1 zone' : `${t.chevauchements.length} zones`}
            </span>
          )}
        </button>
        {t.erreur !== null && (
          <p role="alert" className="px-3 text-sm font-medium text-danger">
            {t.erreur}
          </p>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Bouton variante="secondaire" disabled={pose === 0} onClick={t.annuler}>
            Annuler un point
          </Bouton>
          {t.trace.ferme ? (
            <Bouton onClick={() => onFeuille(true)}>Enregistrer</Bouton>
          ) : (
            <Bouton
              disabled={pose < 3}
              onClick={() => {
                if (t.terminer()) onFeuille(true)
              }}
            >
              Terminer
            </Bouton>
          )}
          <Bouton variante="sobre" onClick={t.abandonner}>
            Abandonner
          </Bouton>
        </div>
      </div>

      <FenetreModale
        ouverte={feuille}
        titre={titre}
        onFermer={() => onFeuille(false)}
        feuille
        suitClavier
        pied={
          <div className="flex w-full flex-col gap-2">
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
            <Bouton pleineLargeur variante="sobre" onClick={() => onFeuille(false)}>
              Retoucher le tracé
            </Bouton>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <DecompteTraceZone decompte={decompte} />
          <DetailsTrace t={t} />
          <ChampNomZone t={t} />
        </div>
      </FenetreModale>
    </>
  )
}
