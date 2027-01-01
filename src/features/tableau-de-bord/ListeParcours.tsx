import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import { useLectureGardee } from './lecture-gardee'
import { lireParcours } from './lecture-parcours'
import { listeParcours, type CleListeParcours, type LigneParcoursListe } from './listes-parcours'
import { useNomsProjets } from './noms-projets'
import PageIndicateur, { LigneDossier, ListeDossiers } from './PageIndicateur'
import { cheminProjet, type Cote } from './parcours-projets'
import type { ClePeriodeTableau } from './pilotage'

/** Lignes montrées d'abord, puis à chaque « Afficher la suite » : les noms se lisent avec. */
const PAR_PAGE = 50

function Groupe({
  titre,
  lignes,
  cote,
}: {
  titre: string
  lignes: readonly LigneParcoursListe[]
  cote: Cote
}) {
  const [montres, setMontres] = useState(PAR_PAGE)
  const visibles = lignes.slice(0, montres)
  const noms = useNomsProjets(visibles.map(({ projet }) => projet))
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-titre text-base font-bold text-encre">
        {titre} <span className="font-normal text-encre-douce">({lignes.length})</span>
      </h2>
      <ListeDossiers>
        {visibles.map(({ cle, projet, detail, fin }) => {
          const nom = noms.get(projet.id)
          const personne = nom?.personne ?? null
          return (
            <LigneDossier
              key={cle}
              titre={nom?.titre ?? 'Projet'}
              detail={
                personne === null || personne === nom?.titre ? detail : `${personne} · ${detail}`
              }
              fin={fin}
              vers={cheminProjet(cote, projet.id)}
              personne={personne}
            />
          )
        })}
      </ListeDossiers>
      {lignes.length > montres && (
        <Bouton variante="secondaire" onClick={() => setMontres(montres + PAR_PAGE)}>
          Afficher la suite ({lignes.length - montres})
        </Bouton>
      )}
    </section>
  )
}

/**
 * Les projets derrière une durée d'étape ou des pertes (étape J.10) : l'étape et le mois sont
 * dans l'adresse (`?etape=suivi&mois=2027-05`). Sur douze mois, comme les cartes.
 */
export default function ListeParcours({
  cle,
  periode,
}: {
  cle: CleListeParcours
  periode: ClePeriodeTableau
}) {
  const aujourdhui = dateDuJour()
  const [parametres] = useSearchParams()
  const cote: Cote = cle.endsWith('vendeurs') ? 'vendeurs' : 'acquereurs'
  const lire = useCallback(
    (quoi: Cote) => lireParcours(exigerSupabase(), quoi, aujourdhui),
    [aujourdhui],
  )
  const { lecture, reessayer } = useLectureGardee(cote, lire)
  const liste =
    lecture.phase === 'pret'
      ? listeParcours(
          cle,
          lecture.donnees,
          { etape: parametres.get('etape'), mois: parametres.get('mois') },
          aujourdhui,
        )
      : null
  const groupes = liste?.groupes.filter(({ lignes }) => lignes.length > 0) ?? []

  return (
    <PageIndicateur
      onglet="transformation"
      periode={periode}
      titre={liste?.titre ?? 'Projets'}
      nombre={liste?.nombre}
      sousTitre={
        liste === null
          ? undefined
          : `${cote === 'vendeurs' ? 'Vendeurs' : 'Acquéreurs'}. ${liste.resume} ${liste.explication}`
      }
    >
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <HistoriqueIllisible reessayer={reessayer} />
      ) : groupes.length === 0 ? (
        <EtatVide titre="Aucun projet">Aucun projet ne compose ce chiffre pour le moment.</EtatVide>
      ) : (
        groupes.map(({ titre, lignes }) => (
          <Groupe key={titre} titre={titre} lignes={lignes} cote={cote} />
        ))
      )}
    </PageIndicateur>
  )
}
