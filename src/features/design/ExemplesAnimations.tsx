import { useEffect, useRef, useState } from 'react'
import BoutonCopier from '../../components/BoutonCopier'
import ChampEtiquettes from '../../components/ChampEtiquettes'
import ChampSaisie from '../../components/ChampSaisie'
import JaugeTemperature from '../contacts/JaugeTemperature'
import { jaugeTemperature } from '../contacts/fiche-contact'
import BarreAvancement from '../../components/BarreAvancement'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Chiffre from '../../components/Chiffre'
import Compteur from '../../components/Compteur'
import EtatChargement from '../../components/EtatChargement'
import { useNotifications } from '../../components/notifications-contexte'
import CaseTache from '../taches/CaseTache'

/** Vitrine des animations qui se rejouent à la demande, avec des données inventées. */
export default function ExemplesAnimations() {
  const { notifier } = useNotifications()
  const [faite, setFaite] = useState(false)
  const [retards, setRetards] = useState(3)
  const [envoi, setEnvoi] = useState(false)
  const [charge, setCharge] = useState(true)
  const [chaud, setChaud] = useState(false)
  const [etiquettes, setEtiquettes] = useState(['investisseur', 'voisin'])
  const [erreur, setErreur] = useState<string>()
  const attente = useRef(0)
  useEffect(() => () => window.clearTimeout(attente.current), [])

  return (
    <Carte titre="Animations">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-encre-douce">
          Elles s’arrêtent si l’appareil demande moins de mouvement. Le détail est dans
          docs/design.md, rubrique « Animations ».
        </p>
        <div className="flex items-center gap-2">
          <CaseTache
            titre="Rappeler Camille Fictif"
            occupee={false}
            faite={faite}
            onCocher={() => setFaite((f) => !f)}
          />
          <span className={faite ? 'text-encre-douce line-through' : 'text-encre'}>
            Rappeler Camille Fictif
          </span>
        </div>
        <p className="flex items-center gap-2 text-3xl font-semibold text-encre">
          <Chiffre texte="42 500 €" nom="exemple" />
        </p>
        <BarreAvancement libelle="Exemple d’avancement" faites={retards} total={8} />
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-danger px-1.5 text-sm font-semibold text-sur-danger">
            <Compteur valeur={retards} />
          </span>
          <Bouton variante="secondaire" onClick={() => setRetards((n) => (n % 8) + 1)}>
            Un retard de plus
          </Bouton>
          <Bouton
            disabled={envoi}
            onClick={() => {
              setEnvoi(true)
              attente.current = window.setTimeout(() => {
                setEnvoi(false)
                notifier('succes', 'Enregistré (exemple).', {
                  libelle: 'Annuler',
                  onAction: () => undefined,
                })
              }, 900)
            }}
          >
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="discret" onClick={() => setCharge((c) => !c)}>
            {charge ? 'Montrer le contenu' : 'Recharger'}
          </Bouton>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-encre">06 39 98 00 00</span>
          <BoutonCopier valeur="06 39 98 00 00" quoi="le numéro d’exemple" />
          <Bouton variante="secondaire" onClick={() => setChaud((c) => !c)}>
            <JaugeTemperature jauge={jaugeTemperature(chaud ? 'chaud' : 'froid')} />
            {chaud ? 'Chaud' : 'Froid'}
          </Bouton>
        </div>
        <ChampEtiquettes
          libelle="Étiquettes d’exemple"
          etiquettes={etiquettes}
          onChange={setEtiquettes}
          ajouter={(actuelles, saisie) => [...new Set([...actuelles, saisie.trim()])]}
        />
        <form
          className="flex flex-col gap-2"
          onSubmit={(evenement) => {
            evenement.preventDefault()
            setErreur('Indiquez un nom.')
          }}
        >
          <ChampSaisie libelle="Nom d’exemple" erreur={erreur} />
          <Bouton type="submit" variante="secondaire">
            Créer sans nom
          </Bouton>
        </form>
        {charge ? (
          <EtatChargement libelle="Chargement d’exemple…" />
        ) : (
          <p className="text-encre">Le contenu arrive en fondu, à la place des silhouettes.</p>
        )}
      </div>
    </Carte>
  )
}
