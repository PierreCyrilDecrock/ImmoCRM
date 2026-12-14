import type { PointerEvent } from 'react'
import CartePipeline from '../../components/CartePipeline'
import { projetVendeurEnLigne } from './en-ligne-vendeur'
import type { ProjetVendeurAffiche } from './projets-vendeurs'

type Props = {
  affiche: ProjetVendeurAffiche
  aujourdhui: string
  /** Fourni sur tablette et ordinateur : la poignée permet de glisser la carte. */
  onSaisir?: (evenement: PointerEvent<HTMLButtonElement>) => void
  /** La carte est en train d'être glissée, ou enregistrée. */
  estompee?: boolean
}

/** Carte d'un projet vendeur dans le pipeline. Deux projets du même vendeur se distinguent par leur adresse. */
export default function CarteProjet({ affiche, aujourdhui, onSaisir, estompee = false }: Props) {
  return (
    <CartePipeline
      {...projetVendeurEnLigne(affiche, aujourdhui)}
      onSaisir={onSaisir}
      estompee={estompee}
    />
  )
}
