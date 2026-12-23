import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Message from '../../components/Message'
import SuiteListe from '../../components/SuiteListe'
import Tableau, { type ColonneAffichee } from '../../components/Tableau'
import Tuile from '../../components/Tuile'
import { dateDuJour } from '../../lib/dates'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { etatAvecTitre } from '../../lib/navigation'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { nomComplet } from '../contacts/contacts'
import { useMandatsActifs } from './lecture-mandats-actifs'
import {
  lirePageMandatsTermines,
  MAX_MANDATS_ACTIFS,
  TAILLE_PAGE_MANDATS,
  type MandatAffiche,
} from './mandats'
import { libelleTypeMandat, phraseFinMandat, titreFicheMandat } from './regles-mandat'
import type { SuiviLu } from './suivi-mandats'
import {
  celluleCompteRendu,
  celluleFinMandat,
  celluleMiseEnVente,
  compterTuiles,
  mandatDansTuile,
  type CelluleMandat,
  type TuileMandats,
} from './tableau-mandats'

const lireTermines: LecteurPage<MandatAffiche> = (_cle, debut, compter) =>
  lirePageMandatsTermines(exigerSupabase(), { debut, compter })

const COULEUR_TON: Record<CelluleMandat['ton'], string> = {
  neutre: '',
  alerte: 'font-medium text-alerte',
  danger: 'font-medium text-danger',
}

/** Une cellule courte : le texte en couleur, la phrase entière pour les lecteurs d'écran. */
function Cellule({ cellule }: { cellule: CelluleMandat | null }) {
  if (cellule === null) return null
  return (
    <span className={COULEUR_TON[cellule.ton]} title={cellule.annonce}>
      <span aria-hidden="true">{cellule.texte}</span>
      <span className="sr-only">{cellule.annonce}</span>
    </span>
  )
}

/** « 5 place Hoche » en gras, le vendeur en gris dessous. */
function BienEtVendeur({ affiche }: { affiche: MandatAffiche }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate">{titreFicheMandat(affiche.bien)}</span>
      {affiche.contact !== null && (
        <span className="truncate text-sm font-normal text-encre-douce">
          {nomComplet(affiche.contact)}
        </span>
      )}
    </span>
  )
}

function Numero({ affiche }: { affiche: MandatAffiche }) {
  const numero = affiche.mandat.numero.trim()
  return numero === '' ? (
    <span className="text-encre-douce">À noter</span>
  ) : (
    <span className="tabular-nums">{numero}</span>
  )
}

const colonnesCommunes: ColonneAffichee<MandatAffiche>[] = [
  {
    cle: 'bien',
    titre: 'Bien et vendeur',
    largeur: '24%',
    rendu: (affiche) => <BienEtVendeur affiche={affiche} />,
  },
  {
    cle: 'numero',
    titre: 'N° registre',
    largeur: '12%',
    masqueeTablette: true,
    rendu: (affiche) => <Numero affiche={affiche} />,
  },
  {
    cle: 'type',
    titre: 'Type',
    largeur: '11%',
    masqueeTablette: true,
    rendu: (affiche) => libelleTypeMandat(affiche.mandat.type),
  },
  {
    cle: 'prix',
    titre: 'Prix',
    largeur: '12%',
    droite: true,
    rendu: (affiche) => formaterPrix(affiche.mandat.prix_vente),
  },
]

/** Les colonnes du tableau des mandats en cours. */
function colonnesActifs(
  aujourdhui: string,
  suivis: ReadonlyMap<string, SuiviLu>,
  biensAvecPhoto: ReadonlySet<string> | null,
): ColonneAffichee<MandatAffiche>[] {
  return [
    ...colonnesCommunes,
    {
      cle: 'fin',
      titre: 'Fin du mandat',
      largeur: '14%',
      rendu: (affiche) => (
        <Cellule
          cellule={celluleFinMandat(
            affiche.mandat,
            {
              etapeVente: suivis.get(affiche.id)?.etapeVente ?? null,
              statutBien: affiche.bien?.statut ?? null,
            },
            aujourdhui,
          )}
        />
      ),
    },
    {
      cle: 'mise_en_vente',
      titre: 'Mise en vente',
      largeur: '14%',
      rendu: (affiche) => {
        const suivi = suivis.get(affiche.id)
        return (
          <Cellule
            cellule={celluleMiseEnVente(
              {
                mandat: affiche.mandat,
                bien: affiche.bien,
                aPhoto: biensAvecPhoto === null ? null : biensAvecPhoto.has(affiche.mandat.bien_id),
                checklist: suivi?.miseEnVente ?? null,
              },
              aujourdhui,
            )}
          />
        )
      },
    },
    {
      cle: 'compte_rendu',
      titre: 'Compte rendu',
      largeur: '13%',
      rendu: (affiche) => {
        const suivi = suivis.get(affiche.id)
        return suivi === undefined ? null : (
          <Cellule cellule={celluleCompteRendu(suivi.compteRendu)} />
        )
      },
    },
  ]
}

/** Les colonnes du tableau des mandats terminés : leur fin en toutes lettres. */
function colonnesTermines(aujourdhui: string): ColonneAffichee<MandatAffiche>[] {
  return [
    ...colonnesCommunes,
    {
      cle: 'fin',
      titre: 'Fin du mandat',
      largeur: '39%',
      rendu: (affiche) => phraseFinMandat(affiche.mandat, aujourdhui),
    },
  ]
}

const TUILES: readonly { tuile: TuileMandats; libelle: string }[] = [
  { tuile: 'tous', libelle: 'Mandats actifs' },
  { tuile: 'exclusifs', libelle: 'Exclusifs' },
  { tuile: 'echus', libelle: 'Échu à traiter' },
  { tuile: 'fin_du_mois', libelle: 'Finissent dans le mois' },
]

const VIDES: Record<Exclude<TuileMandats, 'tous'>, string> = {
  exclusifs: 'Aucun mandat exclusif en cours.',
  echus: 'Aucun mandat échu : chaque mandat en cours a encore du temps devant lui.',
  fin_du_mois: 'Aucun mandat ne finit dans les 30 prochains jours.',
}

type Props = {
  tuile: TuileMandats
  onTuile: (tuile: TuileMandats) => void
  /** Les mandats terminés plutôt que ceux en cours. */
  termines: boolean
  onTermines: (termines: boolean) => void
}

/**
 * La vue Mandats sur tablette et ordinateur (étape H.9, maquette b02) : quatre tuiles
 * (Mandats actifs, Exclusifs, Échu à traiter, Finissent dans le mois) qui filtrent le
 * tableau ; une ligne par mandat en cours, la fin la plus proche d'abord, qui ouvre la fiche
 * du mandat. Les mandats terminés se consultent sous le tableau. Le téléphone garde la liste
 * (`ListeMandats`).
 */
export default function TableauMandats({ tuile, onTuile, termines, onTermines }: Props) {
  const aujourdhui = dateDuJour()
  const { etat, suivis, biensAvecPhoto } = useMandatsActifs(true)

  if (termines) {
    return <MandatsTermines aujourdhui={aujourdhui} onRevenir={() => onTermines(false)} />
  }

  const lienTermines = (
    <div className="self-start">
      <Bouton variante="discret" icone="archiver" onClick={() => onTermines(true)}>
        Voir les mandats terminés
      </Bouton>
    </div>
  )

  if (etat.phase === 'chargement') return <EtatChargement libelle="Lecture des mandats…" />
  if (etat.phase === 'erreur') {
    return <Message genre="erreur">Les mandats n'ont pas pu être lus. {etat.message}</Message>
  }
  if (etat.mandats.length === 0) {
    return (
      <>
        <EtatVide icone="document" titre="Aucun mandat en cours">
          Un mandat se note en passant un projet de vente à « Mandat signé », dans Projets.
        </EtatVide>
        {lienTermines}
      </>
    )
  }

  const chiffres = compterTuiles(
    etat.mandats.map((affiche) => affiche.mandat),
    aujourdhui,
  )
  const lignes = etat.mandats.filter((affiche) =>
    mandatDansTuile(affiche.mandat, tuile, aujourdhui),
  )

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {TUILES.map(({ tuile: valeur, libelle }) => (
          <Tuile
            key={valeur}
            valeur={chiffres[valeur]}
            libelle={libelle}
            etat={
              valeur === 'echus' && chiffres.echus > 0
                ? 'retard'
                : valeur === 'fin_du_mois' && chiffres.fin_du_mois > 0
                  ? 'surveiller'
                  : 'neutre'
            }
            choisie={tuile === valeur}
            // Toucher la tuile choisie revient à tous les mandats.
            onChoisir={() => onTuile(tuile === valeur ? 'tous' : valeur)}
          />
        ))}
      </div>
      {lignes.length === 0 && tuile !== 'tous' ? (
        <EtatVide
          icone="succes"
          titre="Rien dans cette tuile"
          action={
            <Bouton variante="secondaire" onClick={() => onTuile('tous')}>
              Voir tous les mandats
            </Bouton>
          }
        >
          {VIDES[tuile]}
        </EtatVide>
      ) : (
        <Tableau
          libelle="Mandats en cours, la fin la plus proche d’abord"
          serreTablette
          colonnes={colonnesActifs(aujourdhui, suivis, biensAvecPhoto)}
          lignes={lignes}
          versLigne={(affiche) => `/mandats/${affiche.id}`}
          etatLigne={(affiche) => etatAvecTitre(undefined, titreFicheMandat(affiche.bien))}
        />
      )}
      {etat.tronque && (
        <p className="text-sm text-encre-douce">
          Seuls les {MAX_MANDATS_ACTIFS} premiers mandats sont affichés.
        </p>
      )}
      {lienTermines}
    </>
  )
}

/** Les mandats vendus, expirés ou résiliés, les plus récents d'abord, 50 à la fois. */
function MandatsTermines({ aujourdhui, onRevenir }: { aujourdhui: string; onRevenir: () => void }) {
  const termines = useListePaginee('termines', lireTermines, TAILLE_PAGE_MANDATS)
  const retour = (
    <div className="self-start">
      <Bouton variante="discret" icone="retour" onClick={onRevenir}>
        Revenir aux mandats en cours
      </Bouton>
    </div>
  )
  if (termines.chargement) return <EtatChargement libelle="Lecture des mandats…" />
  if (termines.erreur !== null) {
    return <Message genre="erreur">Les mandats n'ont pas pu être lus. {termines.erreur}</Message>
  }
  return (
    <>
      {retour}
      {termines.lignes.length === 0 ? (
        <EtatVide icone="document" titre="Aucun mandat terminé">
          Les mandats vendus, expirés ou résiliés s’afficheront ici.
        </EtatVide>
      ) : (
        <>
          <Tableau
            libelle="Mandats terminés, les plus récents d’abord"
            colonnes={colonnesTermines(aujourdhui)}
            lignes={termines.lignes}
            versLigne={(affiche) => `/mandats/${affiche.id}`}
            etatLigne={(affiche) => etatAvecTitre(undefined, titreFicheMandat(affiche.bien))}
          />
          <SuiteListe
            resteALire={termines.resteALire}
            suiteEnCours={termines.suiteEnCours}
            erreurSuite={termines.erreurSuite}
            chargerSuite={termines.chargerSuite}
          />
        </>
      )}
    </>
  )
}
