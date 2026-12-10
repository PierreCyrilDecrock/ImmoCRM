import { useState } from 'react'
import Bouton from '../../components/Bouton'
import FenetreModale from '../../components/FenetreModale'
import Icone from '../../components/Icone'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterDate } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { noterDemandeExpresse } from './mandats'
import { diffusionBloquee, finRetractation, JOURS_RETRACTATION, type Mandat } from './regles-mandat'

type Props = {
  mandat: Mandat
  aujourdhui: string
  onChangement: () => void
  /** Fiche archivée : le bandeau informe, sans la case. */
  lectureSeule?: boolean
}

/**
 * Bandeau orange d'un bien dont le mandat, signé hors établissement, est encore dans son
 * délai de rétractation de 14 jours : pas de diffusion avant la fin du délai. Il se lève
 * seulement en cochant « Demande expresse du vendeur », après confirmation.
 */
export default function BandeauDiffusion({
  mandat,
  aujourdhui,
  onChangement,
  lectureSeule = false,
}: Props) {
  const { notifier } = useNotifications()
  const [confirmation, setConfirmation] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  if (!diffusionBloquee(mandat, aujourdhui)) return null
  const fin = formaterDate(finRetractation(mandat.date_signature))

  async function lever() {
    setEnvoi(true)
    const resultat = await noterDemandeExpresse(exigerSupabase(), mandat.id, aujourdhui)
    setEnvoi(false)
    setConfirmation(false)
    if (!resultat.ok) {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Demande expresse notée : la diffusion est possible')
    onChangement()
  }

  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-xl bg-alerte-doux p-4 text-alerte ring-1 ring-alerte/20"
    >
      <div className="flex gap-3">
        <Icone nom="alerte" className="mt-0.5 size-5 shrink-0" />
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold">Diffusion bloquée jusqu’au {fin} inclus</p>
          <p className="text-sm text-encre">
            Mandat signé hors établissement le {formaterDate(mandat.date_signature)} : le vendeur
            peut se rétracter pendant {JOURS_RETRACTATION} jours. Pas d’annonce avant la fin du
            délai, sauf demande expresse du vendeur.
          </p>
        </div>
      </div>
      {!lectureSeule && (
        <label className="flex min-h-11 items-center gap-3 text-base text-encre">
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={false}
            onChange={() => setConfirmation(true)}
          />
          <span>Demande expresse du vendeur</span>
        </label>
      )}
      <FenetreModale
        ouverte={confirmation}
        titre="Demande expresse du vendeur"
        onFermer={() => setConfirmation(false)}
        pied={
          <>
            <Bouton pleineLargeur disabled={envoi} onClick={() => void lever()}>
              {envoi ? 'Enregistrement…' : 'Lever le blocage'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setConfirmation(false)}>
              Annuler
            </Bouton>
          </>
        }
      >
        <p className="text-base text-encre">
          Le vendeur a-t-il demandé, par écrit, que la diffusion commence avant le {fin} ? Gardez sa
          demande avec le mandat : elle sera notée à la date d’aujourd’hui.
        </p>
      </FenetreModale>
    </div>
  )
}
