import { useCallback, useMemo, useState } from 'react'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import GraphiqueColonnes from '../../components/GraphiqueColonnes'
import Onglets from '../../components/Onglets'
import TableauChiffres from '../../components/TableauChiffres'
import VientBientot from '../../components/VientBientot'
import { formaterDateCourte } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import { lireHistorique } from '../historique/lecture'
import { lirePhotos } from '../photos-chiffres/lecture-photos'
import { hautDeLAxe } from '../tableau-de-bord/effort'
import { useLectureGardee } from '../tableau-de-bord/lecture-gardee'
import { decalerMois, moisCourt, moisDe, moisLong } from '../tableau-de-bord/mois'
import { COMPTEURS_ZONE, progressionZone, type CompteurZone } from './progression'

type Props = {
  zoneId: string
  aujourdhui: string
}

/**
 * « Progression » d'une zone dessinée (étape J.10, lignes 33 et 34) : un relevé par mois, un
 * compteur à la fois, et un trait pointillé au premier relevé qui suit un nouveau tracé. Un
 * mois sans relevé est un trou.
 */
export default function ProgressionZone({ zoneId, aujourdhui }: Props) {
  const [compteur, setCompteur] = useState<CompteurZone>('biens')
  const lire = useCallback(
    async (id: string) => {
      const client = exigerSupabase()
      const [photos, lignes] = await Promise.all([
        // Un mois de plus que les douze montrés : de quoi dater un contour changé juste avant.
        lirePhotos(client, 'zone', `${decalerMois(moisDe(aujourdhui), -12)}-01`, id),
        lireHistorique(client, { objet: 'zones', ids: [id], champs: ['contour'] }),
      ])
      if (!photos.ok) return photos
      if (!lignes.ok) return lignes
      return { ok: true as const, donnees: { photos: photos.donnees, lignes: lignes.donnees } }
    },
    [aujourdhui],
  )
  const { lecture, reessayer } = useLectureGardee(zoneId, lire)
  const progression = useMemo(
    () =>
      lecture.phase === 'pret'
        ? progressionZone(lecture.donnees.photos, lecture.donnees.lignes, aujourdhui)
        : null,
    [lecture, aujourdhui],
  )

  if (progression === null) {
    return (
      <Carte titre="Progression">
        {lecture.phase === 'erreur' ? (
          <HistoriqueIllisible reessayer={reessayer} />
        ) : (
          <EtatChargement />
        )}
      </Carte>
    )
  }
  const { mois, releves, contoursApres } = progression
  if (releves < 2) {
    return (
      <Carte titre="Progression">
        <VientBientot titre={releves === 0 ? 'Premier relevé ce mois-ci' : 'Premier relevé fait'}>
          Les biens, contacts, mandats et ventes de la zone sont relevés une fois par mois, à
          l’ouverture de l’application. Le graphique apparaît dès le deuxième relevé.
        </VientBientot>
      </Carte>
    )
  }

  const choisi = COMPTEURS_ZONE.find(({ cle }) => cle === compteur) ?? COMPTEURS_ZONE[0]
  const haut = hautDeLAxe(Math.max(0, ...mois.map(({ valeurs }) => valeurs?.[compteur] ?? 0)))
  const marques = mois.flatMap(({ contours }) => contours)
  const jour = (date: string) => formaterDateCourte(date, aujourdhui)
  return (
    <Carte titre="Progression">
      <div className="flex flex-col gap-4">
        <Onglets
          libelle="Compteur"
          options={COMPTEURS_ZONE.map(({ cle, libelle }) => ({ valeur: cle, libelle }))}
          valeur={compteur}
          onChange={setCompteur}
        />
        <GraphiqueColonnes
          key={compteur}
          haut={haut}
          colonnes={mois.map(({ mois: cle, releveLe, valeurs, contours }) => ({
            cle,
            nom: moisCourt(cle),
            valeur: valeurs?.[compteur] ?? null,
            repere: contours.length > 0,
            phrase:
              valeurs === null || releveLe === null ? (
                `${moisLong(cle)} : pas de relevé`
              ) : (
                <>
                  Le {jour(releveLe)} :{' '}
                  <span className="font-semibold text-encre tabular-nums">
                    {accorder(valeurs[compteur], choisi?.singulier ?? '')}
                  </span>
                </>
              ),
          }))}
        />
        {marques.length > 0 && (
          <p className="flex items-start gap-2 text-sm text-encre-douce">
            <span
              aria-hidden="true"
              className="mt-0.5 h-4 shrink-0 border-l-2 border-dotted border-encre-douce"
            />
            <span>
              {marques.map(({ sens, jour: date }) => `Contour ${sens} le ${jour(date)}`).join(', ')}{' '}
              : à cet endroit, une partie de l’écart vient du nouveau tracé, pas de votre travail.
            </span>
          </p>
        )}
        {contoursApres.length > 0 && (
          <p className="text-sm text-encre-douce">
            Contour changé le {jour(contoursApres.at(-1)?.jour ?? aujourdhui)} : le prochain relevé
            en tiendra compte.
          </p>
        )}
        <TableauChiffres
          titre="Voir les chiffres par mois"
          entetes={['Mois', ...COMPTEURS_ZONE.map(({ libelle }) => libelle)]}
          lignes={mois.map(({ mois: cle, valeurs, contours }) => ({
            cle,
            cellules: [
              `${moisLong(cle)}${contours.length > 0 ? ` (contour ${contours.at(-1)?.sens})` : ''}`,
              ...COMPTEURS_ZONE.map(({ cle: c }) => valeurs?.[c] ?? 'Pas de relevé'),
            ],
          }))}
        />
      </div>
    </Carte>
  )
}
