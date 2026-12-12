import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import ChoixSegmente from '../components/ChoixSegmente'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import Page from '../components/Page'
import { lireObjectifs, type Objectif } from '../features/objectifs/objectifs'
import { lireCleIndicateur, listeIndicateur } from '../features/tableau-de-bord/dossiers-indicateur'
import { objectifDeLAnnee } from '../features/tableau-de-bord/effort'
import {
  bornesPeriode,
  lireDossiers,
  lirePeriode,
  PERIODES,
  type ClePeriode,
  type Dossier,
} from '../features/tableau-de-bord/pilotage'
import { dateDuJour } from '../lib/dates'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; dossiers: Dossier[]; objectif: Objectif | null }

/**
 * La liste des dossiers qui composent un chiffre du tableau de bord (étape 3.3) : par exemple
 * les ventes des « honoraires en attente d'acte », ou les estimations perdues d'une période.
 * Chaque ligne ouvre la fiche du dossier. L'adresse porte l'indicateur et la période
 * (`#/plus/tableau-de-bord/attente-acte?periode=12m`) : le retour du navigateur ramène au
 * tableau de bord sur la même période.
 */
export default function DossiersIndicateur() {
  const aujourdhui = dateDuJour()
  const { cle: texteCle } = useParams()
  const cle = lireCleIndicateur(texteCle)
  const [parametres, setParametres] = useSearchParams()
  const clePeriode = lirePeriode(parametres.get('periode'))
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireDossiers(client, aujourdhui), lireObjectifs(client)]).then(
      ([dossiers, objectifs]) => {
        if (!actif) return
        if (!dossiers.ok) {
          setLecture({ phase: 'erreur', message: dossiers.erreur.message })
          return
        }
        setLecture({
          phase: 'pret',
          dossiers: dossiers.donnees,
          objectif: objectifs.ok ? objectifDeLAnnee(objectifs.donnees, aujourdhui) : null,
        })
      },
    )
    return () => {
      actif = false
    }
  }, [aujourdhui])

  const liste = useMemo(
    () =>
      lecture.phase !== 'pret' || cle === null
        ? null
        : listeIndicateur(cle, lecture.dossiers, clePeriode, aujourdhui, lecture.objectif),
    [lecture, cle, clePeriode, aujourdhui],
  )

  const retour = { vers: `/plus/tableau-de-bord?periode=${clePeriode}`, libelle: 'Tableau de bord' }

  if (cle === null) {
    return (
      <Page titre="Indicateur inconnu" retour={retour}>
        <Message genre="erreur">Cet indicateur n'existe pas. Revenez au tableau de bord.</Message>
      </Page>
    )
  }

  const periode = bornesPeriode(clePeriode, aujourdhui)
  const vide = liste !== null && liste.groupes.every((groupe) => groupe.lignes.length === 0)

  return (
    <Page titre={liste?.titre ?? 'Dossiers'} retour={retour}>
      {lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les dossiers n'ont pas pu être lus. {lecture.message}</Message>
      ) : liste === null ? (
        <EtatChargement />
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-base text-encre">{liste.resume}</p>
            <p className="text-sm text-encre-douce">{liste.explication}</p>
          </div>
          {liste.selonPeriode && (
            <div className="flex flex-col gap-1.5">
              <ChoixSegmente
                libelle="Période"
                options={PERIODES.map((p) => ({
                  valeur: p.cle,
                  libelle: p.court,
                  annonce: p.long,
                }))}
                valeur={clePeriode}
                onChange={(valeur: ClePeriode) =>
                  setParametres({ periode: valeur }, { replace: true })
                }
              />
              <p className="text-xs text-encre-douce">Sur {periode.libelle}.</p>
            </div>
          )}
          {vide ? (
            <EtatVide titre="Aucun dossier">
              Aucun dossier ne compose ce chiffre
              {liste.selonPeriode ? ` sur ${periode.libelle}` : ' pour le moment'}.
            </EtatVide>
          ) : (
            liste.groupes
              .filter((groupe) => groupe.lignes.length > 0)
              .map((groupe) => (
                <section key={groupe.titre} className="flex flex-col gap-2">
                  <h2 className="text-base font-semibold text-encre">
                    {groupe.titre}{' '}
                    <span className="font-normal text-encre-douce">({groupe.lignes.length})</span>
                  </h2>
                  <Liste>
                    {groupe.lignes.map((ligne) => (
                      <LigneListe
                        key={ligne.cle}
                        titre={ligne.titre}
                        titreFiche={ligne.titre}
                        detail={ligne.detail}
                        detailSurDeuxLignes
                        fin={ligne.fin ?? undefined}
                        vers={ligne.vers ?? undefined}
                      />
                    ))}
                  </Liste>
                </section>
              ))
          )}
        </>
      )}
    </Page>
  )
}
