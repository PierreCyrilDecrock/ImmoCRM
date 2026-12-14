import { useState } from 'react'
import Bouton from '../../components/Bouton'
import EtapesFenetre from '../../components/EtapesFenetre'
import FenetreModale from '../../components/FenetreModale'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { bienEssai } from '../biens/bien-essai'
import { contactEssai } from '../contacts/contact-essai'
import { DELAIS_PAR_DEFAUT } from '../relances/delais'
import { tacheEssai } from '../taches/tache-essai'
import {
  brouillonEchange,
  lienRetenu,
  optionsLien,
  type BrouillonEchange,
  type EtapeEchange,
} from './echange'
import EtapeCeQuiSestDit from './EtapeCeQuiSestDit'
import EtapeEtEnsuite from './EtapeEtEnsuite'
import EtapeQuiQuoi from './EtapeQuiQuoi'
import InviteEchange from './InviteEchange'

const ETAPES = ['Qui et quoi', 'Ce qui s’est dit', 'Et ensuite'] as const

/**
 * « Consigner un échange » (étape H.4) dans la page Composants : le champ de l'onglet
 * Activité, les étapes, et la fenêtre en trois étapes avec des données inventées. Rien
 * n'est lu ni enregistré.
 */
export default function ExemplesEchange() {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const camille = contactEssai({ prenom: 'Camille', nom: 'Fictif', temperature: 'chaud' })
  const coproprietaire = contactEssai({ id: 'exemple-hugo', prenom: 'Hugo', nom: 'Fictif' })
  const bien = bienEssai({ adresse: '12 rue de l’Exemple', code_postal: '', ville: '' })
  const relance = tacheEssai({
    id: 'exemple-relance',
    titre: 'Retour sur l’avis de valeur',
    echeance: aujourdhui,
    contact_id: camille.id,
  })
  const options = optionsLien({
    projets: [{ lien: { genre: 'vendeur', id: 'exemple-projet' }, bien, nom: null }],
    biens: [],
  })
  const [ouverte, setOuverte] = useState(false)
  const [etape, setEtape] = useState<EtapeEchange>(1)
  const [brouillon, setBrouillon] = useState<BrouillonEchange>(() =>
    brouillonEchange(camille, { date: aujourdhui, heure: '10:20' }),
  )
  const lien = lienRetenu(options, brouillon.lien, null)
  const close = brouillon.relanceGardee === relance.id ? null : relance
  const changer = (suivant: Partial<BrouillonEchange>) =>
    setBrouillon((actuel) => ({ ...actuel, ...suivant }))

  function ouvrir() {
    setEtape(1)
    setOuverte(true)
  }

  return (
    <div className="flex flex-col gap-5">
      <InviteEchange contact={camille} brouillon={false} onOuvrir={ouvrir} />
      <div className="flex flex-col gap-3">
        {([1, 2, 3] as const).map((numero) => (
          <EtapesFenetre key={numero} etapes={ETAPES} etape={numero} />
        ))}
      </div>
      <div>
        <Bouton variante="secondaire" onClick={ouvrir}>
          Ouvrir la fenêtre d’exemple
        </Bouton>
      </div>
      {ouverte && (
        <FenetreModale
          ouverte
          large
          suitClavier
          titre="Consigner un échange"
          onFermer={() => setOuverte(false)}
          actionEnTete={
            <span className="text-sm text-encre-douce max-sm:hidden">
              Brouillon gardé sur cet appareil
            </span>
          }
          sousEnTete={<EtapesFenetre etapes={ETAPES} etape={etape} />}
          pied={
            <div className="flex w-full items-center gap-2">
              <Bouton
                variante="discret"
                onClick={() => (etape === 1 ? setOuverte(false) : setEtape(etape === 3 ? 2 : 1))}
              >
                {etape === 1 ? 'Annuler' : '‹ Retour'}
              </Bouton>
              <span className="flex-1" />
              <Bouton
                onClick={() => {
                  if (etape < 3) {
                    setEtape(etape === 1 ? 2 : 3)
                    return
                  }
                  notifier('succes', 'Échange enregistré (exemple).')
                  setOuverte(false)
                }}
              >
                {etape < 3 ? 'Continuer' : 'Enregistrer l’échange'}
              </Bouton>
            </div>
          }
        >
          <div className="flex flex-col gap-5">
            {etape === 1 && (
              <EtapeQuiQuoi
                brouillon={brouillon}
                proposes={[camille, coproprietaire]}
                sansContactPermis
                options={options}
                lien={lien}
                aujourdhui={aujourdhui}
                erreurs={{}}
                onChange={changer}
                onChoisir={(contact, sansContact) =>
                  changer({ contact, sansContact: sansContact ?? false })
                }
                onEchec={() => undefined}
              />
            )}
            {etape === 2 && (
              <EtapeCeQuiSestDit
                brouillon={brouillon}
                lien={lien}
                aujourdhui={aujourdhui}
                candidate={relance}
                close={close}
                erreurs={{}}
                onChange={changer}
                onModifier={() => setEtape(1)}
              />
            )}
            {etape === 3 && (
              <EtapeEtEnsuite
                brouillon={brouillon}
                lien={lien}
                close={close}
                suite={null}
                tachesLues
                aujourdhui={aujourdhui}
                delais={DELAIS_PAR_DEFAUT}
                erreurs={{}}
                onChange={changer}
              />
            )}
          </div>
        </FenetreModale>
      )}
    </div>
  )
}
