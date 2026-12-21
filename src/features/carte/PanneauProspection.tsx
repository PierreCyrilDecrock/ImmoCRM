import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampRecherche from '../../components/ChampRecherche'
import Icone from '../../components/Icone'
import type { CategorieCarte, FiltresCarte } from './carte'
import FiltresSecteur from './FiltresSecteur'

export type LigneZone = { id: string; nom: string; detail: string; rang: number }

type Props = {
  filtres: FiltresCarte
  onChangerFiltres: (filtres: FiltresCarte) => void
  comptes: Record<CategorieCarte, number>
  onNouvelleZone: () => void
  recherche: string
  onRecherche: (valeur: string) => void
  afficherZones: boolean
  onAfficherZones: (valeur: boolean) => void
  afficherBiens: boolean
  onAfficherBiens: (valeur: boolean) => void
  nombreZones: number
  nombreBiens: number
  /** Le sélecteur des limites officielles (communes, IRIS) : un fond, sans clic. */
  decoupages: ReactNode
  /** Les zones dessinées qui répondent à la recherche, avec leurs biens. */
  zones: readonly LigneZone[]
  /** Les rues qui répondent à la recherche (rien tant que la recherche est vide). */
  rues: readonly LigneZone[]
  zoneChoisie: string | null
  onChoisirZone: (id: string | null) => void
  onOuvrirDonnees: () => void
}

function Rubrique({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xs font-semibold tracking-wide text-encre-douce uppercase">{titre}</h2>
      {children}
    </section>
  )
}

function Case({
  libelle,
  coche,
  onChange,
  nombre,
}: {
  libelle: string
  coche: boolean
  onChange: (valeur: boolean) => void
  nombre: number
}) {
  return (
    <label className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 text-base text-encre hover:bg-creux">
      <input
        type="checkbox"
        className="size-5 accent-accent-texte"
        checked={coche}
        onChange={(evenement) => onChange(evenement.target.checked)}
      />
      <span className="flex-1">{libelle}</span>
      <span className="text-sm text-encre-douce tabular-nums">
        {nombre.toLocaleString('fr-FR')}
      </span>
    </label>
  )
}

function LigneDeZone({
  ligne,
  choisie,
  onChoisir,
  fiche,
}: {
  ligne: LigneZone
  choisie: boolean
  onChoisir: (id: string | null) => void
  fiche: boolean
}) {
  return (
    <li className="-mx-2 flex items-center">
      <button
        type="button"
        aria-pressed={choisie}
        onClick={() => onChoisir(choisie ? null : ligne.id)}
        className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left text-base hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte ${
          choisie ? 'bg-creux font-semibold' : ''
        }`}
      >
        <span
          aria-hidden
          className="size-3.5 shrink-0 rounded-full"
          style={{ backgroundColor: `var(--zone-${ligne.rang})` }}
        />
        <span className="min-w-0 flex-1 truncate">{ligne.nom}</span>
        <span className="shrink-0 text-sm text-encre-douce tabular-nums">{ligne.detail}</span>
      </button>
      {fiche && (
        <Link
          to={`/zones/${ligne.id}`}
          aria-label={`Ouvrir la fiche de ${ligne.nom}`}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <Icone nom="chevron" className="size-4" />
        </Link>
      )}
    </li>
  )
}

/**
 * Le panneau de gauche de l'onglet « Prospection » (maquette « Carte du secteur en deux
 * onglets ») : créer une zone, chercher, choisir ce qui s'affiche, filtrer les biens et lire la
 * liste des zones. Sur ordinateur, la colonne de gauche ; au téléphone et à la tablette, la même
 * chose dans la feuille « Filtres ». Rien de ce panneau ne rend la carte cliquable.
 */
export default function PanneauProspection({
  filtres,
  onChangerFiltres,
  comptes,
  onNouvelleZone,
  recherche,
  onRecherche,
  afficherZones,
  onAfficherZones,
  afficherBiens,
  onAfficherBiens,
  nombreZones,
  nombreBiens,
  decoupages,
  zones,
  rues,
  zoneChoisie,
  onChoisirZone,
  onOuvrirDonnees,
}: Props) {
  const recherchee = recherche.trim() !== ''
  return (
    <div className="flex flex-col gap-6">
      <Bouton pleineLargeur icone="ajouter" onClick={onNouvelleZone}>
        Nouvelle zone sur la carte
      </Bouton>
      <ChampRecherche
        libelle="Rechercher une zone ou une rue"
        placeholder="Rechercher une zone ou une rue"
        valeur={recherche}
        onChange={onRecherche}
        autoComplete="off"
        compact
      />
      <Rubrique titre="Afficher sur la carte">
        <div className="flex flex-col">
          <Case
            libelle="Zones"
            coche={afficherZones}
            onChange={onAfficherZones}
            nombre={nombreZones}
          />
          <Case
            libelle="Biens"
            coche={afficherBiens}
            onChange={onAfficherBiens}
            nombre={nombreBiens}
          />
        </div>
        {decoupages}
      </Rubrique>
      <Rubrique titre="Filtrer les biens">
        <FiltresSecteur
          filtres={filtres}
          onChange={onChangerFiltres}
          comptes={comptes}
          zones={[]}
          sansZone
        />
      </Rubrique>
      <Rubrique titre="Mes zones">
        {zones.length === 0 && rues.length === 0 ? (
          <p className="text-sm text-encre-douce">
            {recherchee
              ? 'Aucune zone ni rue ne correspond.'
              : 'Aucune zone pour l’instant. Dessinez-en une sur la carte.'}
          </p>
        ) : (
          <ul className="flex flex-col">
            {zones.map((ligne) => (
              <LigneDeZone
                key={ligne.id}
                ligne={ligne}
                choisie={zoneChoisie === ligne.id}
                onChoisir={onChoisirZone}
                fiche
              />
            ))}
          </ul>
        )}
        {rues.length > 0 && (
          <>
            <h3 className="mt-2 text-sm font-semibold text-encre">Rues</h3>
            <ul className="flex flex-col">
              {rues.map((ligne) => (
                <LigneDeZone
                  key={ligne.id}
                  ligne={ligne}
                  choisie={zoneChoisie === ligne.id}
                  onChoisir={onChoisirZone}
                  fiche={false}
                />
              ))}
            </ul>
          </>
        )}
      </Rubrique>
      <p className="text-sm text-encre-douce">
        Pour voir les chiffres d’une commune ou d’un IRIS, ouvrez l’onglet{' '}
        <button
          type="button"
          onClick={onOuvrirDonnees}
          className="rounded font-medium text-accent-texte underline focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          Données et statistiques
        </button>
        .
      </p>
    </div>
  )
}
