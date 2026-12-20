import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import { libelleSuivants } from '../components/pagination'
import Tuile from '../components/Tuile'
import { libelleTypeActivite } from '../features/activites/activites'
import { communeBien, type Bien } from '../features/biens/biens'
import PastilleStatut from '../features/biens/PastilleStatut'
import type { HabitantsZone } from '../features/carte/habitants-zone'
import { useHabitantsZone } from '../features/carte/habitants-zone'
import ReperesInsee from '../features/carte/ReperesInsee'
import FenetreCampagne from '../features/campagnes/FenetreCampagne'
import { rectangleDuContour } from '../features/zones/contour'
import FenetreZone from '../features/zones/FenetreZone'
import {
  useAppartenances,
  useBiensConnus,
  useRuesTraversees,
  useZones,
} from '../features/zones/lecture-zones'
import {
  biensConnusEnTete,
  biensParSituation,
  biensParStatut,
  derniereActionCourte,
  detailRueTraversee,
  pointsDeLaFiche,
  sousTitreZone,
  zonesDeLaRue,
} from '../features/zones/liste-zones'
import {
  cheminZone,
  deduireImbrication,
  lireBiensRue,
  libelleTypeZone,
  retirerZone,
  SYNTHESE_VIDE,
  zonesQuiContiennent,
  type BienRue,
  type RueTraversee,
  type SyntheseZone,
  type Zone,
} from '../features/zones/zones'
import { dateDuJour, depuisQuand, ecartJours } from '../lib/dates'
import { etatAvecTitre, titreTransmis } from '../lib/navigation'
import { accorder, formaterNombre } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

// La carte (Leaflet) ne se charge qu'à l'ouverture de la fiche d'une zone dessinée.
const CarteZone = lazy(() => import('../features/carte/CarteZone'))

type LectureBiens =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; biens: BienRue[] }

/** Une page de rues ou de biens : dix à la fois, puis « Afficher les 10 suivantes ». */
const PAR_PAGE = 10
/** Dans la vue d'ensemble, les premiers biens seulement. */
const BIENS_EN_APERCU = 6
/** Dans la vue d'ensemble d'une rue, les premiers biens. */
const RUES_EN_APERCU = 4

/** Le dernier échange d'un bien, en mots : « Appel, il y a 3 jours : « Rappeler en mars » ». */
function phraseEchange(bien: BienRue, aujourdhui: string): string {
  if (bien.dernier_echange_le === null) return 'Aucun échange'
  const quand = depuisQuand(ecartJours(bien.dernier_echange_le, aujourdhui))
  const type =
    bien.dernier_echange_type === null ? '' : `${libelleTypeActivite(bien.dernier_echange_type)}, `
  const texte = (bien.dernier_echange_texte ?? '').trim().replace(/\s+/g, ' ')
  return `${type}${quand}${texte === '' ? '' : ` : ${texte}`}`
}

/** Les biens connus d'une rue, dans l'ordre des numéros (lus une fois par la fiche). */
function useBiensRue(zone: Zone | undefined): LectureBiens {
  const [lecture, setLecture] = useState<LectureBiens>({ phase: 'chargement' })
  const zoneId = zone?.type === 'rue' ? zone.id : null
  useEffect(() => {
    if (zoneId === null) return
    let actif = true
    void lireBiensRue(exigerSupabase(), zoneId).then((resultat) => {
      if (!actif) return
      setLecture(
        resultat.ok
          ? { phase: 'pret', biens: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [zoneId])
  return lecture
}

/** Le bas d'une liste montrée dix par dix : « 1 à 10 sur 14 » et « Afficher les 4 dernières ». */
function Suivants({
  montres,
  total,
  feminin,
  onPlus,
}: {
  montres: number
  total: number
  feminin: boolean
  onPlus: () => void
}) {
  const libelle = libelleSuivants(
    montres,
    PAR_PAGE,
    { total, lues: total, resteALire: false },
    feminin,
  )
  if (libelle === null) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-encre-douce tabular-nums" aria-live="polite">
        1 à {montres} sur {total}
      </p>
      <Bouton variante="secondaire" onClick={onPlus}>
        {libelle}
      </Bouton>
    </div>
  )
}

/** Une rue traversée par la zone : « 8 biens · dernière action il y a 2 j », vers sa fiche. */
function LigneRueTraversee({
  rue,
  synthese,
  aujourdhui,
}: {
  rue: RueTraversee
  synthese: SyntheseZone
  aujourdhui: string
}) {
  return (
    <LigneListe
      icone="lieu"
      titre={rue.nom}
      titreSurDeuxLignes
      titreFiche={rue.nom}
      detail={detailRueTraversee(rue.biensDansLaZone, synthese, aujourdhui)}
      sousDetail={rue.commune === '' ? undefined : rue.commune}
      vers={cheminZone(rue.id)}
      etat={etatAvecTitre(null, rue.nom)}
    />
  )
}

/** Un bien connu de la zone : son adresse, sa commune et son statut. */
function LigneBienZone({ bien }: { bien: Bien }) {
  return (
    <LigneListe
      icone="biens"
      titre={[bien.adresse, bien.complement].filter((m) => m !== '').join(', ')}
      titreSurDeuxLignes
      titreFiche={bien.adresse}
      detail={communeBien(bien)}
      finDetail={<PastilleStatut statut={bien.statut} />}
      vers={`/biens/${bien.id}`}
    />
  )
}

/** Un bien connu de la rue, avec son statut et son dernier échange. */
function LigneBienRue({ bien, aujourdhui }: { bien: BienRue; aujourdhui: string }) {
  return (
    <LigneListe
      icone="biens"
      titre={[bien.adresse, bien.complement].filter((m) => m !== '').join(', ')}
      titreSurDeuxLignes
      titreFiche={bien.adresse}
      detail={phraseEchange(bien, aujourdhui)}
      finDetail={<PastilleStatut statut={bien.statut} />}
      vers={`/biens/${bien.bien_id}`}
    />
  )
}

/**
 * La fiche d'une zone (étape I.4, maquette « Prospection par zones dessinées »). Une zone
 * dessinée : fil « Zones › Thabor », sous-titre « Tracé à la main · 18 rues · dans Rennes
 * centre », « Nouvelle campagne ici » (principale), « Modifier le tracé » (la carte sur son
 * contour), « … » (Modifier, Archiver). Onglets : Vue d'ensemble (tuiles, carte, biens par
 * situation, biens connus), Rues (« Rues traversées », calculées), Notes ; dans l'adresse
 * (`?onglet=rues`). Les chiffres sont ceux de la carte (`zone_biens`). « Dans : … » est déduit
 * des biens. La même adresse ouvre la fiche d'une rue (biens par numéro), atteinte depuis les
 * rues traversées, un bien, une campagne ou le mode terrain, sans fil vers la liste des zones.
 * Un secteur ou un quartier d'avant la reprise garde une fiche réduite, avec un renvoi vers la
 * conversion.
 */
export default function FicheZone() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const { lecture, relire } = useZones()
  const appartenances = useAppartenances()
  const [modification, setModification] = useState(false)
  const [campagne, setCampagne] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  // Une autre zone ouverte depuis celle-ci repart des premières lignes.
  const [affichage, setAffichage] = useState({ id, montres: PAR_PAGE })
  const montres = affichage.id === id ? affichage.montres : PAR_PAGE
  const montrerPlus = () => setAffichage({ id, montres: montres + PAR_PAGE })

  const zone = lecture.phase === 'pret' ? lecture.zones.find((z) => z.id === id) : undefined
  const estDessinee = zone?.type === 'zone'
  const estRue = zone?.type === 'rue'
  const biensRue = useBiensRue(zone)
  // Les IRIS touchés et les habitants estimés (étape I.6) : le fichier ne se charge que pour
  // une zone dessinée.
  const habitantsZone = useHabitantsZone(zone?.contour ?? null, estDessinee)
  const ruesTraversees = useRuesTraversees(estDessinee ? id : null)

  const biensDeLaZone = useMemo(
    () => (appartenances.phase === 'pret' ? appartenances.biensParZone.get(id) : undefined),
    [appartenances, id],
  )
  // Ce qui se déduit des biens : la zone qui contient celle-ci, ou les zones qui contiennent la rue.
  const contenantes = useMemo(() => {
    if (lecture.phase !== 'pret' || appartenances.phase !== 'pret') return null
    const dessinees = lecture.zones.filter((z) => z.type === 'zone' && z.archived_at === null)
    if (estRue) {
      return zonesDeLaRue(id, appartenances.points, appartenances.biensParZone)
        .map((zoneId) => dessinees.find((z) => z.id === zoneId))
        .filter((z): z is Zone => z !== undefined)
        .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true }))
    }
    const parents = deduireImbrication(dessinees, appartenances.biensParZone)
    return zonesQuiContiennent(id, parents)
      .map((zoneId) => dessinees.find((z) => z.id === zoneId))
      .filter((z): z is Zone => z !== undefined)
  }, [lecture, appartenances, id, estRue])
  const idsConnus = useMemo(
    () =>
      appartenances.phase === 'pret' && biensDeLaZone !== undefined
        ? biensConnusEnTete(appartenances.points, biensDeLaZone, BIENS_EN_APERCU)
        : [],
    [appartenances, biensDeLaZone],
  )
  const biensConnus = useBiensConnus(estDessinee ? idsConnus : [])
  const situations = useMemo(
    () =>
      appartenances.phase === 'pret' && biensDeLaZone !== undefined
        ? biensParSituation(appartenances.points, biensDeLaZone)
        : [],
    [appartenances, biensDeLaZone],
  )
  const pointsCarte = useMemo(
    () =>
      appartenances.phase === 'pret' && zone !== undefined && estDessinee
        ? pointsDeLaFiche(
            appartenances.points,
            biensDeLaZone ?? new Set<string>(),
            rectangleDuContour(zone.contour),
          )
        : [],
    [appartenances, biensDeLaZone, zone, estDessinee],
  )

  const titreProvisoire = titreTransmis(state) ?? 'Zone'
  const fil = (titre: string) => [{ libelle: 'Zones', vers: '/zones' }, { libelle: titre }]

  if (lecture.phase !== 'pret') {
    return (
      <Page
        titre={titreProvisoire}
        enTete={<EnTetePage titre={titreProvisoire} fil={fil(titreProvisoire)} />}
      >
        {lecture.phase === 'chargement' ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">La zone n’a pas pu être lue. {lecture.message}</Message>
        )}
      </Page>
    )
  }

  const { syntheses } = lecture
  if (zone === undefined) {
    return (
      <Page
        titre="Zone introuvable"
        enTete={<EnTetePage titre="Zone introuvable" fil={fil('Zone introuvable')} />}
      >
        <EtatVide icone="lieu" titre="Cette zone n’existe plus">
          Elle a peut-être été retirée.
        </EtatVide>
      </Page>
    )
  }

  const synthese = syntheses.get(id) ?? SYNTHESE_VIDE
  const ancienne = zone.type === 'secteur' || zone.type === 'quartier'
  const action = derniereActionCourte(synthese, aujourdhui)
  const statuts = biensParStatut(synthese.parStatut)
  const retirable = !estRue || synthese.biens === 0
  const nombreBiensRue = biensRue.phase === 'pret' ? biensRue.biens.length : null
  const nombreRues = ruesTraversees.phase === 'pret' ? ruesTraversees.rues.length : null
  const libelleRetrait = estRue ? 'Retirer la rue' : 'Archiver la zone'

  async function retirer() {
    if (zone === undefined) return
    setErreur(null)
    const resultat = await retirerZone(exigerSupabase(), zone.id)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', estRue ? 'Rue retirée' : 'Zone archivée')
    navigate('/zones', { replace: true })
  }

  const liensZones = (zones: readonly Zone[]) =>
    zones.map((z, rang) => (
      <span key={z.id}>
        {rang > 0 && ', '}
        <Link
          to={cheminZone(z.id)}
          state={etatAvecTitre(null, z.nom)}
          className="font-medium text-accent-fort underline-offset-2 hover:underline"
        >
          {z.nom}
        </Link>
      </span>
    ))

  // Une zone dessinée : « Dans : Rennes centre » (déduit). Une rue : « Rue · commune » puis les
  // zones qui la contiennent.
  const surtitre = estRue ? (
    <>
      {libelleTypeZone(zone.type)}
      {zone.commune !== '' && ` · ${zone.commune}`}
      {contenantes !== null && contenantes.length > 0 && (
        <>
          {' · dans '}
          {liensZones(contenantes)}
        </>
      )}
    </>
  ) : estDessinee && contenantes !== null && contenantes.length > 0 ? (
    <>Dans : {liensZones(contenantes)}</>
  ) : ancienne ? (
    <>
      {libelleTypeZone(zone.type)}
      {zone.commune !== '' && ` · ${zone.commune}`}
    </>
  ) : undefined

  const sousTitre = estDessinee
    ? sousTitreZone({
        rues: nombreRues,
        parentNom: contenantes?.[0]?.nom ?? null,
        commune: zone.commune,
      })
    : undefined

  const optionsOnglets = [
    {
      valeur: 'chiffres' as const,
      libelle: estRue
        ? 'La rue en chiffres'
        : estDessinee
          ? 'Vue d’ensemble'
          : 'La zone en chiffres',
    },
    estRue
      ? { valeur: 'biens' as const, libelle: 'Biens', compteur: nombreBiensRue }
      : { valeur: 'rues' as const, libelle: 'Rues', compteur: nombreRues },
    { valeur: 'notes' as const, libelle: 'Notes' },
  ].filter((o) => !(ancienne && o.valeur === 'rues'))

  return (
    <Page
      titre={zone.nom}
      enTete={
        <EnTetePage
          titre={zone.nom}
          fil={estRue ? undefined : fil(zone.nom)}
          surtitre={surtitre}
          sousTitre={sousTitre}
          autresActions={
            estDessinee ? (
              <Bouton variante="secondaire" onClick={() => navigate(`/carte?tracer=${zone.id}`)}>
                Modifier le tracé
              </Bouton>
            ) : undefined
          }
          action={
            <Bouton icone="ajouter" onClick={() => setCampagne(true)}>
              Nouvelle campagne ici
            </Bouton>
          }
          menu={{
            libelle: `Actions sur ${zone.nom}`,
            elements: [
              { libelle: 'Modifier', icone: 'modifier', onChoisir: () => setModification(true) },
              {
                libelle: retirable ? libelleRetrait : 'Retirer : impossible, la rue a des biens',
                icone: 'archiver',
                onChoisir: () => void retirer(),
                danger: true,
                desactive: !retirable,
              },
            ],
          }}
        />
      }
    >
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      {ancienne && (
        <div className="flex flex-col gap-3 rounded-2xl bg-accent-doux p-4 text-accent-fort ring-1 ring-accent-texte/20 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-base font-semibold">
            Ce {zone.type} n’est pas encore une zone dessinée.
            <span className="block text-sm font-normal">
              Convertissez-le : il garde son nom, ses notes et ses campagnes.
            </span>
          </p>
          <LienBouton icone="zones" vers="/zones/reprise" variante="principal">
            Convertir mes zones
          </LienBouton>
        </div>
      )}

      <OngletsPage
        libelle="Rubriques de la zone"
        id="zone-onglet"
        defaut="chiffres"
        options={optionsOnglets}
      >
        {(onglet) =>
          onglet === 'notes' ? (
            <Carte titre="Notes">
              {zone.notes === '' ? (
                <div className="flex flex-col items-start gap-3">
                  <p className="text-base text-encre-douce">
                    Aucune note. Notez ici ce qui compte pour la zone : rythme des passages,
                    commerces, copropriétés à suivre.
                  </p>
                  <Bouton
                    variante="secondaire"
                    icone="modifier"
                    onClick={() => setModification(true)}
                  >
                    Écrire une note
                  </Bouton>
                </div>
              ) : (
                <div className="flex flex-col items-start gap-3">
                  <p className="text-base whitespace-pre-line text-encre">{zone.notes}</p>
                  <Bouton variante="discret" icone="modifier" onClick={() => setModification(true)}>
                    Modifier
                  </Bouton>
                </div>
              )}
            </Carte>
          ) : onglet === 'rues' ? (
            <section className="flex flex-col gap-3" aria-label="Rues traversées">
              <h2 className="text-lg font-bold tracking-tight text-encre">Rues traversées</h2>
              {ruesTraversees.phase === 'chargement' ? (
                <EtatChargement />
              ) : ruesTraversees.phase === 'erreur' ? (
                <Message genre="erreur">
                  Les rues n’ont pas pu être lues. {ruesTraversees.message}
                </Message>
              ) : ruesTraversees.rues.length === 0 ? (
                <EtatVide icone="lieu" titre="Aucune rue dans cette zone pour l’instant">
                  Les rues sont celles où au moins un bien placé est dans le tracé.
                </EtatVide>
              ) : (
                <>
                  <Liste>
                    {ruesTraversees.rues.slice(0, montres).map((rue) => (
                      <LigneRueTraversee
                        key={rue.id}
                        rue={rue}
                        synthese={syntheses.get(rue.id) ?? SYNTHESE_VIDE}
                        aujourdhui={aujourdhui}
                      />
                    ))}
                  </Liste>
                  <Suivants
                    montres={Math.min(montres, ruesTraversees.rues.length)}
                    total={ruesTraversees.rues.length}
                    feminin
                    onPlus={montrerPlus}
                  />
                </>
              )}
              <p className="text-sm text-encre-douce">
                Rien à tenir à jour : une nouvelle rue ou un nouveau bien entre tout seul dans la
                zone dès qu’il est dans le contour.
              </p>
            </section>
          ) : onglet === 'biens' ? (
            <section className="flex flex-col gap-3" aria-label="Biens connus de la rue">
              {biensRue.phase === 'chargement' ? (
                <EtatChargement />
              ) : biensRue.phase === 'erreur' ? (
                <Message genre="erreur">
                  Les biens de la rue n’ont pas pu être lus. {biensRue.message}
                </Message>
              ) : biensRue.biens.length === 0 ? (
                <p className="text-base text-encre-douce">
                  Aucun bien connu dans cette rue. Un bien saisi à cette adresse viendra s’y ranger.
                </p>
              ) : (
                <>
                  <Liste>
                    {biensRue.biens.slice(0, montres).map((bien) => (
                      <LigneBienRue key={bien.bien_id} bien={bien} aujourdhui={aujourdhui} />
                    ))}
                  </Liste>
                  <Suivants
                    montres={Math.min(montres, biensRue.biens.length)}
                    total={biensRue.biens.length}
                    feminin={false}
                    onPlus={montrerPlus}
                  />
                </>
              )}
            </section>
          ) : (
            <div className="flex flex-col gap-5">
              <Tuiles
                synthese={synthese}
                action={action}
                avecVentes={!estDessinee}
                habitants={estDessinee ? habitantsZone : null}
              />
              {!estDessinee && (
                <p className="-mt-2 text-sm text-encre-douce">
                  {accorder(synthese.contacts, 'contact lié', 'contacts liés')}.
                </p>
              )}

              {estDessinee ? (
                <>
                  <Carte titre="La zone sur la carte">
                    {appartenances.phase === 'chargement' ? (
                      <EtatChargement libelle="Chargement de la carte…" />
                    ) : appartenances.phase === 'erreur' ? (
                      <Message genre="erreur">
                        Les biens de la zone n’ont pas pu être lus. {appartenances.message}
                      </Message>
                    ) : (
                      <Suspense fallback={<EtatChargement libelle="Chargement de la carte…" />}>
                        <CarteZone
                          zoneId={zone.id}
                          contour={zone.contour}
                          points={pointsCarte}
                          libelle={`Carte : le contour de ${zone.nom} et ses biens`}
                        />
                      </Suspense>
                    )}
                  </Carte>
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <Carte titre="Biens par situation">
                      {situations.length === 0 ? (
                        <p className="text-base text-encre-douce">Aucun bien connu dans la zone.</p>
                      ) : (
                        <BarresDeRepartition
                          lignes={situations.map((s) => ({
                            cle: s.categorie,
                            libelle: s.libelle,
                            nombre: s.nombre,
                            part: s.part,
                          }))}
                        />
                      )}
                    </Carte>
                    <Carte titre="Biens connus">
                      {biensConnus.phase === 'chargement' ? (
                        <p className="text-base text-encre-douce">Chargement…</p>
                      ) : biensConnus.phase === 'erreur' ? (
                        <p className="text-base text-encre-douce">
                          Les biens n’ont pas pu être lus.
                        </p>
                      ) : biensConnus.biens.length === 0 ? (
                        <p className="text-base text-encre-douce">Aucun bien connu dans la zone.</p>
                      ) : (
                        <ApercuLignes
                          lignes={biensConnus.biens.map((bien) => (
                            <LigneBienZone key={bien.id} bien={bien} />
                          ))}
                          reste={synthese.biens - biensConnus.biens.length}
                          mot={['l’autre bien', 'autres biens']}
                          onglet={null}
                        />
                      )}
                    </Carte>
                  </div>
                  <ReperesInsee
                    habitants={habitantsZone}
                    onVoirSurLaCarte={() => navigate(`/carte?couche=iris&zone=${zone.id}`)}
                  />
                </>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <Carte titre="Biens par statut">
                    {statuts.length === 0 ? (
                      <p className="text-base text-encre-douce">Aucun bien connu dans la zone.</p>
                    ) : (
                      <BarresDeRepartition
                        lignes={statuts.map((s) => ({
                          cle: s.statut,
                          libelle: s.libelle,
                          nombre: s.nombre,
                          part: s.part,
                        }))}
                      />
                    )}
                  </Carte>
                  {estRue && (
                    <Carte titre="Biens connus">
                      {biensRue.phase !== 'pret' ? (
                        <p className="text-base text-encre-douce">
                          {biensRue.phase === 'chargement'
                            ? 'Chargement…'
                            : 'Les biens n’ont pas pu être lus.'}
                        </p>
                      ) : biensRue.biens.length === 0 ? (
                        <p className="text-base text-encre-douce">
                          Aucun bien connu dans cette rue.
                        </p>
                      ) : (
                        <ApercuLignes
                          lignes={biensRue.biens.slice(0, RUES_EN_APERCU).map((bien) => (
                            <LigneBienRue key={bien.bien_id} bien={bien} aujourdhui={aujourdhui} />
                          ))}
                          reste={biensRue.biens.length - RUES_EN_APERCU}
                          mot={['l’autre bien', 'autres biens']}
                          onglet="biens"
                        />
                      )}
                    </Carte>
                  )}
                </div>
              )}
            </div>
          )
        }
      </OngletsPage>

      <FenetreZone
        ouverte={modification}
        onFermer={() => setModification(false)}
        zone={zone}
        onEnregistree={() => {
          setModification(false)
          relire()
        }}
      />
      <FenetreCampagne
        ouverte={campagne}
        onFermer={() => setCampagne(false)}
        zones={lecture.zones}
        zoneInitiale={zone.id}
        onEnregistree={(creee) => {
          setCampagne(false)
          navigate(`/campagnes/${creee.id}`)
        }}
      />
    </Page>
  )
}

/** Les tuiles de la fiche : biens, mandats, contacts (ou ventes d'une rue) et dernière action. */
function Tuiles({
  synthese,
  action,
  avecVentes,
  habitants,
}: {
  synthese: SyntheseZone
  action: ReturnType<typeof derniereActionCourte>
  avecVentes: boolean
  /** Les habitants estimés (zone dessinée) ; `null` : pas de tuile. */
  habitants: HabitantsZone | null
}) {
  return (
    <div
      className={`grid grid-cols-2 gap-3 ${habitants === null ? 'md:grid-cols-4' : 'md:grid-cols-5'}`}
    >
      <Tuile valeur={formaterNombre(synthese.biens)} libelle="Biens connus" />
      <Tuile
        valeur={formaterNombre(synthese.mandats)}
        libelle={synthese.mandats > 1 ? 'Mandats signés' : 'Mandat signé'}
      />
      {avecVentes ? (
        <Tuile
          valeur={formaterNombre(synthese.ventes)}
          libelle={synthese.ventes > 1 ? 'Ventes' : 'Vente'}
        />
      ) : (
        <Tuile
          valeur={formaterNombre(synthese.contacts)}
          libelle={synthese.contacts > 1 ? 'Contacts' : 'Contact'}
        />
      )}
      {habitants !== null && (
        <Tuile
          valeur={
            habitants.phase === 'pret' && habitants.habitants !== null
              ? `≈ ${formaterNombre(habitants.habitants)}`
              : '—'
          }
          libelle="Habitants (estimés)"
          detail={
            habitants.phase === 'chargement'
              ? 'Chargement…'
              : habitants.phase === 'pret' && habitants.habitants !== null
                ? "Estimation d'après les IRIS"
                : 'Non disponible'
          }
        />
      )}
      <Tuile
        valeur={action === null ? '—' : `${action.jours} j`}
        libelle={action === null ? 'Aucune action notée' : 'Depuis la dernière action'}
        etat={action?.aReprendre === true ? 'surveiller' : 'neutre'}
        detail={
          action === null
            ? undefined
            : action.aReprendre
              ? `À reprendre · ${action.texte.split(' · ')[1] ?? 'action'}`
              : action.texte.split(' · ')[1]
        }
      />
    </div>
  )
}

/** Des barres de répartition : un libellé, un nombre et une barre proportionnelle. */
function BarresDeRepartition({
  lignes,
}: {
  lignes: readonly { cle: string; libelle: string; nombre: number; part: number }[]
}) {
  return (
    <ul className="flex flex-col gap-3">
      {lignes.map((s) => (
        <li key={s.cle} className="flex flex-col gap-1">
          <span className="flex items-baseline justify-between gap-3 text-base">
            <span className="text-encre">{s.libelle}</span>
            <span className="font-semibold text-encre tabular-nums">
              {formaterNombre(s.nombre)}
            </span>
          </span>
          <span aria-hidden className="h-1.5 rounded-full bg-creux">
            <span
              className="block h-1.5 rounded-full bg-encre-douce"
              style={{ width: `${Math.max(2, Math.round(s.part * 100))}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Les premières lignes d'une carte, puis « Voir les 2 autres », qui ouvre l'onglet (s'il y en a un). */
function ApercuLignes({
  lignes,
  reste,
  mot,
  onglet,
}: {
  lignes: ReactNode
  reste: number
  mot: [string, string]
  onglet: string | null
}) {
  return (
    <div className="-mx-2 flex flex-col gap-2">
      <ul className="flex flex-col">{lignes}</ul>
      {reste > 0 &&
        (onglet === null ? (
          <p className="mx-2 text-sm text-encre-douce">
            {reste === 1 ? `Et ${mot[0]} dans la zone.` : `Et ${reste} ${mot[1]} dans la zone.`}
          </p>
        ) : (
          <Link
            to={`?onglet=${onglet}`}
            replace
            className="mx-2 inline-flex min-h-11 items-center self-start rounded-lg px-2 font-medium text-accent-fort hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
          >
            {reste === 1 ? `Voir ${mot[0]}` : `Voir les ${reste} ${mot[1]}`}
          </Link>
        ))}
    </div>
  )
}
