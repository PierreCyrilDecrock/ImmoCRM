import { useId } from 'react'
import Icone from './Icone'

type Option<V extends string> = { valeur: V; libelle: string }

type Props<V extends string> = {
  /** Le nom du filtre, écrit devant la valeur (« Rôle : tous ») et lu par les lecteurs d'écran. */
  libelle: string
  options: readonly Option<V>[]
  valeur: V | ''
  onChange: (valeur: V | '') => void
  /** Ce que dit le menu sans choix (« tous », « toutes ») ; sans lui, un choix est obligatoire. */
  optionVide?: string
}

/**
 * Un filtre en menu (maquette c01, « Rôle : tous ▾ ») : une pastille de 44 px qui dit le
 * filtre et sa valeur, et ouvre la liste du système (le sélecteur du téléphone au pouce). Un
 * filtre choisi se voit : contour et texte en bleu de l'action. Sans logique métier.
 */
export default function MenuFiltre<V extends string>({
  libelle,
  options,
  valeur,
  onChange,
  optionVide,
}: Props<V>) {
  const id = useId()
  const choisi = valeur !== '' && optionVide !== undefined
  return (
    <span
      className={`relative inline-flex min-h-11 items-center rounded-full bg-surface text-base ring-1 lg:text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-texte ${
        choisi
          ? 'puce-entree font-semibold text-accent-texte ring-accent-texte'
          : 'text-encre ring-bord-fort/40'
      }`}
    >
      <label htmlFor={id} className="pointer-events-none pl-3.5 whitespace-nowrap">
        {libelle} :
      </label>
      <select
        id={id}
        value={valeur}
        onChange={(evenement) => {
          const lue = options.find((option) => option.valeur === evenement.target.value)
          onChange(lue?.valeur ?? '')
        }}
        className="min-h-11 cursor-pointer appearance-none [field-sizing:content] rounded-full bg-transparent py-2 pr-8 pl-1 font-[inherit] text-[inherit] focus:outline-none"
      >
        {optionVide !== undefined && <option value="">{optionVide}</option>}
        {options.map((option) => (
          <option key={option.valeur} value={option.valeur}>
            {option.libelle}
          </option>
        ))}
      </select>
      <Icone
        nom="chevron"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 rotate-90"
      />
    </span>
  )
}
