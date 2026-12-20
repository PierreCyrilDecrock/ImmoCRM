import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampChoix from '../components/ChampChoix'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import { libelleSuivants } from '../components/pagination'
import Tuile from '../components/Tuile'
import { libelleTypeActivite } from '../features/activites/activites'
import PastilleStatut from '../features/biens/PastilleStatut'
import FenetreCampagne from '../features/campagnes/FenetreCampagne'
import FenetreRegrouper from '../features/zones/FenetreRegrouper'
import FenetreZone from '../features/zones/FenetreZone'
import { useRuesDeLaZone, useZones } from '../features/zones/lecture-zones'
import {
  biensParStatut,
  derniereActionCourte,
  detailRueDeZone,
  detailZone,
  ruesDeLaFiche,
} from '../features/zones/liste-zones'
import {
  ancetresZone,
  aplatirArbre,
  construireArbre,
  lireBiensRue,
  libelleTypeZone,
  modifierZone,
  parentsPossibles,
  retirerZone,
  SYNTHESE_VIDE,
  type BienRue,
  type NoeudZone,
  type Zone,
} from '../features/zones/zones'
import { dateDuJour, depuisQuand, ecartJours } from '../lib/dates'
import { etatAvecTitre, titreTransmis } from '../lib/navigation'
import { accorder, formaterNombre } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type LectureBiens =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; biens: BienRue[] }

/** Une page de rues ou de biens : dix à la fois, puis « Afficher les 10 suivantes ». */
const PAR_PAGE = 10
/** Dans la vue « La zone en chiffres », les premières rues seulement. */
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

/** Une rue (ou un quartier, dans un secteur) de la zone. */
function LigneRue({ noeud, aujourdhui }: { noeud: NoeudZone; aujourdhui: string }) {
  return (
    <LigneListe
      icone="lieu"
      titre={noeud.zone.nom}
      titreSurDeuxLignes
      titreFiche={noeud.zone.nom}
      detail={
        noeud.zone.type === 'rue'
          ? detailRueDeZone(noeud.synthese, aujourdhui)
          : `${detailZone(noeud)} · ${accorder(noeud.synthese.biens, 'bien')}`
      }
      vers={`/zones/${noeud.zone.id}`}
      etat={etatAvecTitre(null, noeud.zone.nom)}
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
 * La fiche d'une zone (étape H.14, maquette r03). En tête, le fil « Zones › Thabor », le type
 * et les zones qui la contiennent, puis « Regrouper des rues » (quartier, secteur) et
 * « Nouvelle campagne ici » (la fenêtre de création, la zone déjà choisie) ; Modifier et
 * Retirer dans « … ». Onglets : La zone en chiffres (tuiles, biens par statut, premières
 * rues), Rues (ou Biens, pour une rue), Notes ; dans l'adresse (`?onglet=rues`). Chiffres
 * sous-zones comprises.
 */
export default function FicheZone() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const { lecture, relire } = useZones()
  const [modification, setModification] = useState(false)
  const [regroupement, setRegroupement] = useState(false)
  const [campagne, setCampagne] = useState(false)
  const [rangement, setRangement] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  // Une autre zone ouverte depuis celle-ci repart des premières lignes.
  const [affichage, setAffichage] = useState({ id, montres: PAR_PAGE })
  const montres = affichage.id === id ? affichage.montres : PAR_PAGE
  const montrerPlus = () => setAffichage({ id, montres: montres + PAR_PAGE })

  const zone = lecture.phase === 'pret' ? lecture.zones.find((z) => z.id === id) : undefined
  const biensRue = useBiensRue(zone)
  // Une zone dessinée n'a pas de rues rangées dessous : ses rues se calculent d'après son contour.
  const ruesDessinee = useRuesDeLaZone(
    lecture.phase === 'pret' ? lecture.zones : [],
    zone?.type === 'zone' ? zone.id : null,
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

  const { zones, syntheses } = lecture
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

  const noeud = aplatirArbre(construireArbre(zones, syntheses)).find((n) => n.zone.id === id)
  const synthese = noeud?.synthese ?? SYNTHESE_VIDE
  const enfants = noeud?.enfants ?? []
  const estDessinee = zone.type === 'zone'
  const rues = estDessinee
    ? aplatirArbre(construireArbre(zones, syntheses)).filter(
        (n) => n.zone.type === 'rue' && ruesDessinee.ids.includes(n.zone.id),
      )
    : noeud === undefined
      ? []
      : ruesDeLaFiche(noeud)
  const ancetres = ancetresZone(zone, zones)
  const statuts = biensParStatut(synthese.parStatut)
  const action = derniereActionCourte(synthese, aujourdhui)
  const estRue = zone.type === 'rue'
  const retirable = estDessinee || (synthese.biens === 0 && enfants.length === 0)
  const nombreBiensRue = biensRue.phase === 'pret' ? biensRue.biens.length : null

  async function ranger(parentId: string) {
    if (zone === undefined) return
    setRangement(true)
    setErreur(null)
    const resultat = await modifierZone(exigerSupabase(), zone.id, {
      parent_id: parentId === '' ? null : parentId,
    })
    setRangement(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', parentId === '' ? 'Rue sortie de sa zone' : 'Rue rangée')
    relire()
  }

  async function retirer() {
    if (zone === undefined) return
    setErreur(null)
    const resultat = await retirerZone(exigerSupabase(), zone.id)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier(
      'succes',
      `${libelleTypeZone(zone.type)} retiré${zone.type === 'secteur' || zone.type === 'quartier' ? '' : 'e'}`,
    )
    navigate('/zones', { replace: true })
  }

  const surtitre = (
    <>
      {libelleTypeZone(zone.type)}
      {zone.commune !== '' && ` · ${zone.commune}`}
      {ancetres
        .slice()
        .reverse()
        .map((a) => (
          <span key={a.id}>
            {' · '}
            {libelleTypeZone(a.type).toLowerCase()}{' '}
            <Link
              to={`/zones/${a.id}`}
              className="font-medium text-accent-fort underline-offset-2 hover:underline"
            >
              {a.nom}
            </Link>
          </span>
        ))}
    </>
  )

  const optionsOnglets = [
    { valeur: 'chiffres' as const, libelle: estRue ? 'La rue en chiffres' : 'La zone en chiffres' },
    estRue
      ? { valeur: 'biens' as const, libelle: 'Biens', compteur: nombreBiensRue }
      : { valeur: 'rues' as const, libelle: 'Rues', compteur: rues.length },
    { valeur: 'notes' as const, libelle: 'Notes' },
  ]

  return (
    <Page
      titre={zone.nom}
      enTete={
        <EnTetePage
          titre={zone.nom}
          fil={fil(zone.nom)}
          surtitre={surtitre}
          autresActions={
            estRue ? undefined : estDessinee ? (
              <Bouton variante="secondaire" onClick={() => navigate(`/carte?tracer=${zone.id}`)}>
                Modifier le tracé
              </Bouton>
            ) : (
              <Bouton variante="secondaire" onClick={() => setRegroupement(true)}>
                Regrouper des rues
              </Bouton>
            )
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
                libelle: retirable
                  ? `Retirer ${zone.type === 'rue' ? 'la rue' : estDessinee ? 'la zone' : `le ${zone.type}`}`
                  : estRue
                    ? 'Retirer : impossible, la rue a des biens'
                    : 'Retirer : sortez d’abord ses zones',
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
            <section className="flex flex-col gap-3" aria-label="Rues de la zone">
              {rues.length === 0 && estDessinee ? (
                ruesDessinee.pret ? (
                  <EtatVide icone="lieu" titre="Aucune rue dans cette zone pour l’instant">
                    Les rues sont celles où au moins un bien placé est dans le tracé.
                  </EtatVide>
                ) : (
                  <EtatChargement />
                )
              ) : rues.length === 0 ? (
                <EtatVide
                  icone="lieu"
                  titre={zone.type === 'secteur' ? 'Secteur encore vide' : 'Quartier encore vide'}
                  action={
                    <Bouton icone="ajouter" onClick={() => setRegroupement(true)}>
                      Regrouper des rues
                    </Bouton>
                  }
                >
                  Cochez les rues qui en font partie : ses chiffres seront leur somme.
                </EtatVide>
              ) : (
                <>
                  <Liste>
                    {rues.slice(0, montres).map((n) => (
                      <LigneRue key={n.zone.id} noeud={n} aujourdhui={aujourdhui} />
                    ))}
                  </Liste>
                  <Suivants
                    montres={Math.min(montres, rues.length)}
                    total={rues.length}
                    feminin
                    onPlus={montrerPlus}
                  />
                </>
              )}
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
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Tuile valeur={formaterNombre(synthese.biens)} libelle="Biens connus" />
                <Tuile
                  valeur={formaterNombre(synthese.mandats)}
                  libelle={synthese.mandats > 1 ? 'Mandats signés' : 'Mandat signé'}
                />
                <Tuile
                  valeur={formaterNombre(synthese.ventes)}
                  libelle={synthese.ventes > 1 ? 'Ventes' : 'Vente'}
                />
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
              <p className="-mt-2 text-sm text-encre-douce">
                {accorder(synthese.contacts, 'contact lié', 'contacts liés')}
                {!estRue &&
                  enfants.length > 0 &&
                  ` · sous-zones comprises : les chiffres additionnent ceux de ses ${accorder(enfants.length, 'zone')}`}
                .
              </p>

              {estRue && (
                <ChampChoix
                  libelle="Rangée dans"
                  options={parentsPossibles('rue', zones)}
                  optionVide="Aucun quartier ni secteur"
                  value={zone.parent_id ?? ''}
                  disabled={rangement}
                  onChange={(e) => void ranger(e.target.value)}
                  aide={
                    parentsPossibles('rue', zones).length === 0
                      ? 'Créez d’abord un quartier ou un secteur (Zones → Nouvelle zone).'
                      : undefined
                  }
                />
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <Carte titre="Biens par statut">
                  {statuts.length === 0 ? (
                    <p className="text-base text-encre-douce">Aucun bien connu dans la zone.</p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {statuts.map((s) => (
                        <li key={s.statut} className="flex flex-col gap-1">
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
                  )}
                </Carte>

                {estRue ? (
                  <Carte titre="Biens connus">
                    {biensRue.phase !== 'pret' ? (
                      <p className="text-base text-encre-douce">
                        {biensRue.phase === 'chargement'
                          ? 'Chargement…'
                          : 'Les biens n’ont pas pu être lus.'}
                      </p>
                    ) : biensRue.biens.length === 0 ? (
                      <p className="text-base text-encre-douce">Aucun bien connu dans cette rue.</p>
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
                ) : (
                  <Carte titre={zone.type === 'secteur' ? 'Quartiers et rues' : 'Rues de la zone'}>
                    {rues.length === 0 ? (
                      <div className="flex flex-col items-start gap-3">
                        <p className="text-base text-encre-douce">
                          Aucune rue pour l’instant : regroupez celles qui en font partie.
                        </p>
                        <Bouton variante="secondaire" onClick={() => setRegroupement(true)}>
                          Regrouper des rues
                        </Bouton>
                      </div>
                    ) : (
                      <ApercuLignes
                        lignes={rues.slice(0, RUES_EN_APERCU).map((n) => (
                          <LigneRue key={n.zone.id} noeud={n} aujourdhui={aujourdhui} />
                        ))}
                        reste={rues.length - RUES_EN_APERCU}
                        mot={['l’autre rue', 'autres rues']}
                        onglet="rues"
                      />
                    )}
                  </Carte>
                )}
              </div>
            </div>
          )
        }
      </OngletsPage>

      <FenetreZone
        ouverte={modification}
        onFermer={() => setModification(false)}
        zones={zones}
        zone={zone}
        onEnregistree={() => {
          setModification(false)
          relire()
        }}
      />
      {!estRue && (
        <FenetreRegrouper
          ouverte={regroupement}
          onFermer={() => setRegroupement(false)}
          cible={zone}
          zones={zones}
          onRegroupees={() => {
            setRegroupement(false)
            relire()
          }}
        />
      )}
      <FenetreCampagne
        ouverte={campagne}
        onFermer={() => setCampagne(false)}
        zones={zones}
        zoneInitiale={zone.id}
        onEnregistree={(creee) => {
          setCampagne(false)
          navigate(`/campagnes/${creee.id}`)
        }}
      />
    </Page>
  )
}

/** Les premières lignes d'une carte, puis « Voir les 2 autres rues », qui ouvre l'onglet. */
function ApercuLignes({
  lignes,
  reste,
  mot,
  onglet,
}: {
  lignes: ReactNode
  reste: number
  mot: [string, string]
  onglet: string
}) {
  return (
    <div className="-mx-2 flex flex-col gap-2">
      <ul className="flex flex-col">{lignes}</ul>
      {reste > 0 && (
        <Link
          to={`?onglet=${onglet}`}
          replace
          className="mx-2 inline-flex min-h-11 items-center self-start rounded-lg px-2 font-medium text-accent-fort hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          {reste === 1 ? `Voir ${mot[0]}` : `Voir les ${reste} ${mot[1]}`}
        </Link>
      )}
    </div>
  )
}
