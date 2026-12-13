import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampChoix from '../components/ChampChoix'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import MenuActions from '../components/MenuActions'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import { libelleTypeActivite } from '../features/activites/activites'
import PastilleStatut from '../features/biens/PastilleStatut'
import FenetreRegrouper from '../features/zones/FenetreRegrouper'
import FenetreZone from '../features/zones/FenetreZone'
import LigneZone from '../features/zones/LigneZone'
import { useZones } from '../features/zones/lecture-zones'
import {
  ancetresZone,
  aplatirArbre,
  comptesStatuts,
  construireArbre,
  lireBiensRue,
  libelleTypeZone,
  modifierZone,
  parentsPossibles,
  phraseDerniereAction,
  retirerZone,
  SYNTHESE_VIDE,
  type BienRue,
  type Zone,
} from '../features/zones/zones'
import { dateDuJour, depuisQuand, ecartJours } from '../lib/dates'
import { titreTransmis } from '../lib/navigation'
import { accorder } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type LectureBiens =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; biens: BienRue[] }

/** Le dernier échange d'un bien, en mots : « Appel, il y a 3 jours : « Rappeler en mars » ». */
function phraseEchange(bien: BienRue, aujourdhui: string): string {
  if (bien.dernier_echange_le === null) return 'Aucun échange'
  const quand = depuisQuand(ecartJours(bien.dernier_echange_le, aujourdhui))
  const type =
    bien.dernier_echange_type === null ? '' : `${libelleTypeActivite(bien.dernier_echange_type)}, `
  const texte = (bien.dernier_echange_texte ?? '').trim().replace(/\s+/g, ' ')
  return `${type}${quand}${texte === '' ? '' : ` : ${texte}`}`
}

/** Les biens connus d'une rue, dans l'ordre des numéros, avec leur statut et leur dernier échange. */
function BiensDeLaRue({ zone, aujourdhui }: { zone: Zone; aujourdhui: string }) {
  const [lecture, setLecture] = useState<LectureBiens>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    void lireBiensRue(exigerSupabase(), zone.id).then((resultat) => {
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
  }, [zone.id])

  return (
    <section className="flex flex-col gap-3" aria-labelledby="biens-rue">
      <h2 id="biens-rue" className="text-lg font-semibold tracking-tight text-encre">
        Biens connus
        {lecture.phase === 'pret' && lecture.biens.length > 0 && (
          <span className="ml-2 text-base font-normal text-encre-douce tabular-nums">
            {lecture.biens.length}
          </span>
        )}
      </h2>
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">
          Les biens de la rue n’ont pas pu être lus. {lecture.message}
        </Message>
      ) : lecture.biens.length === 0 ? (
        <p className="text-base text-encre-douce">
          Aucun bien connu dans cette rue. Un bien saisi à cette adresse viendra s’y ranger.
        </p>
      ) : (
        <Liste>
          {lecture.biens.map((bien) => (
            <LigneListe
              key={bien.bien_id}
              icone="biens"
              titre={[bien.adresse, bien.complement].filter((m) => m !== '').join(', ')}
              titreSurDeuxLignes
              titreFiche={bien.adresse}
              detail={phraseEchange(bien, aujourdhui)}
              finDetail={<PastilleStatut statut={bien.statut} />}
              vers={`/biens/${bien.bien_id}`}
            />
          ))}
        </Liste>
      )}
    </section>
  )
}

/**
 * La fiche d'une zone. En tête, où elle se range et ses chiffres (biens par statut, contacts
 * liés, dernière action, mandats, ventes ; sous-zones comprises). Une rue liste ses biens
 * connus par numéro, et se range d'un geste dans un quartier ou un secteur ; un quartier ou
 * un secteur liste ses sous-zones et en regroupe d'autres.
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
  const [rangement, setRangement] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const titreProvisoire = titreTransmis(state) ?? 'Zone'
  const retour = { vers: '/plus/prospection/zones', libelle: 'Zones' }

  if (lecture.phase !== 'pret') {
    return (
      <Page titre={titreProvisoire} retour={retour}>
        {lecture.phase === 'chargement' ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">La zone n’a pas pu être lue. {lecture.message}</Message>
        )}
      </Page>
    )
  }

  const { zones, syntheses } = lecture
  const zone = zones.find((z) => z.id === id)
  if (zone === undefined) {
    return (
      <Page titre="Zone introuvable" retour={retour}>
        <EtatVide icone="lieu" titre="Cette zone n’existe plus">
          Elle a peut-être été retirée.
        </EtatVide>
      </Page>
    )
  }

  const noeud = aplatirArbre(construireArbre(zones, syntheses)).find((n) => n.zone.id === id)
  const synthese = noeud?.synthese ?? SYNTHESE_VIDE
  const enfants = noeud?.enfants ?? []
  const ancetres = ancetresZone(zone, zones)
  const statuts = comptesStatuts(synthese.parStatut)
  const action = phraseDerniereAction(synthese, aujourdhui)
  const estRue = zone.type === 'rue'
  const retirable = synthese.biens === 0 && enfants.length === 0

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
    notifier('succes', `${libelleTypeZone(zone.type)} retiré${zone.type === 'rue' ? 'e' : ''}`)
    navigate('/plus/prospection/zones', { replace: true })
  }

  return (
    <Page
      titre={zone.nom}
      retour={retour}
      actions={
        <MenuActions
          libelle={`Actions sur ${zone.nom}`}
          elements={[
            { libelle: 'Modifier', icone: 'modifier', onChoisir: () => setModification(true) },
            {
              libelle: retirable
                ? `Retirer ${zone.type === 'rue' ? 'la rue' : `le ${zone.type}`}`
                : estRue
                  ? 'Retirer : impossible, la rue a des biens'
                  : 'Retirer : sortez d’abord ses zones',
              icone: 'archiver',
              onChoisir: () => void retirer(),
              danger: true,
              desactive: !retirable,
            },
          ]}
        />
      }
    >
      <p className="-mt-2 text-sm text-encre-douce">
        {libelleTypeZone(zone.type)}
        {zone.commune !== '' && ` · ${zone.commune}`}
        {ancetres.length > 0 && (
          <>
            {' · dans '}
            {ancetres
              .slice()
              .reverse()
              .map((a, rang) => (
                <span key={a.id}>
                  {rang > 0 && ', '}
                  <Link
                    to={`/plus/prospection/zones/${a.id}`}
                    className="font-medium text-accent-fort underline-offset-2 hover:underline"
                  >
                    {a.nom}
                  </Link>
                </span>
              ))}
          </>
        )}
      </p>

      {erreur !== null && <Message genre="erreur">{erreur}</Message>}

      <section
        aria-label={estRue ? 'La rue en chiffres' : 'La zone en chiffres'}
        className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5"
      >
        <dl className="grid grid-cols-4 gap-2">
          {(
            [
              ['biens', 'bien', synthese.biens],
              ['contacts', 'contact', synthese.contacts],
              ['mandats', 'mandat', synthese.mandats],
              ['ventes', 'vente', synthese.ventes],
            ] as const
          ).map(([pluriel, singulier, nombre]) => (
            <div key={pluriel} className="flex flex-col-reverse items-center text-center">
              <dt className="text-sm text-encre-douce">{nombre > 1 ? pluriel : singulier}</dt>
              <dd className="text-2xl font-bold text-encre tabular-nums">{nombre}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-encre-douce">
          {statuts.length > 0 && (
            <>
              <span className="sr-only">Biens par statut : </span>
              {statuts.map((s) => s.texte).join(' · ')}
              <br />
            </>
          )}
          {action === null ? 'Aucune action notée' : `Dernière action : ${action}`}
          {!estRue && enfants.length > 0 && (
            <>
              <br />
              Sous-zones comprises : les chiffres additionnent ceux de ses{' '}
              {accorder(enfants.length, 'zone')}.
            </>
          )}
        </p>
      </section>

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

      {estRue ? (
        <BiensDeLaRue zone={zone} aujourdhui={aujourdhui} />
      ) : (
        <section className="flex flex-col gap-3" aria-labelledby="sous-zones">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="sous-zones" className="text-lg font-semibold tracking-tight text-encre">
              {zone.type === 'secteur' ? 'Quartiers et rues' : 'Rues'}
            </h2>
            {enfants.length > 0 && (
              <Bouton variante="secondaire" icone="ajouter" onClick={() => setRegroupement(true)}>
                Regrouper des rues
              </Bouton>
            )}
          </div>
          {enfants.length === 0 ? (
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
            <ul className="rounded-2xl bg-surface p-1 ring-1 ring-bord md:p-2">
              {enfants.map((enfant) => (
                <LigneZone key={enfant.zone.id} noeud={enfant} aujourdhui={aujourdhui} />
              ))}
            </ul>
          )}
        </section>
      )}

      {zone.notes !== '' && (
        <Carte titre="Notes">
          <p className="text-base whitespace-pre-line text-encre">{zone.notes}</p>
        </Carte>
      )}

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
    </Page>
  )
}
