import ChampChoix from '../../components/ChampChoix'
import {
  INDICATEURS,
  type DescriptionCouche,
  type ElementDonnees,
  type IdIndicateur,
} from './donnees-carte'
import type { ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import CaseCarte from './CaseCarte'
import { JEUX_DONNEES, type IdJeu } from './jeux-donnees'
import RubriqueCarte from './RubriqueCarte'

type Props = {
  couches: readonly DescriptionCouche[]
  couche: string
  onCouche: (id: string) => void
  /** Les indicateurs proposés pour la couche et les jeux actifs. */
  indicateurs: readonly IdIndicateur[]
  indicateur: IdIndicateur
  onIndicateur: (id: IdIndicateur) => void
  /** Les jeux de données actifs, et leur chargement. */
  jeux: ReadonlySet<IdJeu>
  onJeu: (id: IdJeu, actif: boolean) => void
  jeuxEnCours: readonly IdJeu[]
  jeuxEnEchec: readonly IdJeu[]
  onReessayerJeux: () => void
  /** Les communes dont les parcelles sont préparées, pour la couche des parcelles ; `null` ailleurs. */
  communesParcelles: readonly { code: string; nom: string }[] | null
  communeParcelles: string | null
  onCommuneParcelles: (code: string) => void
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
  indicateurs,
  indicateur,
  onIndicateur,
  jeux,
  onJeu,
  jeuxEnCours,
  jeuxEnEchec,
  onReessayerJeux,
  communesParcelles,
  communeParcelles,
  onCommuneParcelles,
  afficherZones,
  onAfficherZones,
  afficherBiens,
  onAfficherBiens,
  elements,
  selection,
  onChoisir,
  etat,
}: Props) {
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
        {communesParcelles !== null && communesParcelles.length > 0 && (
          <ChampChoix
            libelle="Commune des parcelles"
            value={communeParcelles ?? ''}
            onChange={(evenement) => onCommuneParcelles(evenement.target.value)}
            options={communesParcelles.map((c) => ({ valeur: c.code, libelle: c.nom }))}
            aide="Une commune à la fois : ses parcelles se chargent à l’ouverture."
          />
        )}
      </RubriqueCarte>

      {communesParcelles === null && (
        <RubriqueCarte titre="Jeux de données à ajouter">
          <p className="text-xs text-encre-douce">
            Cochez ceux que vous voulez essayer : ils ajoutent des indicateurs à la liste ci-dessous
            et ne se chargent que s’ils sont cochés.
          </p>
          {JEUX_DONNEES.map((jeu) => (
            <div key={jeu.id} className="flex flex-col">
              <CaseCarte
                libelle={jeu.libelle}
                coche={jeux.has(jeu.id)}
                onChange={(actif) => onJeu(jeu.id, actif)}
              />
              <p className="ml-6 text-xs text-encre-douce">
                {jeu.description} {jeu.interet}
                {jeu.echelles.length === 1 ? ' Par commune seulement.' : ''}
                {jeu.tailleKo !== null ? ` (${jeu.tailleKo} Ko)` : ' (calculé sur votre écran)'}
              </p>
              {jeuxEnCours.includes(jeu.id) && (
                <p className="ml-6 text-xs text-encre-douce" role="status">
                  Chargement…
                </p>
              )}
              {jeuxEnEchec.includes(jeu.id) && (
                <div className="ml-6 flex items-center gap-2 text-xs" role="alert">
                  <span className="text-encre">Ce jeu n’a pas pu être chargé.</span>
                  <Bouton variante="discret" onClick={onReessayerJeux}>
                    Réessayer
                  </Bouton>
                </div>
              )}
            </div>
          ))}
        </RubriqueCarte>
      )}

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
