import type { PointerEvent } from 'react'
import CartePipeline from '../../components/CartePipeline'
import { projetAcquereurEnLigne } from './en-ligne-acquereur'
import type { ProjetAcquereurAffiche } from './projets-acquereurs'

type Props = {
  affiche: ProjetAcquereurAffiche
  aujourdhui: string
  /** Fourni sur tablette et ordinateur : la poignée permet de glisser la carte. */
  onSaisir?: (evenement: PointerEvent<HTMLButtonElement>) => void
  estompee?: boolean
}

/** Carte d'un projet acquéreur dans le pipeline. */
export default function CarteProjetAcquereur({
  affiche,
  aujourdhui,
  onSaisir,
  estompee = false,
}: Props) {
  return (
    <CartePipeline
      {...projetAcquereurEnLigne(affiche, aujourdhui)}
      onSaisir={onSaisir}
      estompee={estompee}
    />
  )
}
