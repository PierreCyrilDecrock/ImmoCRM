import { useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampRecherche from '../../components/ChampRecherche'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { nomAvecType, rangerZones, zonesARegrouper, type Zone } from './zones'

type Props = {
  ouverte: boolean
  onFermer: () => void
  /** Le quartier ou le secteur qui reçoit les zones cochées. */
  cible: Zone
  zones: readonly Zone[]
  onRegroupees: () => void
}

/** Au-delà, un champ permet de chercher une rue dans la liste. */
const SEUIL_RECHERCHE = 8

/**
 * Regrouper des rues dans un quartier (ou des rues et des quartiers dans un secteur) : la
 * liste des zones qui n'y sont pas encore, celles qui ne sont dans aucune zone d'abord, à
 * cocher. Une zone déjà rangée ailleurs change de place.
 */
export default function FenetreRegrouper({ ouverte, onFermer, cible, zones, onRegroupees }: Props) {
  return (
    <FenetreModale ouverte={ouverte} titre={`Regrouper dans ${cible.nom}`} onFermer={onFermer}>
      <Contenu cible={cible} zones={zones} onAnnuler={onFermer} onRegroupees={onRegroupees} />
    </FenetreModale>
  )
}

function Contenu({
  cible,
  zones,
  onAnnuler,
  onRegroupees,
}: {
  cible: Zone
  zones: readonly Zone[]
  onAnnuler: () => void
  onRegroupees: () => void
}) {
  const { notifier } = useNotifications()
  const candidates = zonesARegrouper(cible, zones)
  const [cochees, setCochees] = useState<readonly string[]>([])
  const [recherche, setRecherche] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const cherche = recherche.trim().toLocaleLowerCase('fr')
  const visibles =
    cherche === ''
      ? candidates
      : candidates.filter(({ zone }) => zone.nom.toLocaleLowerCase('fr').includes(cherche))

  function basculer(id: string) {
    setCochees((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  }

  async function regrouper() {
    setEnvoi(true)
    setErreur(null)
    const { ranges, erreur: probleme } = await rangerZones(exigerSupabase(), cochees, cible.id)
    setEnvoi(false)
    if (probleme !== null) {
      setErreur(
        ranges === 0
          ? probleme
          : `${accorder(ranges, 'zone regroupée', 'zones regroupées')}, puis : ${probleme}`,
      )
      if (ranges > 0) onRegroupees()
      return
    }
    notifier(
      'succes',
      `${accorder(ranges, 'zone regroupée', 'zones regroupées')} dans ${cible.nom}`,
    )
    onRegroupees()
  }

  if (candidates.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-base text-encre-douce">
          Toutes les rues sont déjà dans {cible.nom}. Les rues naissent avec les biens : saisissez
          un bien à une nouvelle adresse pour en ajouter une.
        </p>
        <Bouton variante="secondaire" onClick={onAnnuler}>
          Fermer
        </Bouton>
      </div>
    )
  }

  const typeCoche = cible.type === 'secteur' ? 'zone' : 'rue'
  return (
    <div className="flex flex-col gap-4">
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      {candidates.length > SEUIL_RECHERCHE && (
        <ChampRecherche
          libelle="Chercher une rue"
          valeur={recherche}
          onChange={setRecherche}
          autoFocus
        />
      )}
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-medium text-encre">
          {cible.type === 'secteur' ? 'Quartiers et rues à regrouper' : 'Rues à regrouper'}
        </legend>
        {visibles.length === 0 && (
          <p className="py-2 text-sm text-encre-douce">Aucune rue ne correspond.</p>
        )}
        <ul className="divide-y divide-bord">
          {visibles.map(({ zone, actuelle }) => (
            <li key={zone.id}>
              <label className="flex min-h-12 items-center gap-3 py-2 text-base text-encre">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-accent-texte"
                  checked={cochees.includes(zone.id)}
                  onChange={() => basculer(zone.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    {cible.type === 'secteur' && zone.type !== 'rue' ? nomAvecType(zone) : zone.nom}
                  </span>
                  <span className="block truncate text-sm text-encre-douce">
                    {[zone.commune, actuelle === null ? 'dans aucune zone' : `dans ${actuelle}`]
                      .filter((m) => m !== '')
                      .join(' · ')}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Bouton
          variante={cochees.length === 0 ? 'secondaire' : 'principal'}
          disabled={cochees.length === 0 || envoi}
          onClick={() => void regrouper()}
        >
          {envoi
            ? 'Regroupement…'
            : cochees.length === 0
              ? `Cochez au moins une ${typeCoche}`
              : `Regrouper ${accorder(cochees.length, typeCoche)}`}
        </Bouton>
        <Bouton variante="secondaire" onClick={onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </div>
  )
}
