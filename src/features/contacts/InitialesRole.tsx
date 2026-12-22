import { useRef } from 'react'
import Icone from '../../components/Icone'
import { useArrivee } from '../../components/vol'
import type { TeinteRole } from './ligne-contact'

const COULEURS: Record<TeinteRole, string> = {
  vendeur: 'bg-vendeur-doux text-vendeur',
  acquereur: 'bg-acquereur-doux text-acquereur',
  prospect: 'bg-creux text-encre-douce',
}

type Props = {
  /** Les initiales ; vides : le dessin du téléphone tient la place (relance sans contact). */
  initiales: string
  /** La teinte, d'après le rôle (`teinteRole`). */
  teinte: TeinteRole
  /** Le rôle en clair, en bulle au survol (la couleur ne le dit pas seule). */
  role?: string
  /** `grande` : en tête de la fiche (12 px de plus au téléphone, 64 px dès la tablette). */
  taille?: 'normale' | 'grande'
}

/**
 * Les initiales d'un contact dans une pastille ronde de 40 px, colorée selon son rôle :
 * vendeur en bleu nuit, acquéreur en orange brûlé (couleurs qui portent un sens, étape H.1),
 * les autres en gris. Purement décoratives : le nom et le rôle sont lus ailleurs dans la ligne.
 */
export default function InitialesRole({ initiales, teinte, role, taille = 'normale' }: Props) {
  const pastille = useRef<HTMLSpanElement>(null)
  // Seule la grande pastille, en tête de fiche, arrive depuis la ligne touchée.
  const sansRef = useRef<HTMLSpanElement>(null)
  useArrivee(taille === 'grande' ? pastille : sansRef, 'image')
  return (
    <span
      ref={pastille}
      aria-hidden="true"
      title={role}
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${
        taille === 'grande' ? 'size-13 text-lg md:size-16 md:text-xl' : 'size-10 text-sm'
      } ${COULEURS[teinte]}`}
    >
      {initiales === '' ? <Icone nom="telephone" className="size-4" /> : initiales}
    </span>
  )
}
