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
 * Bandeau ambre d'un bien dont le mandat, signé hors établissement, est encore dans son
 * délai de rétractation de 14 jours : pas de diffusion avant la fin du délai. Il se lève
 * seulement par « Demande expresse écrite reçue » (maquette b07, étape H.11 ; avant : une case
 * à cocher), après confirmation.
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
      className="flex flex-col gap-3 rounded-xl bg-alerte-doux p-4 ring-1 ring-alerte/20 md:flex-row md:items-center md:gap-4"
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <Icone nom="alerte" className="mt-0.5 size-5 shrink-0 text-alerte" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-base font-semibold text-alerte">
            Diffusion bloquée jusqu’au {fin} inclus
          </p>
          <p className="text-sm text-encre">
            Mandat signé au domicile du vendeur le {formaterDate(mandat.date_signature)} : délai de
            rétractation de {JOURS_RETRACTATION} jours. Pas d’annonce avant, sauf demande expresse
            écrite du vendeur.
          </p>
        </div>
      </div>
      {!lectureSeule && (
        <div className="shrink-0">
          <Bouton variante="secondaire" icone="succes" onClick={() => setConfirmation(true)}>
            Demande expresse écrite reçue
          </Bouton>
        </div>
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
