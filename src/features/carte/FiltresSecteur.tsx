import type { ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChoixMultiple from '../../components/ChoixMultiple'
import { TYPES_BIEN } from '../biens/biens'
import {
  ANCIENNETES_ECHANGE,
  CATEGORIES_CARTE,
  FILTRES_CARTE_VIDES,
  nombreFiltres,
  toucherCategorie,
  type AncienneteEchange,
  type CategorieCarte,
  type FiltresCarte,
} from './carte'

type Props = {
  filtres: FiltresCarte
  onChange: (filtres: FiltresCarte) => void
  /** Le nombre de biens de chaque situation, d'après les autres filtres. */
  comptes: Record<CategorieCarte, number>
  /** Les zones en liste, dans l'ordre de l'arbre. */
  zones: readonly { valeur: string; libelle: string }[]
  /** Le sélecteur des découpages INSEE (étape I.6), en tête des filtres. */
  decoupages?: ReactNode
  /** Sans le filtre « Zone » : la liste « Mes zones » du panneau fait le même geste. */
  sansZone?: boolean
}

/**
 * Les filtres de la carte du secteur (étape H.14, maquette r01) : la situation, à toucher pour
 * l'isoler, avec son nombre et sa couleur ; le type de bien ; la zone ; le dernier échange.
 * Dans la colonne de gauche sur ordinateur, dans une feuille au téléphone et à la tablette.
 */
export default function FiltresSecteur({
  filtres,
  onChange,
  comptes,
  zones,
  decoupages,
  sansZone = false,
}: Props) {
  const actifs = nombreFiltres(filtres)
  return (
    <div className="flex flex-col gap-6">
      {decoupages}
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-semibold text-encre">
          Situation <span className="font-normal text-encre-douce">(toucher pour isoler)</span>
        </legend>
        <ul className="-mx-2 flex flex-col">
          {CATEGORIES_CARTE.map((categorie) => {
            const montree =
              filtres.categories.length === 0 || filtres.categories.includes(categorie.valeur)
            return (
              <li key={categorie.valeur}>
                <button
                  type="button"
                  aria-pressed={filtres.categories.includes(categorie.valeur)}
                  onClick={() =>
                    onChange({
                      ...filtres,
                      categories: toucherCategorie(filtres.categories, categorie.valeur),
                    })
                  }
                  title={categorie.detail}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left text-base hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte ${
                    filtres.categories.includes(categorie.valeur) ? 'bg-creux font-semibold' : ''
                  } ${montree ? 'text-encre' : 'text-encre-douce'}`}
                >
                  <span
                    aria-hidden
                    className={`size-3.5 shrink-0 rounded-full ring-2 ring-carte-contour ${categorie.classe} ${montree ? '' : 'opacity-30'}`}
                  />
                  <span className="flex-1">{categorie.libelle}</span>
                  <span className="text-encre-douce tabular-nums">
                    {comptes[categorie.valeur].toLocaleString('fr-FR')}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </fieldset>
      <ChoixMultiple
        libelle="Type de bien"
        options={TYPES_BIEN}
        valeurs={filtres.types.filter((t): t is (typeof TYPES_BIEN)[number]['valeur'] =>
          TYPES_BIEN.some((o) => o.valeur === t),
        )}
        onChange={(types) => onChange({ ...filtres, types })}
        aide="Aucun choisi : tous."
      />
      {!sansZone && (
        <ChampChoix
          libelle="Zone"
          optionVide="Toutes les zones"
          options={zones}
          value={filtres.zoneId ?? ''}
          onChange={(evenement) =>
            onChange({
              ...filtres,
              zoneId: evenement.target.value === '' ? null : evenement.target.value,
            })
          }
          aide="Une zone dessinée est surlignée ; les biens hors de la zone sont estompés."
        />
      )}
      <ChampChoix
        libelle="Dernier échange"
        options={ANCIENNETES_ECHANGE}
        value={filtres.anciennete}
        onChange={(evenement) => {
          const anciennete: AncienneteEchange =
            ANCIENNETES_ECHANGE.find((a) => a.valeur === evenement.target.value)?.valeur ?? 'toutes'
          onChange({ ...filtres, anciennete })
        }}
      />
      {actifs > 0 && (
        <div>
          <Bouton variante="discret" onClick={() => onChange(FILTRES_CARTE_VIDES)}>
            Tout afficher
          </Bouton>
        </div>
      )}
    </div>
  )
}
