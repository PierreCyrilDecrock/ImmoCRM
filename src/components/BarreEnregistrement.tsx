import BarreActionsFiche from './BarreActionsFiche'
import Bouton from './Bouton'

type Props = {
  /** Ce qui a changé : « 1 réglage modifié ». */
  texte: string
  /** Un enregistrement est en cours : les boutons attendent. */
  envoi: boolean
  onAnnuler: () => void
  onEnregistrer: () => void
}

function Contenu({ texte, envoi, onAnnuler, onEnregistrer }: Props) {
  return (
    <>
      <p role="status" className="min-w-0 flex-1 text-sm font-semibold text-encre">
        {texte}
      </p>
      <Bouton variante="discret" disabled={envoi} onClick={onAnnuler}>
        Annuler
      </Bouton>
      <Bouton variante="principal" disabled={envoi} onClick={onEnregistrer}>
        {envoi ? 'Enregistrement…' : 'Enregistrer'}
      </Bouton>
    </>
  )
}

/**
 * La barre d'enregistrement d'une page de réglages (étape G.5) : à n'afficher que quand une
 * valeur a changé, c'est elle qui porte le seul bouton bleu (règle 2). Au téléphone, elle prend
 * la place de la navigation du bas (`BarreActionsFiche`) ; sur tablette et ordinateur, elle est
 * collée en bas de la page, au-dessus du contenu qui défile. « Annuler » remet les valeurs
 * enregistrées.
 */
export default function BarreEnregistrement(props: Props) {
  return (
    <>
      <BarreActionsFiche libelle="Modifications à enregistrer">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Contenu {...props} />
        </div>
      </BarreActionsFiche>
      {/* L'attribut fait remonter les messages passagers au-dessus de la barre. */}
      <div
        data-barre-enregistrement
        className="sticky bottom-4 z-10 hidden items-center gap-3 rounded-2xl bg-surface/95 py-2 pr-2 pl-4 shadow-lg ring-1 ring-bord backdrop-blur-md md:mr-20 md:flex lg:mr-0"
      >
        <Contenu {...props} />
      </div>
    </>
  )
}
