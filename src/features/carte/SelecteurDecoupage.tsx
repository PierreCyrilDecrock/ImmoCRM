import Bouton from '../../components/Bouton'
import ChoixSegmente from '../../components/ChoixSegmente'
import type { EtatCouche } from './chargement-decoupages'
import { DECOUPAGES, type ChoixDecoupage, type Decoupage } from './decoupages'

type Props = {
  valeur: ChoixDecoupage
  /** Les couches dont le fichier existe (Quartiers manque quand aucune source n'a été choisie). */
  couches: readonly Decoupage[]
  etat: EtatCouche
  onChange: (valeur: ChoixDecoupage) => void
  onReessayer: () => void
}

/**
 * Le sélecteur « Découpages INSEE » de la carte (étape I.6) : Aucune, Communes, Quartiers ou
 * IRIS. Les limites ne sont qu'un fond de carte, jamais à toucher ; le choix est gardé sur
 * l'appareil. Le fichier d'une couche se charge quand on la choisit.
 */
export default function SelecteurDecoupage({
  valeur,
  couches,
  etat,
  onChange,
  onReessayer,
}: Props) {
  const options = [
    { valeur: 'aucune' as const, libelle: 'Aucune' },
    ...DECOUPAGES.filter((d) => couches.includes(d.valeur)),
  ]
  return (
    <div className="flex flex-col gap-2">
      <p id="titre-decoupages" className="text-sm font-semibold text-encre">
        Découpages INSEE
      </p>
      <ChoixSegmente
        libelle="Découpages INSEE"
        options={options}
        valeur={valeur}
        onChange={onChange}
      />
      {etat.phase === 'chargement' && (
        <p className="text-sm text-encre-douce" role="status">
          Chargement des limites…
        </p>
      )}
      {etat.phase === 'erreur' && (
        <div className="flex flex-col items-start gap-1" role="alert">
          <p className="text-sm text-encre">
            Les limites n’ont pas pu être chargées. Le reste de la carte fonctionne.
          </p>
          <Bouton variante="discret" onClick={onReessayer}>
            Réessayer
          </Bouton>
        </div>
      )}
      {couches.length > 0 && !couches.includes('quartiers') && (
        <p className="text-sm text-encre-douce">Aucun découpage en quartiers n’est disponible.</p>
      )}
    </div>
  )
}
