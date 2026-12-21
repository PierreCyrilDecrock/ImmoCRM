import ChampChoix from '../../components/ChampChoix'
import {
  INDICATEURS,
  type DescriptionCouche,
  type ElementDonnees,
  type IdIndicateur,
} from './donnees-carte'
import type { ReactNode } from 'react'
import CaseCarte from './CaseCarte'
import RubriqueCarte from './RubriqueCarte'

type Props = {
  couches: readonly DescriptionCouche[]
  couche: string
  onCouche: (id: string) => void
  indicateur: IdIndicateur
  onIndicateur: (id: IdIndicateur) => void
  afficherZones: boolean
  onAfficherZones: (valeur: boolean) => void
  afficherBiens: boolean
  onAfficherBiens: (valeur: boolean) => void
  /** Les éléments de la couche, pour « Choisir dans la liste » (au clavier et au doigt). */
  elements: readonly ElementDonnees[]
  selection: string | null
  onChoisir: (id: string | null) => void
  etat: ReactNode
}

/**
 * Le panneau de gauche de l'onglet « Données et statistiques » : la couche à afficher, l'indicateur
 * qui colore la carte, ce qu'on superpose, et une liste pour choisir un élément sans la carte.
 */
export default function PanneauDonnees({
  couches,
  couche,
  onCouche,
  indicateur,
  onIndicateur,
  afficherZones,
  onAfficherZones,
  afficherBiens,
  onAfficherBiens,
  elements,
  selection,
  onChoisir,
  etat,
}: Props) {
  const actuelle = couches.find((c) => c.id === couche)
  const indicateurs = actuelle?.indicateurs ?? []
  const options = [...elements]
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
    .map((e) => ({
      valeur: e.id,
      libelle:
        e.unite?.commune !== null && e.unite?.commune !== undefined
          ? `${e.nom} (${e.unite.commune})`
          : e.nom,
    }))
  return (
    <div className="flex flex-col gap-3.5">
      <RubriqueCarte titre="Couche à afficher">
        <div role="radiogroup" aria-label="Couche à afficher" className="flex flex-col gap-1.5">
          {couches.map((c) => {
            const choisie = c.id === couche
            const disponible = c.etat === 'disponible'
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={choisie}
                disabled={!disponible}
                onClick={() => onCouche(c.id)}
                className={`flex h-16 items-center gap-2.5 overflow-hidden rounded-xl border px-2.5 text-left focus-visible:outline-2 focus-visible:outline-accent-texte ${
                  choisie
                    ? 'border-accent-texte bg-accent-doux'
                    : 'border-bord bg-surface hover:bg-creux'
                } ${disponible ? '' : 'cursor-not-allowed opacity-55'}`}
              >
                <span
                  aria-hidden
                  className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border-2 ${
                    choisie ? 'border-accent-texte' : 'border-bord-fort'
                  }`}
                >
                  {choisie && <span className="size-1.5 rounded-full bg-accent" />}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[13px] font-semibold text-encre">{c.libelle}</span>
                  <span className="line-clamp-2 text-xs text-encre-douce">{c.description}</span>
                </span>
              </button>
            )
          })}
        </div>
        {etat}
      </RubriqueCarte>

      {indicateurs.length > 0 && (
        <RubriqueCarte titre="Indicateur (coloration)">
          <ChampChoix
            libelle="Indicateur"
            libelleMasque
            value={indicateur}
            onChange={(evenement) => {
              const choisi = indicateurs.find((i) => i === evenement.target.value)
              if (choisi !== undefined) onIndicateur(choisi)
            }}
            options={indicateurs.map((i) => ({ valeur: i, libelle: INDICATEURS[i].libelle }))}
            aide={INDICATEURS[indicateur].aide}
          />
        </RubriqueCarte>
      )}

      <RubriqueCarte titre="Superposer">
        <CaseCarte libelle="Mes zones" coche={afficherZones} onChange={onAfficherZones} />
        <CaseCarte libelle="Mes biens" coche={afficherBiens} onChange={onAfficherBiens} />
      </RubriqueCarte>

      {elements.length > 0 && (
        <RubriqueCarte titre="Choisir dans la liste">
          <ChampChoix
            libelle="Élément à détailler"
            libelleMasque
            optionVide="Aucun"
            value={selection ?? ''}
            onChange={(evenement) =>
              onChoisir(evenement.target.value === '' ? null : evenement.target.value)
            }
            options={options}
            aide="Même geste qu’un clic sur la carte, au clavier ou au doigt."
          />
        </RubriqueCarte>
      )}
    </div>
  )
}
