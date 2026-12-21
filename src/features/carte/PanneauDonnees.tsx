import ChampChoix from '../../components/ChampChoix'
import {
  INDICATEURS,
  type DescriptionCouche,
  type ElementDonnees,
  type IdIndicateur,
} from './donnees-carte'
import type { ReactNode } from 'react'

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

function Rubrique({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xs font-semibold tracking-wide text-encre-douce uppercase">{titre}</h2>
      {children}
    </section>
  )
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
    <div className="flex flex-col gap-6">
      <Rubrique titre="Couche à afficher">
        <div role="radiogroup" aria-label="Couche à afficher" className="flex flex-col gap-2">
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
                className={`flex min-h-11 items-start gap-3 rounded-xl px-3 py-2 text-left ring-1 focus-visible:outline-2 focus-visible:outline-accent-texte ${
                  choisie
                    ? 'bg-accent-doux ring-accent-texte'
                    : 'bg-surface ring-bord hover:bg-creux'
                } ${disponible ? '' : 'cursor-not-allowed opacity-60'}`}
              >
                <span
                  aria-hidden
                  className={`mt-1 size-4 shrink-0 rounded-full border-2 ${
                    choisie ? 'border-accent-texte bg-accent' : 'border-bord-fort'
                  }`}
                />
                <span className="flex flex-col">
                  <span className="font-semibold text-encre">{c.libelle}</span>
                  <span className="text-sm text-encre-douce">{c.description}</span>
                </span>
              </button>
            )
          })}
        </div>
        {etat}
      </Rubrique>

      {indicateurs.length > 0 && (
        <Rubrique titre="Indicateur (coloration)">
          <ChampChoix
            libelle="Indicateur"
            value={indicateur}
            onChange={(evenement) => {
              const choisi = indicateurs.find((i) => i === evenement.target.value)
              if (choisi !== undefined) onIndicateur(choisi)
            }}
            options={indicateurs.map((i) => ({ valeur: i, libelle: INDICATEURS[i].libelle }))}
            aide={INDICATEURS[indicateur].aide}
          />
        </Rubrique>
      )}

      <Rubrique titre="Superposer">
        <label className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 text-base text-encre hover:bg-creux">
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={afficherZones}
            onChange={(evenement) => onAfficherZones(evenement.target.checked)}
          />
          Mes zones
        </label>
        <label className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 text-base text-encre hover:bg-creux">
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={afficherBiens}
            onChange={(evenement) => onAfficherBiens(evenement.target.checked)}
          />
          Mes biens
        </label>
      </Rubrique>

      {elements.length > 0 && (
        <Rubrique titre="Choisir dans la liste">
          <ChampChoix
            libelle="Élément à détailler"
            optionVide="Aucun"
            value={selection ?? ''}
            onChange={(evenement) =>
              onChoisir(evenement.target.value === '' ? null : evenement.target.value)
            }
            options={options}
            aide="Même geste qu’un clic sur la carte, au clavier ou au doigt."
          />
        </Rubrique>
      )}
    </div>
  )
}
