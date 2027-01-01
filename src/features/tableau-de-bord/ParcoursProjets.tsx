import { Link } from 'react-router-dom'
import EtatChargement from '../../components/EtatChargement'
import Onglets from '../../components/Onglets'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import CarteOnglet from './CarteOnglet'
import DureesEtapes from './DureesEtapes'
import type { Lecture } from './lecture-gardee'
import { lienParcours } from './listes-parcours'
import { moisDe, moisLong } from './mois'
import { useNomsProjets } from './noms-projets'
import type { Cote, Parcours } from './parcours-projets'
import PertesProjets from './PertesProjets'
import { DOSSIERS_MINIMUM, type ClePeriode } from './pilotage'

type Props = {
  lecture: Lecture<Parcours>
  reessayer: () => void
  cote: Cote
  onCote: (cote: Cote) => void
  periode: ClePeriode
  aujourdhui: string
}

/** Les projets nommés dans les cartes : ceux des étapes et des pertes trop rares. */
function projetsMontres({ durees, pertes }: Parcours) {
  return [
    ...durees.filter(({ mediane }) => mediane === null).flatMap(({ passages }) => passages),
    ...(pertes.length < DOSSIERS_MINIMUM ? pertes : []),
  ].map(({ projet }) => projet)
}

/**
 * Le temps passé et les projets perdus (étape J.10), sous le parcours de l'onglet
 * Transformation : vendeurs ou acquéreurs, jamais mêlés. Sur douze mois, quelle que soit la
 * période choisie en haut : un projet dure des semaines.
 */
export default function ParcoursProjets({
  lecture,
  reessayer,
  cote,
  onCote,
  periode,
  aujourdhui,
}: Props) {
  const parcours = lecture.phase === 'pret' ? lecture.donnees : null
  const noms = useNomsProjets(parcours === null ? [] : projetsMontres(parcours))
  const depuis = parcours === null ? undefined : `depuis ${moisLong(moisDe(parcours.depuis))}`

  return (
    <section aria-labelledby="parcours-titre" className="flex min-w-0 flex-col gap-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="parcours-titre" className="text-base font-semibold text-encre">
          Où est-ce que je perds du temps, et des projets ?
        </h2>
        <Onglets
          libelle="Projets"
          options={[
            { valeur: 'vendeurs', libelle: 'Vendeurs' },
            { valeur: 'acquereurs', libelle: 'Acquéreurs' },
          ]}
          valeur={cote}
          onChange={onCote}
        />
      </div>
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : parcours === null ? (
        <HistoriqueIllisible reessayer={reessayer} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <CarteOnglet
            id="parcours-durees"
            bloc={{
              titre: 'Durée de chaque étape',
              meta: depuis,
              contenu: (
                <DureesEtapes parcours={parcours} cote={cote} noms={noms} periode={periode} />
              ),
            }}
          />
          <CarteOnglet
            id="parcours-pertes"
            bloc={{
              titre: 'Projets perdus',
              meta:
                parcours.pertes.length === 0 ? (
                  depuis
                ) : (
                  <Link to={lienParcours(`pertes-${cote}`, periode)} className={CLASSES_LIEN}>
                    Voir la liste ({parcours.pertes.length})
                  </Link>
                ),
              contenu: (
                <PertesProjets
                  parcours={parcours}
                  cote={cote}
                  noms={noms}
                  periode={periode}
                  aujourdhui={aujourdhui}
                />
              ),
            }}
          />
        </div>
      )}
    </section>
  )
}
