import ColonneNavigation, { type RecenteColonne } from '../../components/ColonneNavigation'
import type { PastilleEntree } from '../../components/Navigation'
import { useRecherchePage } from '../../components/recherche-page'
import CompteColonne from '../reglages/CompteColonne'
import { ouvrirCreation, ouvrirMenuCreation } from '../saisie/ouverture'
import {
  adresseFiche,
  iconeFiche,
  initialesDe,
  libelleGenreFiche,
  useFichesRecentes,
} from '../saisie/recents'

/** Nombre de fiches consultées récemment montrées dans la colonne. */
export const RECENTES_DANS_LA_COLONNE = 3

/**
 * La colonne de navigation de l'application (étape H.20) : relie `ColonneNavigation` à la
 * recherche ⌘K, à « Consigner » (la fenêtre en trois étapes), au menu Créer, aux fiches
 * consultées récemment (gardées sur l'appareil) et au compte.
 */
export default function ColonneApp({
  pastilles,
}: {
  pastilles: Readonly<Partial<Record<string, PastilleEntree>>>
}) {
  const { ouvrir, ouverte } = useRecherchePage()
  const fiches = useFichesRecentes().slice(0, RECENTES_DANS_LA_COLONNE)
  const recentes: RecenteColonne[] = fiches.map((fiche) => ({
    cle: `${fiche.genre}-${fiche.id}`,
    titre: fiche.titre,
    genre: libelleGenreFiche(fiche.genre),
    adresse: adresseFiche(fiche),
    initiales: fiche.genre === 'contact' ? initialesDe(fiche.titre) : '',
    icone: iconeFiche(fiche.genre),
  }))

  return (
    <ColonneNavigation
      pastilles={pastilles}
      recentes={recentes}
      rechercheOuverte={ouverte}
      onRechercher={ouvrir}
      onConsigner={() => ouvrirCreation('activite')}
      onCreer={ouvrirMenuCreation}
      compte={(taille) => <CompteColonne taille={taille} />}
    />
  )
}
