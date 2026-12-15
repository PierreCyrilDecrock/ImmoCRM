import { useState } from 'react'
import ChoixSegmente from '../../components/ChoixSegmente'
import { APPAREILS_AGENDA, aideAppareil, type AppareilAgenda } from './aide-appareils'

/**
 * « Comment s'abonner » (onglet Agenda du téléphone, étape H.17) : les étapes pour l'appareil
 * choisi. L'iPhone est proposé d'abord, c'est l'appareil visé par la maquette.
 */
export default function AideAgenda() {
  const [appareil, setAppareil] = useState<AppareilAgenda>('iphone')
  const aide = aideAppareil(appareil)
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-base font-semibold text-encre">Comment s’abonner</h3>
      <ChoixSegmente
        libelle="Appareil"
        options={APPAREILS_AGENDA}
        valeur={appareil}
        onChange={setAppareil}
      />
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-encre-douce">
        {aide.etapes.map((etape) => (
          <li key={etape}>{etape}</li>
        ))}
      </ol>
      <p className="text-sm text-encre-douce">{aide.frequence}</p>
    </div>
  )
}
