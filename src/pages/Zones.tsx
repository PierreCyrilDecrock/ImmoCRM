import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import ChampRecherche from '../components/ChampRecherche'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import Page from '../components/Page'
import FenetreZone from '../features/zones/FenetreZone'
import LigneZone from '../features/zones/LigneZone'
import { useZones } from '../features/zones/lecture-zones'
import { aplatirArbre, construireArbre, filtrerArbre, TYPES_ZONE } from '../features/zones/zones'
import { dateDuJour } from '../lib/dates'
import { accorder } from '../lib/nombres'

/** Au-delà de ce nombre de zones, un champ permet d'en chercher une. */
const SEUIL_RECHERCHE = 8

/**
 * Prospection → Zones : l'arbre secteur, quartier, rue. Chaque zone montre ses biens connus,
 * par statut, ses contacts liés, sa dernière action, ses mandats et ses ventes (sous-zones
 * comprises). Les rues naissent avec les biens ; les quartiers et les secteurs se créent ici
 * pour les regrouper.
 */
export default function Zones() {
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  const { lecture, relire } = useZones()
  const [recherche, setRecherche] = useState('')
  const [creation, setCreation] = useState(false)
  // Les secteurs sont dépliés à l'ouverture : on voit d'emblée leurs quartiers.
  const [basculees, setBasculees] = useState<ReadonlySet<string>>(new Set())

  const arbre = useMemo(
    () => (lecture.phase === 'pret' ? construireArbre(lecture.zones, lecture.syntheses) : []),
    [lecture],
  )
  const toutes = aplatirArbre(arbre)
  const enRecherche = recherche.trim() !== ''
  const visibles = enRecherche ? filtrerArbre(arbre, recherche) : arbre
  // En recherche, tout est déplié pour montrer les zones trouvées.
  const ouvertes = new Set(
    toutes
      .filter((n) => n.enfants.length > 0)
      .filter((n) => enRecherche || (n.zone.type === 'secteur') !== basculees.has(n.zone.id))
      .map((n) => n.zone.id),
  )

  function basculer(id: string) {
    setBasculees((b) => {
      const suite = new Set(b)
      if (suite.has(id)) suite.delete(id)
      else suite.add(id)
      return suite
    })
  }

  const compte = TYPES_ZONE.map(({ valeur, libelle }) => {
    const nombre = toutes.filter((n) => n.zone.type === valeur).length
    return nombre === 0 ? null : accorder(nombre, libelle.toLowerCase())
  }).filter((texte): texte is string => texte !== null)

  return (
    <Page
      titre="Zones"
      retour={{ vers: '/plus/prospection', libelle: 'Prospection' }}
      actions={
        lecture.phase === 'pret' && (
          <Bouton variante="secondaire" icone="ajouter" onClick={() => setCreation(true)}>
            Nouvelle zone
          </Bouton>
        )
      }
    >
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les zones n’ont pas pu être lues. {lecture.message}</Message>
      ) : toutes.length === 0 ? (
        <EtatVide
          icone="lieu"
          titre="Aucune zone pour l’instant"
          action={
            <LienBouton icone="biens" vers="/biens" variante="secondaire">
              Voir les biens
            </LienBouton>
          }
        >
          Chaque bien saisi crée ou retrouve sa rue. Vous regrouperez ensuite les rues en quartiers
          et en secteurs.
        </EtatVide>
      ) : (
        <>
          <p className="text-sm text-encre-douce">
            {compte.join(' · ')}. Les rues naissent avec les biens ; regroupez-les en quartiers et
            en secteurs.
          </p>
          {toutes.length > SEUIL_RECHERCHE && (
            <ChampRecherche
              libelle="Chercher une zone"
              valeur={recherche}
              onChange={setRecherche}
            />
          )}
          {visibles.length === 0 ? (
            <p className="text-base text-encre-douce">
              Aucune zone ne correspond à « {recherche.trim()} ».
            </p>
          ) : (
            <ul className="rounded-2xl bg-surface p-1 ring-1 ring-bord md:p-2">
              {visibles.map((noeud) => (
                <LigneZone
                  key={noeud.zone.id}
                  noeud={noeud}
                  aujourdhui={aujourdhui}
                  ouvertes={ouvertes}
                  onBasculer={basculer}
                />
              ))}
            </ul>
          )}
        </>
      )}
      {lecture.phase === 'pret' && (
        <FenetreZone
          ouverte={creation}
          onFermer={() => setCreation(false)}
          zones={lecture.zones}
          onEnregistree={(zone) => {
            setCreation(false)
            relire()
            navigate(`/plus/prospection/zones/${zone.id}`)
          }}
        />
      )}
    </Page>
  )
}
