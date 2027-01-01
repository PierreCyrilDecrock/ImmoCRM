import { useState } from 'react'
import Etiquette from '../../components/Etiquette'
import Icone from '../../components/Icone'
import { adresseBien } from '../biens/biens'
import { nomComplet } from '../contacts/contacts'
import type { Changement } from '../historique/fil-changements'
import LigneChangement from '../historique/LigneChangement'
import {
  horaireActivite,
  iconeTypeActivite,
  libelleTypeActivite,
  lignesCompteRenduVisite,
  type ActiviteAffichee,
} from './activites'
import { parJourMele } from './fil-mele'
import FormulaireActivite from './FormulaireActivite'
import {
  liensDeCarte,
  pastilleResultat,
  titreJourHistorique,
  type LiensHistorique,
} from './historique'

type Props = {
  activites: readonly ActiviteAffichee[]
  /** Les changements à mêler aux échanges, à leur jour (filtre « Changements » allumé). */
  changements?: readonly Changement[]
  aujourdhui: string
  /** Lien à ne pas changer dans la fenêtre d'une carte (la fiche affichée). */
  masquer?: 'contact' | 'bien'
  /** Le lien que la fiche est elle-même : jamais écrit sur une carte. */
  propre?: 'contact' | 'bien'
  /**
   * Le bien (ou la personne) de la fiche, que la phrase sous le titre dit une fois
   * (`liensHistorique`) : les cartes qui le portent ne le répètent pas.
   */
  taire?: LiensHistorique['taire']
  /** Appelé après une correction : l'historique se relit. */
  onChangement: () => void
}

/**
 * L'historique d'une fiche (étape D.6) : les activités groupées par jour (« Jeudi 13 novembre
 * · il y a 8 jours »), chacune en carte avec son dessin, son heure, son résultat en pastille
 * (« Pas de réponse », « Intéressé ») et son texte. Toucher une carte (« Corriger ») l'ouvre
 * pour la corriger ou la retirer du journal.
 */
export default function HistoriqueParJour({
  activites,
  changements = [],
  aujourdhui,
  masquer,
  propre = masquer,
  taire = { contact: null, bien: null },
  onChangement,
}: Props) {
  const [ouverte, setOuverte] = useState<ActiviteAffichee | null>(null)

  return (
    <>
      <ol className="flex flex-col gap-5">
        {parJourMele(activites, changements).map((jour) => (
          <li key={jour.date} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-encre-douce">
              {titreJourHistorique(jour.date, aujourdhui)}
            </h3>
            <ul className="flex flex-col gap-2">
              {jour.elements.map((element) => {
                if (element.genre === 'changement') {
                  return (
                    <LigneChangement key={element.changement.id} changement={element.changement} />
                  )
                }
                const affichee = element.echange
                const { activite, contact, bien } = affichee
                const pastille = pastilleResultat(activite)
                // Règle 4 : ni la fiche elle-même, ni son seul bien (ou sa seule personne).
                const montres = liensDeCarte({ contact, bien }, { propre }, taire)
                const liens = [
                  montres.contact === null ? null : nomComplet(montres.contact),
                  montres.bien === null ? null : adresseBien(montres.bien),
                ].filter((lien) => lien !== null)
                const visite = lignesCompteRenduVisite(activite)
                return (
                  <li key={affichee.id}>
                    <button
                      type="button"
                      onClick={() => setOuverte(affichee)}
                      className="flex w-full min-w-0 items-start gap-3 rounded-2xl bg-surface p-3 text-left ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-doux text-accent-fort">
                        <Icone nom={iconeTypeActivite(activite.type)} className="size-5" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-base font-semibold text-encre">
                            {libelleTypeActivite(activite.type)}
                          </span>
                          {pastille !== null && (
                            <Etiquette genre={pastille.genre}>{pastille.libelle}</Etiquette>
                          )}
                          <span className="ml-auto text-sm text-encre-douce tabular-nums">
                            {horaireActivite(activite)}
                          </span>
                          {/* Toute la carte s'ouvre ; le mot dit ce qu'elle permet (étape H.8). */}
                          <span
                            className="text-sm font-semibold text-accent-texte"
                            aria-hidden="true"
                          >
                            Corriger
                          </span>
                        </span>
                        {liens.length > 0 && (
                          <span className="block truncate text-sm text-encre-douce">
                            {liens.join(' · ')}
                          </span>
                        )}
                        {visite.length > 0 && (
                          <span className="block text-sm text-encre">
                            {visite.map(([nom, valeur]) => (
                              <span key={nom} className="block break-words">
                                <span className="font-medium">{nom} :</span> {valeur}
                              </span>
                            ))}
                          </span>
                        )}
                        {activite.compte_rendu !== '' && (
                          <span className="line-clamp-6 block text-base break-words whitespace-pre-wrap text-encre">
                            {activite.compte_rendu}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>

      {ouverte !== null && (
        <FormulaireActivite
          affichee={ouverte}
          verrouiller={masquer}
          onFermer={() => setOuverte(null)}
          onChangement={onChangement}
        />
      )}
    </>
  )
}
