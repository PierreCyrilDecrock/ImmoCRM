import ListeCascade from '../../components/ListeCascade'
import { fonduPhoto } from '../../components/fondu-photo'
import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampRecherche from '../../components/ChampRecherche'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Etiquette from '../../components/Etiquette'
import Icone from '../../components/Icone'
import Liste from '../../components/Liste'
import Message from '../../components/Message'
import Onglets from '../../components/Onglets'
import Pagination from '../../components/Pagination'
import { usePaginationListe } from '../../components/pagination-liste'
import SuiteListe from '../../components/SuiteListe'
import Tableau, { type ColonneAffichee } from '../../components/Tableau'
import { dateDuJour } from '../../lib/dates'
import { useTailleEcran } from '../../lib/ecran'
import { etatAvecTitre } from '../../lib/navigation'
import { accorder, formaterNombre } from '../../lib/nombres'
import { memoriserParcours, type EtatParcours } from '../../lib/parcours'
import { communeBien, type Bien } from './biens'
import CarteBien from './CarteBien'
import {
  FILTRES_BIENS_VIDES,
  filtresBiensMemorises,
  listeBiensRestreinte,
  memoriserFiltresBiens,
  nombreFiltresBiens,
  type FiltresBiens,
} from './filtres'
import { useListeBiens } from './lecture-biens'
import LigneBien from './LigneBien'
import {
  affichageBiensMemorise,
  memoriserAffichageBiens,
  PASTILLES_STATUT,
  pastilleDuStatut,
  prixDeListe,
  statutDeCarte,
  TAILLE_AFFICHAGE_BIENS,
  typeEtSurface,
  type AffichageBiens,
  type MandatDeCarte,
} from './liste-biens'
import { useMandatsDesBiens } from './mandats-des-biens'
import MenuFiltresBiens from './MenuFiltresBiens'
import { useVignettesBiens } from './vignettes-biens'
import { libelleTypeMandat } from '../mandats/regles-mandat'

type Props = {
  /** Les biens archivés plutôt que les biens en cours. */
  archives: boolean
}

/** Les colonnes du tableau des biens (tablette et ordinateur). */
function colonnesBiens(
  vignettes: ReadonlyMap<string, string>,
  mandats: ReadonlyMap<string, MandatDeCarte>,
  aujourdhui: string,
): ColonneAffichee<Bien>[] {
  return [
    {
      cle: 'bien',
      titre: 'Bien',
      largeur: '38%',
      rendu: (bien) => {
        const vignette = vignettes.get(bien.id)
        const commune = communeBien(bien)
        return (
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-creux text-encre-douce">
              {vignette !== undefined ? (
                <img
                  ref={fonduPhoto}
                  src={vignette}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              ) : (
                <Icone nom="biens" className="size-5" />
              )}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{bien.adresse}</span>
              {commune !== '' && (
                <span className="truncate text-sm font-normal text-encre-douce">{commune}</span>
              )}
            </span>
          </span>
        )
      },
    },
    { cle: 'type', titre: 'Type', largeur: '16%', rendu: (bien) => typeEtSurface(bien) },
    {
      cle: 'mandat',
      titre: 'Mandat',
      largeur: '13%',
      masqueeTablette: true,
      rendu: (bien) => {
        const mandat = mandats.get(bien.id)
        return mandat === undefined ? (
          <span className="text-encre-douce">
            <span aria-hidden="true">—</span>
            <span className="sr-only">Aucun mandat en cours</span>
          </span>
        ) : (
          libelleTypeMandat(mandat.type)
        )
      },
    },
    {
      cle: 'prix',
      titre: 'Prix',
      largeur: '15%',
      droite: true,
      rendu: (bien) => {
        const prix = prixDeListe(bien.prix)
        return (
          <span className={prix.aFixer ? 'font-normal text-encre-douce' : 'font-semibold'}>
            {prix.texte}
          </span>
        )
      },
    },
    {
      cle: 'statut',
      titre: 'Statut',
      largeur: '18%',
      rendu: (bien) => {
        const statut = statutDeCarte(bien, mandats.get(bien.id), aujourdhui)
        return <Etiquette genre={statut.genre}>{statut.libelle}</Etiquette>
      },
    },
  ]
}

/**
 * La vue « Biens » (et « Archivés ») de la page Biens et mandats (étape H.9, maquette b01) :
 * recherche par morceau d'adresse, statuts en pastilles (Tous, En mandat, Sous offre,
 * Estimation, Vendus) et les autres filtres dans un menu ; recherche et filtres sont gardés
 * tant que l'onglet du navigateur reste ouvert. Tablette et ordinateur : des cartes ou un
 * tableau (le choix est gardé sur l'appareil), 8 à la fois (« Afficher les 8 suivants »), la
 * base en lisant 50. Téléphone : la liste d'avant (adresse sur deux lignes, prix, statut),
 * lue au fil du défilement.
 */
export default function ListeBiens({ archives }: Props) {
  const [filtres, setFiltres] = useState<FiltresBiens>(filtresBiensMemorises)
  const [affichage, setAffichage] = useState<AffichageBiens>(affichageBiensMemorise)
  const liste = useListeBiens(filtres, archives)
  const telephone = useTailleEcran() === 'telephone'
  const pagination = usePaginationListe(liste, TAILLE_AFFICHAGE_BIENS, 'suivants')
  // Téléphone : toutes les lignes lues ; ailleurs, seulement celles qu'on montre.
  const montres = telephone ? liste.lignes : pagination.lignes
  const ids = montres.map((bien) => bien.id)
  const vignettes = useVignettesBiens(ids)
  const mandats = useMandatsDesBiens(telephone ? [] : ids)
  const restreinte = listeBiensRestreinte(filtres)
  const nbFiltres = nombreFiltresBiens(filtres)
  const aujourdhui = dateDuJour()

  // La liste lue est gardée pour l'onglet : la fiche d'un bien passe au précédent ou au suivant.
  const { cle, total, rafraichissement, erreur, lignes } = liste
  useEffect(() => {
    if (cle === null || total === null || rafraichissement || erreur !== null) return
    memoriserParcours('biens', { cle, total, ids: lignes.map((bien) => bien.id) })
  }, [cle, total, rafraichissement, erreur, lignes])
  const etatLien: EtatParcours | undefined = cle === null ? undefined : { parcours: cle }

  function changerFiltres(valeurs: Partial<FiltresBiens>) {
    const suivants = { ...filtres, ...valeurs }
    setFiltres(suivants)
    memoriserFiltresBiens(suivants)
  }

  function choisirAffichage(suivant: AffichageBiens) {
    setAffichage(suivant)
    memoriserAffichageBiens(suivant)
  }

  const decompte =
    liste.total === null
      ? null
      : archives
        ? accorder(
            liste.total,
            restreinte ? 'archivé trouvé' : 'bien archivé',
            restreinte ? 'archivés trouvés' : 'biens archivés',
          )
        : restreinte
          ? accorder(liste.total, 'bien trouvé', 'biens trouvés')
          : `${accorder(liste.total, 'bien')}, les plus récents d'abord`

  // « 8 sur 64 » sous les cartes ou le tableau.
  const position =
    liste.total === null
      ? null
      : `${formaterNombre(pagination.lignes.length)} sur ${formaterNombre(liste.total)}`

  const pastille = pastilleDuStatut(filtres.statut)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-56 lg:max-w-md">
          <ChampRecherche
            libelle="Rechercher un bien par son adresse"
            placeholder="Chercher par morceau d'adresse"
            valeur={filtres.recherche}
            onChange={(recherche) => changerFiltres({ recherche })}
          />
        </div>
        <MenuFiltresBiens filtres={filtres} onChange={changerFiltres} />
        {!telephone && (
          <div className="ml-auto">
            <Onglets
              libelle="Affichage des biens"
              options={[
                { valeur: 'cartes', libelle: 'Cartes' },
                { valeur: 'tableau', libelle: 'Tableau' },
              ]}
              valeur={affichage}
              onChange={choisirAffichage}
            />
          </div>
        )}
      </div>

      <Onglets
        libelle="Statut des biens"
        forme="pastilles"
        options={PASTILLES_STATUT.map(({ valeur, libelle }) => ({
          valeur: valeur === '' ? 'tous' : valeur,
          libelle,
        }))}
        // Un statut choisi dans le menu (Repéré, En veille, Retiré) : aucune pastille.
        valeur={pastille === null ? 'autre' : pastille === '' ? 'tous' : pastille}
        onChange={(valeur) => {
          const choisi = PASTILLES_STATUT.find((p) => p.valeur === valeur)?.valeur ?? ''
          changerFiltres({ statut: choisi })
        }}
      />

      {liste.chargement && <EtatChargement />}
      {liste.erreur !== null && (
        <Message genre="erreur">Les biens n'ont pas pu être lus. {liste.erreur}</Message>
      )}

      {!liste.chargement &&
        liste.erreur === null &&
        liste.lignes.length === 0 &&
        (restreinte ? (
          <EtatVide
            icone="recherche"
            titre="Aucun bien trouvé"
            action={
              <Bouton variante="secondaire" onClick={() => changerFiltres(FILTRES_BIENS_VIDES)}>
                Tout afficher
              </Bouton>
            }
          >
            Aucune fiche{archives ? ' archivée' : ''} ne correspond à cette recherche
            {nbFiltres > 0 ? ' et à ces filtres' : ''}.
          </EtatVide>
        ) : archives ? (
          <EtatVide icone="archiver" titre="Aucun bien archivé">
            Les fiches que vous archivez sont rangées ici. Vous pouvez les restaurer à tout moment.
          </EtatVide>
        ) : (
          <EtatVide icone="biens" titre="Aucun bien pour l'instant">
            Une adresse et un type suffisent pour commencer : le reste se complète ensuite.
          </EtatVide>
        ))}

      {liste.lignes.length > 0 && liste.erreur === null && telephone && (
        <div
          className={`flex flex-col gap-4 ${liste.rafraichissement ? 'opacity-60' : ''}`}
          aria-busy={liste.rafraichissement}
        >
          {decompte !== null && (
            <p className="text-sm text-encre-douce" aria-live="polite">
              {decompte}
            </p>
          )}
          <Liste>
            {liste.lignes.map((bien) => (
              <LigneBien
                key={bien.id}
                bien={bien}
                vignette={vignettes.get(bien.id)}
                ordinateur={false}
                vers={`/biens/${bien.id}`}
                etat={etatLien}
              />
            ))}
          </Liste>
          <SuiteListe
            resteALire={liste.resteALire}
            suiteEnCours={liste.suiteEnCours}
            erreurSuite={liste.erreurSuite}
            chargerSuite={liste.chargerSuite}
          />
        </div>
      )}

      {liste.lignes.length > 0 && liste.erreur === null && !telephone && (
        <div
          className={`flex flex-col gap-4 ${liste.rafraichissement ? 'opacity-60' : ''}`}
          aria-busy={liste.rafraichissement || pagination.enCours}
        >
          {affichage === 'cartes' ? (
            <ListeCascade
              nom="biens-cartes"
              aria-label={archives ? 'Biens archivés' : 'Biens'}
              className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4"
            >
              {pagination.lignes.map((bien) => (
                <li key={bien.id} className="flex">
                  <CarteBien
                    bien={bien}
                    vignette={vignettes.get(bien.id)}
                    mandat={mandats.get(bien.id)}
                    aujourdhui={aujourdhui}
                    etat={etatLien}
                  />
                </li>
              ))}
            </ListeCascade>
          ) : (
            <Tableau
              libelle={archives ? 'Biens archivés' : 'Biens'}
              colonnes={colonnesBiens(vignettes, mandats, aujourdhui)}
              lignes={pagination.lignes}
              versLigne={(bien) => `/biens/${bien.id}`}
              etatLigne={(bien) => etatAvecTitre(etatLien, bien.adresse)}
            />
          )}
          {position !== null && (
            <p className="text-center text-sm text-encre-douce tabular-nums" aria-live="polite">
              {position}
            </p>
          )}
          <Pagination pagination={pagination} quoi="biens" />
        </div>
      )}
    </>
  )
}
