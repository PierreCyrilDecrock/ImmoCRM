import { useEffect, useState } from 'react'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import Message from '../../components/Message'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  libelleTypeActivite,
  lireDerniersEchanges,
  type ActiviteAffichee,
} from '../activites/activites'
import { pastilleResultat } from '../activites/historique'
import type { LienFiche } from '../liens/fiches-liees'
import { libelleJour } from '../taches/echeances'

/** Combien d'échanges la Vue d'ensemble montre (maquette c02). */
export const NOMBRE_DERNIERS_ECHANGES = 3

type Props = {
  /** La fiche dont on lit les échanges : un contact (c02), un projet (p02, étape H.12). */
  lien: LienFiche
  /** Change après un geste sur la fiche : les échanges se relisent. */
  version: number
  /** « Toute l'activité › » : l'onglet Activité. */
  onToutVoir: () => void
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; echanges: ActiviteAffichee[] }

/**
 * « Derniers échanges » de la Vue d'ensemble (maquette c02, étape H.8 ; projets, étape H.12) : les trois plus
 * récents, chacun avec son type, son résultat en pastille, son jour et le début de son texte,
 * côte à côte sur ordinateur. « Toute l'activité › » ouvre l'onglet Activité, où chacun se
 * corrige.
 */
export default function DerniersEchanges({ lien, version, onToutVoir }: Props) {
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const aujourdhui = dateDuJour()
  // Le lien en texte : l'effet ne se relance pas à chaque rendu pour un objet neuf.
  const cle = JSON.stringify(lien)

  useEffect(() => {
    let actif = true
    void lireDerniersEchanges(
      exigerSupabase(),
      JSON.parse(cle) as LienFiche,
      NOMBRE_DERNIERS_ECHANGES,
    ).then((resultat) => {
      if (!actif) return
      setEtat(
        resultat.ok
          ? { phase: 'pret', echanges: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [cle, version])

  return (
    <Carte
      titre="Derniers échanges"
      action={
        <button
          type="button"
          onClick={onToutVoir}
          className="inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          Toute l’activité ›
        </button>
      }
    >
      {etat.phase === 'chargement' && <p className="text-sm text-encre-douce">Chargement…</p>}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">Les échanges n'ont pas pu être lus. {etat.message}</Message>
      )}
      {etat.phase === 'pret' && etat.echanges.length === 0 && (
        <p className="text-sm text-encre-douce">
          Aucun échange pour l’instant. « Consigner un échange », en haut de la fiche, le note.
        </p>
      )}
      {etat.phase === 'pret' && etat.echanges.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {etat.echanges.map(({ id, activite }) => {
            const pastille = pastilleResultat(activite)
            return (
              <li
                key={id}
                className="flex min-w-0 flex-col gap-1.5 rounded-xl p-3 ring-1 ring-bord md:p-4"
              >
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-base font-semibold text-encre">
                    {libelleTypeActivite(activite.type)}
                  </span>
                  {pastille !== null && (
                    <Etiquette genre={pastille.genre}>{pastille.libelle}</Etiquette>
                  )}
                  <span className="ml-auto text-sm text-encre-douce">
                    {libelleJour(activite.date_activite, aujourdhui)}
                  </span>
                </p>
                {activite.compte_rendu !== '' && (
                  <p className="line-clamp-3 text-sm break-words text-encre">
                    {activite.compte_rendu}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Carte>
  )
}
