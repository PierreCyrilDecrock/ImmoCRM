import type { ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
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
  /** Le nombre de biens de chaque type (clé : la valeur du type), d'après les autres filtres. */
  comptesTypes: Record<string, number>
  /** Les zones en liste, dans l'ordre de l'arbre. */
  zones: readonly { valeur: string; libelle: string }[]
  /** Sans le filtre « Zone » : la liste « Mes zones » du panneau fait le même geste. */
  sansZone?: boolean
}

/** Une puce de filtre : contour et teinte d'accent quand elle est choisie (maquette). */
function Puce({
  choisie,
  onClick,
  titre,
  children,
}: {
  choisie: boolean
  onClick: () => void
  titre?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={choisie}
      onClick={onClick}
      title={titre}
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-accent-texte pointer-coarse:min-h-11 ${
        choisie
          ? 'puce-entree border-accent-texte bg-accent-doux text-accent-fort'
          : 'border-bord bg-surface text-encre hover:bg-creux'
      }`}
    >
      {children}
    </button>
  )
}

function Nombre({ valeur }: { valeur: number }) {
  return <span className="text-xs tabular-nums opacity-70">{valeur.toLocaleString('fr-FR')}</span>
}

/**
 * Les filtres de la carte du secteur (étape H.14, maquette r01, puces de la maquette « Carte du
 * secteur en deux onglets ») : deux sous-filtres, la situation (avec sa couleur) et le type de
 * bien, chacun avec son nombre de biens ; puis le dernier échange. Dans la colonne de gauche sur
 * ordinateur, dans une feuille au téléphone et à la tablette.
 */
export default function FiltresSecteur({
  filtres,
  onChange,
  comptes,
  comptesTypes,
  zones,
  sansZone = false,
}: Props) {
  const actifs = nombreFiltres(filtres)
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-xs font-semibold text-encre">Situation</legend>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES_CARTE.map((categorie) => {
            const choisie = filtres.categories.includes(categorie.valeur)
            const montree = filtres.categories.length === 0 || choisie
            return (
              <Puce
                key={categorie.valeur}
                choisie={choisie}
                titre={categorie.detail}
                onClick={() =>
                  onChange({
                    ...filtres,
                    categories: toucherCategorie(filtres.categories, categorie.valeur),
                  })
                }
              >
                <span
                  aria-hidden
                  className={`size-2.5 shrink-0 rounded-full ${categorie.classe} ${montree ? '' : 'opacity-30'}`}
                />
                {categorie.libelle}
                <Nombre valeur={comptes[categorie.valeur]} />
              </Puce>
            )
          })}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-xs font-semibold text-encre">Type de bien</legend>
        <div className="flex flex-wrap gap-1.5">
          {TYPES_BIEN.map((type) => {
            const choisie = filtres.types.includes(type.valeur)
            return (
              <Puce
                key={type.valeur}
                choisie={choisie}
                onClick={() =>
                  onChange({
                    ...filtres,
                    types: choisie
                      ? filtres.types.filter((t) => t !== type.valeur)
                      : [...filtres.types, type.valeur],
                  })
                }
              >
                {type.libelle}
                <Nombre valeur={comptesTypes[type.valeur] ?? 0} />
              </Puce>
            )
          })}
        </div>
      </fieldset>
      <p className="text-xs text-encre-douce">Aucune puce choisie : tous les biens.</p>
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
