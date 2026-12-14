import { useEffect, useId, useRef, useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import { CATEGORIES_BIEN, TYPES_BIEN } from './biens'
import { prixIllisible, type FiltresBiens } from './filtres'
import { AUTRES_STATUTS, filtresDuMenu, pastilleDuStatut } from './liste-biens'

type Props = {
  filtres: FiltresBiens
  onChange: (valeurs: Partial<FiltresBiens>) => void
}

/**
 * Le menu « Filtres » de la vue Biens (étape H.9) : les filtres qui ne sont pas en pastilles,
 * type, ancien, neuf ou viager, les autres statuts (Repéré, En veille, Retiré) et la
 * fourchette de prix. Un bouton qui dit combien sont choisis ; le panneau s'ouvre dessous et
 * se ferme par Échap, un clic ailleurs ou « Fermer ».
 */
export default function MenuFiltresBiens({ filtres, onChange }: Props) {
  const nombre = filtresDuMenu(filtres)
  const [ouvert, setOuvert] = useState(false)
  const zone = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!ouvert) return
    function touche(evenement: KeyboardEvent) {
      if (evenement.key === 'Escape') {
        setOuvert(false)
        zone.current?.querySelector('button')?.focus()
      }
    }
    function clic(evenement: PointerEvent) {
      if (zone.current !== null && !zone.current.contains(evenement.target as Node)) {
        setOuvert(false)
      }
    }
    document.addEventListener('keydown', touche)
    document.addEventListener('pointerdown', clic)
    return () => {
      document.removeEventListener('keydown', touche)
      document.removeEventListener('pointerdown', clic)
    }
  }, [ouvert])

  const erreurPrix = 'Un montant en chiffres.'
  const statutDuMenu = pastilleDuStatut(filtres.statut) === null ? filtres.statut : ''

  return (
    <div ref={zone} className="relative">
      <Bouton
        variante="secondaire"
        icone="filtrer"
        aria-expanded={ouvert}
        aria-controls={id}
        onClick={() => setOuvert(!ouvert)}
      >
        Filtres
        {nombre > 0 && (
          <span className="rounded-full bg-accent px-2 text-sm text-sur-plein">
            <span className="sr-only">(</span>
            {nombre}
            <span className="sr-only"> choisis)</span>
          </span>
        )}
      </Bouton>
      {ouvert && (
        <div
          id={id}
          role="group"
          aria-label="Filtres des biens"
          className="absolute top-full right-0 z-30 mt-2 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 rounded-2xl bg-surface p-4 shadow-lg ring-1 ring-bord"
        >
          <ChampChoix
            libelle="Type"
            optionVide="Tous"
            options={TYPES_BIEN}
            value={filtres.type}
            onChange={(evenement) =>
              onChange({
                type: TYPES_BIEN.find((t) => t.valeur === evenement.target.value)?.valeur ?? '',
              })
            }
          />
          <ChampChoix
            libelle="Ancien, neuf ou viager"
            optionVide="Tous"
            options={CATEGORIES_BIEN}
            value={filtres.categorie}
            onChange={(evenement) =>
              onChange({
                categorie:
                  CATEGORIES_BIEN.find((c) => c.valeur === evenement.target.value)?.valeur ?? '',
              })
            }
          />
          <ChampChoix
            libelle="Autre statut"
            optionVide="Aucun"
            options={AUTRES_STATUTS}
            value={statutDuMenu}
            onChange={(evenement) =>
              onChange({
                statut:
                  AUTRES_STATUTS.find((s) => s.valeur === evenement.target.value)?.valeur ?? '',
              })
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <ChampSaisie
              libelle="Prix minimum (€)"
              inputMode="numeric"
              autoComplete="off"
              maxLength={20}
              value={filtres.prixMin}
              onChange={(evenement) => onChange({ prixMin: evenement.target.value })}
              erreur={prixIllisible(filtres.prixMin) ? erreurPrix : undefined}
            />
            <ChampSaisie
              libelle="Prix maximum (€)"
              inputMode="numeric"
              autoComplete="off"
              maxLength={20}
              value={filtres.prixMax}
              onChange={(evenement) => onChange({ prixMax: evenement.target.value })}
              erreur={prixIllisible(filtres.prixMax) ? erreurPrix : undefined}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            {nombre > 0 ? (
              <Bouton
                variante="discret"
                icone="fermer"
                onClick={() =>
                  onChange({
                    type: '',
                    categorie: '',
                    prixMin: '',
                    prixMax: '',
                    ...(statutDuMenu !== '' ? { statut: '' } : {}),
                  })
                }
              >
                Retirer ces filtres
              </Bouton>
            ) : (
              <span />
            )}
            <Bouton variante="secondaire" onClick={() => setOuvert(false)}>
              Fermer
            </Bouton>
          </div>
        </div>
      )}
    </div>
  )
}
