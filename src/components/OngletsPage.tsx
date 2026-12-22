import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { animer } from '../lib/mouvement'
import Onglets from './Onglets'
import { ongletDeLAdresse, parametresAvecOnglet, PARAMETRE_ONGLET } from './onglets-page'

type Option<V extends string> = {
  valeur: V
  libelle: string
  /** Le nombre qui suit le libellé (« Tâches 3 ») ; rien tant qu'il n'est pas connu. */
  compteur?: number | null
  /** Le compteur signale un retard : en rouge (« Sans prochaine action 4 »). */
  retard?: boolean
  /** Un second nombre, gris (Alertes d'Aujourd'hui : celles à surveiller). */
  compteurSecond?: number | null
  /** Ce qu'entendent les lecteurs d'écran à la place des nombres. */
  annonce?: string
}

type Props<V extends string> = {
  /** Nom de l'ensemble, lu par les lecteurs d'écran (« Rubriques de la fiche »). */
  libelle: string
  options: readonly Option<V>[]
  /** L'onglet ouvert quand l'adresse n'en dit rien (la Vue d'ensemble d'une fiche). */
  defaut: V
  /** Le paramètre de l'adresse qui garde l'onglet (`onglet` par défaut). */
  parametre?: string
  /** Identifiant du panneau (unique dans la page). */
  id: string
  /** Le contenu de l'onglet ouvert. */
  children: (onglet: V) => ReactNode
}

/**
 * Les onglets d'une page (règle 2 des maquettes, étape H.1) : soulignés, avec un compteur,
 * gardés dans l'adresse (`?onglet=activite`), sans entrée d'historique à chaque clic. Au
 * téléphone, la rangée défile de côté avec un fondu au bord (`Onglets`).
 */
export default function OngletsPage<V extends string>({
  libelle,
  options,
  defaut,
  parametre = PARAMETRE_ONGLET,
  id,
  children,
}: Props<V>) {
  const [parametres, setParametres] = useSearchParams()
  const valeurs = options.map((option) => option.valeur)
  const onglet = ongletDeLAdresse(parametres.get(parametre), valeurs, defaut)
  // Le contenu entre du côté de l'onglet choisi.
  const rang = valeurs.indexOf(onglet)
  const panneau = useRef<HTMLDivElement>(null)
  const rangAvant = useRef(rang)
  useLayoutEffect(() => {
    if (rangAvant.current === rang) return
    const sens = rang > rangAvant.current ? 1 : -1
    rangAvant.current = rang
    animer(
      panneau.current,
      [
        { opacity: 0, translate: `${18 * sens}px 0` },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 260 },
    )
  }, [rang])
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Onglets
        libelle={libelle}
        forme="soulignee"
        options={options}
        valeur={onglet}
        onChange={(valeur) =>
          setParametres((actuels) => parametresAvecOnglet(actuels, valeur, defaut, parametre), {
            replace: true,
          })
        }
        panneau={id}
      />
      <div
        ref={panneau}
        id={id}
        role="tabpanel"
        aria-labelledby={`${id}-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {children(onglet)}
      </div>
    </div>
  )
}
