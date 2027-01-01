import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampRecherche from '../../components/ChampRecherche'
import Icone from '../../components/Icone'
import type { CategorieCarte, FiltresCarte } from './carte'
import CaseCarte from './CaseCarte'
import FiltresSecteur from './FiltresSecteur'
import RubriqueCarte from './RubriqueCarte'

export type LigneZone = { id: string; nom: string; detail: string; rang: number }

type Props = {
  filtres: FiltresCarte
  onChangerFiltres: (filtres: FiltresCarte) => void
  comptes: Record<CategorieCarte, number>
  comptesTypes: Record<string, number>
  onNouvelleZone: () => void
  recherche: string
  onRecherche: (valeur: string) => void
  afficherZones: boolean
  onAfficherZones: (valeur: boolean) => void
  afficherBiens: boolean
  onAfficherBiens: (valeur: boolean) => void
  nombreZones: number
  nombreBiens: number
  /** Les zones dessinées qui répondent à la recherche, avec leurs biens. */
  zones: readonly LigneZone[]
  /** Les rues qui répondent à la recherche (rien tant que la recherche est vide). */
  rues: readonly LigneZone[]
  zoneChoisie: string | null
  onChoisirZone: (id: string | null) => void
  onOuvrirDonnees: () => void
  /** À une date passée (étape J.11) : rien pour créer une zone ni ouvrir sa fiche. */
  lectureSeule: boolean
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
        className={`flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left text-[13px] hover:bg-creux pointer-coarse:min-h-11 focus-visible:outline-2 focus-visible:outline-accent-texte ${
          choisie ? 'bg-creux font-semibold' : ''
        }`}
      >
        <span
          aria-hidden
          className="size-3.5 shrink-0 rounded-full"
          style={{ backgroundColor: `var(--zone-${ligne.rang})` }}
        />
        <span className="min-w-0 flex-1 truncate">{ligne.nom}</span>
        <span className="shrink-0 text-xs text-encre-douce tabular-nums">{ligne.detail}</span>
      </button>
      {fiche && (
        <Link
          to={`/zones/${ligne.id}`}
          aria-label={`Ouvrir la fiche de ${ligne.nom}`}
          className="inline-flex size-9 shrink-0 pointer-coarse:size-11 items-center justify-center rounded-xl text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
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
  comptesTypes,
  onNouvelleZone,
  recherche,
  onRecherche,
  afficherZones,
  onAfficherZones,
  afficherBiens,
  onAfficherBiens,
  nombreZones,
  nombreBiens,
  zones,
  rues,
  zoneChoisie,
  onChoisirZone,
  onOuvrirDonnees,
  lectureSeule,
}: Props) {
  const recherchee = recherche.trim() !== ''
  return (
    <div className="flex flex-col gap-3.5">
      {!lectureSeule && (
        <Bouton pleineLargeur icone="ajouter" onClick={onNouvelleZone}>
          Nouvelle zone sur la carte
        </Bouton>
      )}
      <ChampRecherche
        libelle="Rechercher une zone ou une rue"
        placeholder="Rechercher une zone ou une rue"
        valeur={recherche}
        onChange={onRecherche}
        autoComplete="off"
        compact
      />
      <RubriqueCarte titre="Afficher sur la carte">
        <div className="flex flex-col">
          <CaseCarte
            libelle="Zones"
            coche={afficherZones}
            onChange={onAfficherZones}
            nombre={nombreZones}
          />
          <CaseCarte
            libelle="Biens"
            coche={afficherBiens}
            onChange={onAfficherBiens}
            nombre={nombreBiens}
          />
        </div>
      </RubriqueCarte>
      <RubriqueCarte titre="Filtrer les biens">
        <FiltresSecteur
          filtres={filtres}
          onChange={onChangerFiltres}
          comptes={comptes}
          comptesTypes={comptesTypes}
          zones={[]}
          sansZone
        />
      </RubriqueCarte>
      <RubriqueCarte titre="Mes zones">
        {zones.length === 0 && rues.length === 0 ? (
          <p className="text-[13px] text-encre-douce">
            {recherchee
              ? 'Aucune zone ni rue ne correspond.'
              : lectureSeule
                ? 'Aucune zone pour l’instant.'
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
                fiche={!lectureSeule}
              />
            ))}
          </ul>
        )}
        {rues.length > 0 && (
          <>
            <h3 className="mt-2 text-[13px] font-semibold text-encre">Rues</h3>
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
      </RubriqueCarte>
      <p className="text-[13px] text-encre-douce">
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
