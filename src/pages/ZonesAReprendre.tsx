import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import Page from '../components/Page'
import CarteReprise from '../features/zones/CarteReprise'
import { useZones } from '../features/zones/lecture-zones'
import { useReprise } from '../features/zones/lecture-reprise'
import type { ElementReprise } from '../features/zones/reprise'
import {
  CLE_RUES_ECARTEES,
  ecrireRuesEcartees,
  lireRuesEcartees,
  phraseResteAConvertir,
  separerEcartees,
} from '../features/zones/reprise'
import { reintegrerZone, zonesEcartees } from '../features/zones/zones'
import Bouton from '../components/Bouton'
import { useNotifications } from '../components/notifications-contexte'
import { exigerSupabase } from '../lib/supabase'
import { accorder } from '../lib/nombres'

/**
 * Zones à convertir (étape I.3, adresse `/zones/reprise`) : chaque secteur et chaque quartier
 * d'avant devient une zone dessinée, **en place** (même identifiant, même nom, mêmes notes : les
 * campagnes suivent). Une proposition de contour est faite pour chacun ; rien n'est appliqué
 * sans « Valider ». Un secteur se reprend avant ses quartiers. Les campagnes rattachées à une
 * rue donnent une zone « Rue … » à créer. L'ancien écran Zones fonctionne comme avant.
 */
export default function ZonesAReprendre() {
  const navigate = useNavigate()
  const { lecture: zones, relire: relireZones } = useZones()
  const { lecture, relire: relireReprise } = useReprise(zones.phase === 'pret' ? zones.zones : null)
  const [reportees, setReportees] = useState<ReadonlySet<string>>(new Set())
  const { notifier } = useNotifications()
  const [erreurReintegration, setErreurReintegration] = useState<string | null>(null)
  // Les rues refusées n'ont aucune zone à archiver : le choix reste sur l'appareil.
  const [ruesEcartees, setRuesEcartees] = useState<ReadonlySet<string>>(() => {
    try {
      return lireRuesEcartees(window.localStorage.getItem(CLE_RUES_ECARTEES))
    } catch {
      return new Set()
    }
  })
  const gardeRues = (suite: Set<string>) => {
    setRuesEcartees(suite)
    try {
      window.localStorage.setItem(CLE_RUES_ECARTEES, ecrireRuesEcartees(suite))
    } catch {
      // Sans stockage, le choix dure le temps de la page.
    }
  }

  const dessinees = useMemo(
    () =>
      zones.phase === 'pret'
        ? zones.zones.filter((z) => z.type === 'zone' && z.archived_at === null)
        : [],
    [zones],
  )

  const fil = [{ libelle: 'Zones', vers: '/zones' }, { libelle: 'Zones à convertir' }]
  const SOUS_TITRE =
    'Chaque secteur et chaque quartier devient une zone dessinée sur la carte. Rien n’est appliqué sans votre validation.'
  const enTete = <EnTetePage titre="Zones à convertir" fil={fil} sousTitre={SOUS_TITRE} />

  if (zones.phase === 'erreur' || lecture.phase === 'erreur') {
    const message =
      zones.phase === 'erreur' ? zones.message : lecture.phase === 'erreur' ? lecture.message : ''
    return (
      <Page titre="Zones à convertir" enTete={enTete}>
        <Message genre="erreur">Les zones n’ont pas pu être lues. {message}</Message>
      </Page>
    )
  }
  if (zones.phase !== 'pret' || lecture.phase !== 'pret') {
    return (
      <Page titre="Zones à convertir" enTete={enTete}>
        <EtatChargement />
      </Page>
    )
  }

  const { points } = lecture
  const { restants: plan, ecartes: ruesEcartes } = separerEcartees(lecture.plan, ruesEcartees)
  const ecarteesArchivees = zonesEcartees(zones.zones)
  const nbEcartees = ecarteesArchivees.length + ruesEcartes.length
  const total = plan.elements.length + dessinees.length
  const reporter = (cle: string, reportee: boolean) =>
    setReportees((avant) => {
      const suite = new Set(avant)
      if (reportee) suite.add(cle)
      else suite.delete(cle)
      return suite
    })
  const retoucher = (element: ElementReprise) =>
    navigate(`/carte?reprendre=${encodeURIComponent(element.cle)}`)
  const reintegrerArchivee = async (id: string) => {
    setErreurReintegration(null)
    const resultat = await reintegrerZone(exigerSupabase(), id)
    if (!resultat.ok) {
      setErreurReintegration(resultat.erreur.message)
      return
    }
    notifier('succes', `« ${resultat.donnees.nom} » est de nouveau à convertir.`)
    convertie()
  }
  const reintegrerRue = (zoneId: string) => {
    const suite = new Set(ruesEcartees)
    suite.delete(zoneId)
    gardeRues(suite)
  }
  const convertie = () => {
    relireZones()
    relireReprise()
  }

  return (
    <Page
      titre="Zones à convertir"
      enTete={
        <EnTetePage
          titre="Zones à convertir"
          fil={fil}
          sousTitre={
            plan.elements.length === 0
              ? SOUS_TITRE
              : `${phraseResteAConvertir(plan.elements.length, total)}. ${SOUS_TITRE}`
          }
        />
      }
    >
      {plan.elements.length === 0 ? (
        <EtatVide
          icone="lieu"
          titre="Plus rien à convertir"
          action={
            <LienBouton icone="carte" vers="/carte" variante="secondaire">
              Voir la carte
            </LienBouton>
          }
        >
          Tous les secteurs et quartiers sont des zones dessinées.
        </EtatVide>
      ) : (
        <div className="flex flex-col gap-4">
          <Message genre="info">
            La zone garde son nom, ses notes et ses campagnes. Son contour est celui des biens
            placés de la zone, élargi de 30 m : validez-le à l’œil, ou retouchez-le sur la carte.
            Les rues d’un secteur ou d’un quartier se détachent, et l’appartenance se déduira des
            contours.
          </Message>
          {plan.elements.map((element) => (
            <CarteReprise
              key={element.cle}
              element={element}
              plan={plan}
              points={points}
              zones={zones.zones}
              reportee={reportees.has(element.cle)}
              onReporter={reporter}
              onRetoucher={retoucher}
              onConvertie={convertie}
              onEcarterRue={(zoneId) => gardeRues(new Set(ruesEcartees).add(zoneId))}
              onEcartee={convertie}
            />
          ))}
        </div>
      )}

      {nbEcartees > 0 && (
        <section className="flex flex-col gap-2" aria-label="Zones écartées">
          <h2 className="text-lg font-bold tracking-tight text-encre">Zones écartées</h2>
          <p className="text-sm text-encre-douce">
            Vous avez choisi de ne pas les reprendre. Rien n’a été supprimé : réintégrez-en une et
            elle revient dans la liste à convertir.
          </p>
          {erreurReintegration !== null && <Message genre="erreur">{erreurReintegration}</Message>}
          <ul className="flex flex-col gap-2 text-base text-encre">
            {ecarteesArchivees.map((zone) => (
              <li key={zone.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{zone.nom}</span>
                <span className="text-encre-douce">
                  · {zone.type === 'secteur' ? 'Secteur' : 'Quartier'}
                </span>
                <Bouton variante="discret" onClick={() => void reintegrerArchivee(zone.id)}>
                  Réintégrer
                </Bouton>
              </li>
            ))}
            {ruesEcartes.map((element) => (
              <li key={element.cle} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{element.nom}</span>
                <span className="text-encre-douce">· Rue, aucune zone créée</span>
                <Bouton variante="discret" onClick={() => reintegrerRue(element.zoneId)}>
                  Réintégrer
                </Bouton>
              </li>
            ))}
          </ul>
        </section>
      )}

      {plan.ruesRestees.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Rues qui gardent leurs campagnes">
          <h2 className="text-lg font-bold tracking-tight text-encre">
            Campagnes qui restent sur une rue
          </h2>
          <p className="text-sm text-encre-douce">
            Une rue de moins de trois biens placés ne donne pas de zone : ses campagnes restent
            rattachées à la rue (elles s’affichent « Rue … ») et fonctionnent comme avant.
          </p>
          <ul className="flex flex-col gap-1 text-base text-encre">
            {plan.ruesRestees.map((rue) => (
              <li key={rue.rueId}>
                <Link
                  to={`/zones/${rue.rueId}`}
                  className="font-medium text-accent-texte underline-offset-2 hover:underline"
                >
                  {rue.nom}
                </Link>
                <span className="text-encre-douce">
                  {' '}
                  · {accorder(rue.biensPlaces, 'bien')} placé{rue.biensPlaces > 1 ? 's' : ''} ·{' '}
                  {rue.campagnes.map((c) => c.nom).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dessinees.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Zones reprises">
          <h2 className="text-lg font-bold tracking-tight text-encre">Zones reprises</h2>
          <p className="text-sm text-encre-douce">
            Les zones dessinées : celles que vous avez converties ou tracées. Elles se retrouvent
            sur la carte, et leur fiche s’ouvre d’ici.
          </p>
          <ul className="flex flex-col gap-1 text-base text-encre">
            {dessinees.map((zone) => (
              <li key={zone.id}>
                <Link
                  to={`/zones/${zone.id}`}
                  className="font-medium text-accent-texte underline-offset-2 hover:underline"
                >
                  {zone.nom}
                </Link>
                <span className="text-encre-douce">
                  {' '}
                  · {accorder(zones.syntheses.get(zone.id)?.biens ?? 0, 'bien')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  )
}
