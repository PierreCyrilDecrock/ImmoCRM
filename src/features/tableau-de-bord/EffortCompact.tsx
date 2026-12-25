import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'
import { lireObjectifs } from '../objectifs/objectifs'
import { exigerSupabase } from '../../lib/supabase'
import {
  INDICATEURS,
  motIndicateur,
  lireEffort,
  objectifAtteint,
  objectifDeLAnnee,
  objectifsEffort,
  semaineCourante,
  valeurSurObjectif,
  type ObjectifsEffort,
  type SemaineEffort,
} from './effort'

type Props = {
  aujourdhui: string
  /** Change à chaque relecture de l'écran : le compteur se relit avec lui. */
  version: number
}

/**
 * Le compteur d'effort de la semaine, en tête de l'écran Aujourd'hui (étape 3.2), sous une
 * forme très compacte : une seule ligne « Semaine : 12/40 appels · 3/20 portes · 2/10
 * contacts · 1/1 estimation », qui mène au tableau de bord (règle 9 : un compteur mène à ce
 * qu'il compte). Un objectif atteint passe en vert. Rien ne s'affiche tant que la lecture n'a
 * pas abouti, ni en cas d'échec : l'écran du matin ne se charge pas d'un message pour si peu.
 */
export default function EffortCompact({ aujourdhui, version }: Props) {
  const [lu, setLu] = useState<{ semaine: SemaineEffort; objectifs: ObjectifsEffort } | null>(null)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireEffort(client, 1), lireObjectifs(client)]).then(([effort, objectifs]) => {
      if (!actif || !effort.ok) return
      const semaine = semaineCourante(effort.donnees)
      if (semaine === null) return
      const objectif = objectifs.ok ? objectifDeLAnnee(objectifs.donnees, aujourdhui) : null
      setLu({ semaine, objectifs: objectifsEffort(objectif) })
    })
    return () => {
      actif = false
    }
  }, [aujourdhui, version])

  if (lu === null) return null

  const annonce = INDICATEURS.map(
    (i) =>
      `${valeurSurObjectif(lu.semaine[i.cle], lu.objectifs[i.cle])} ${motIndicateur(i, lu.semaine[i.cle], lu.objectifs[i.cle])}`,
  ).join(', ')

  return (
    <Link
      to="/tableau-de-bord"
      aria-label={`Effort de la semaine : ${annonce}. Ouvrir le tableau de bord`}
      className="-mx-1 flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm text-encre-douce hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
    >
      <Icone nom="tableauDeBord" className="size-4" />
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <span className="font-medium text-encre">Semaine</span>
        {INDICATEURS.map((indicateur) => {
          const { cle } = indicateur
          const valeur = lu.semaine[cle]
          const objectif = lu.objectifs[cle]
          return (
            <span key={cle} className="whitespace-nowrap">
              <span
                className={`font-semibold tabular-nums ${objectifAtteint(valeur, objectif) ? 'text-succes' : 'text-encre'}`}
              >
                {valeur}
              </span>
              {objectif !== null && <span className="tabular-nums">/{objectif}</span>}{' '}
              {motIndicateur(indicateur, valeur, objectif)}
            </span>
          )
        })}
      </span>
      <span aria-hidden="true" className="text-encre-douce">
        ›
      </span>
    </Link>
  )
}
