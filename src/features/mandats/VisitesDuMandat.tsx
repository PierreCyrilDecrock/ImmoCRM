import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import { formaterDate, formaterHeure } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { nomComplet } from '../contacts/contacts'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { listerVisitesDuMandat, type VisiteDuMandat } from './comptes-rendus'
import type { Mandat } from './regles-mandat'
import { retourVisiteSansDate } from './suivi-vendeur'

type Props = {
  mandat: Mandat
  /** Le nombre de visites du mandat, déjà compté par la fiche ; `null` s'il n'a pas pu l'être. */
  total: number | null
  /** Change après chaque geste sur la fiche : la liste est relue. */
  version: number
}

/** Visites lues à la fois (règle 1 des maquettes : une longue liste se pagine). */
const TAILLE = 20

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; visites: VisiteDuMandat[]; fin: boolean }

/**
 * L'onglet « Visites » de la fiche d'un mandat (maquette b07, étape H.11) : les visites faites
 * sur le bien pendant le mandat, de la plus récente à la plus ancienne, avec le visiteur et son
 * retour (intérêt, suite, points positifs et négatifs) ; ce sont elles que reprend le compte
 * rendu au vendeur. Vingt à la fois, puis « Afficher les visites plus anciennes ».
 */
export default function VisitesDuMandat({ mandat, total, version }: Props) {
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [nombre, setNombre] = useState(TAILLE)
  const [suite, setSuite] = useState(false)

  useEffect(() => {
    let actif = true
    void listerVisitesDuMandat(exigerSupabase(), mandat, 0, nombre).then((lu) => {
      if (!actif) return
      setSuite(false)
      setEtat(
        lu.ok
          ? { phase: 'pret', visites: lu.donnees, fin: lu.donnees.length < nombre }
          : { phase: 'erreur', message: lu.erreur.message },
      )
    })
    return () => {
      actif = false
    }
    // Le mandat est relu par la fiche à chaque geste (`version`) : son identifiant suffit ici.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mandat.id, mandat.etat_le, version, nombre])

  if (etat.phase === 'chargement') {
    return (
      <Carte titre="Visites">
        <EtatChargement />
      </Carte>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Carte titre="Visites">
        <p className="text-sm text-danger">Les visites n’ont pas pu être lues. {etat.message}</p>
      </Carte>
    )
  }

  const { visites, fin } = etat
  return (
    <Carte titre="Visites">
      {visites.length === 0 ? (
        <p className="text-sm text-encre-douce">
          Aucune visite consignée depuis le début du mandat. Une visite se consigne avec « Consigner
          un échange », type Visite.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-bord">
            {visites.map((visite) => {
              const retour = retourVisiteSansDate(visite)
              return (
                <li key={visite.id} className="flex flex-col gap-0.5 py-2.5">
                  <p className="text-base text-encre">
                    {formaterDate(visite.date_activite)}
                    {visite.heure !== '' && `, ${formaterHeure(visite.heure)}`}
                    {visite.visiteur !== null && (
                      <>
                        {' · '}
                        <Link to={`/contacts/${visite.visiteur.id}`} className={CLASSES_LIEN}>
                          {nomComplet(visite.visiteur)}
                        </Link>
                      </>
                    )}
                  </p>
                  {retour !== '' && (
                    <p className="text-sm break-words text-encre-douce">{retour}</p>
                  )}
                </li>
              )
            })}
          </ul>
          {!fin && (
            <div className="mt-3">
              <Bouton
                variante="secondaire"
                disabled={suite}
                onClick={() => {
                  setSuite(true)
                  setNombre((n) => n + TAILLE)
                }}
              >
                {suite ? 'Lecture…' : 'Afficher les visites plus anciennes'}
              </Bouton>
            </div>
          )}
          {fin && total !== null && total > TAILLE && (
            <p className="mt-2 text-sm text-encre-douce">Toutes les visites sont affichées.</p>
          )}
        </>
      )}
    </Carte>
  )
}
