import { useEffect, useId, useRef, useState } from 'react'
import { CLASSES_CHAMP, descriptionChamp } from '../../components/champ-commun'
import EnveloppeChamp from '../../components/EnveloppeChamp'
import { chercherAdresses, LONGUEUR_MIN_RECHERCHE, type AdresseTrouvee } from './adresses'

/** Attente après la dernière frappe avant d'interroger le service (millisecondes). */
const ATTENTE_FRAPPE_MS = 300

type Props = {
  libelle: string
  valeur: string
  /** Code postal et ville déjà saisis : ils affinent les suggestions. */
  codePostal: string
  ville: string
  onChange: (valeur: string) => void
  /** Une suggestion choisie : adresse, code postal, ville et position. */
  onChoisir: (adresse: AdresseTrouvee) => void
  erreur?: string
  maxLength?: number
  placeholder?: string
}

/**
 * Le champ Adresse d'un bien, avec les suggestions du service public d'adresses (Base Adresse
 * Nationale) pendant la saisie. Seul le texte de l'adresse (et le code postal et la ville déjà
 * saisis) part vers le service. Choisir une suggestion remplit l'adresse, le code postal et la
 * ville, et donne la position du bien sur la carte. Sans réseau, le champ reste un champ
 * ordinaire. Au clavier : flèches pour parcourir, Entrée pour choisir, Échap pour fermer.
 */
export default function ChampAdresse({
  libelle,
  valeur,
  codePostal,
  ville,
  onChange,
  onChoisir,
  erreur,
  maxLength,
  placeholder,
}: Props) {
  const id = useId()
  const idListe = `${id}-suggestions`
  const [suggestions, setSuggestions] = useState<AdresseTrouvee[]>([])
  const [active, setActive] = useState(-1)
  const [ouverte, setOuverte] = useState(false)
  // Le texte réellement tapé : une valeur venue d'ailleurs (fiche ouverte, suggestion
  // choisie) ne déclenche pas de recherche.
  const [frappe, setFrappe] = useState<string | null>(null)
  const contexte = useRef({ codePostal, ville })
  useEffect(() => {
    contexte.current = { codePostal, ville }
  })

  useEffect(() => {
    if (frappe === null || frappe.trim().length < LONGUEUR_MIN_RECHERCHE) return
    const controleur = new AbortController()
    const attente = window.setTimeout(() => {
      void chercherAdresses(
        { adresse: frappe, ...contexteRecherche(contexte.current) },
        { limite: 5, autocompletion: true, signal: controleur.signal },
      ).then((resultat) => {
        if (controleur.signal.aborted) return
        setSuggestions(resultat.ok ? resultat.adresses : [])
        setActive(-1)
        setOuverte(resultat.ok && resultat.adresses.length > 0)
      })
    }, ATTENTE_FRAPPE_MS)
    return () => {
      window.clearTimeout(attente)
      controleur.abort()
    }
  }, [frappe])

  function choisir(adresse: AdresseTrouvee) {
    setOuverte(false)
    setSuggestions([])
    setFrappe(null)
    onChoisir(adresse)
  }

  const visible = ouverte && suggestions.length > 0
  const description = descriptionChamp(id, undefined, erreur)

  return (
    <div className="relative">
      <EnveloppeChamp id={id} libelle={libelle} erreur={erreur}>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={idListe}
          aria-activedescendant={visible && active >= 0 ? `${idListe}-${active}` : undefined}
          aria-invalid={erreur !== undefined || undefined}
          aria-describedby={description}
          autoComplete="off"
          className={CLASSES_CHAMP}
          value={valeur}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(evenement) => {
            onChange(evenement.target.value)
            setFrappe(evenement.target.value)
            if (evenement.target.value.trim().length < LONGUEUR_MIN_RECHERCHE) setOuverte(false)
          }}
          onBlur={() => window.setTimeout(() => setOuverte(false), 150)}
          onKeyDown={(evenement) => {
            if (!visible) return
            if (evenement.key === 'ArrowDown') {
              evenement.preventDefault()
              setActive((a) => (a + 1) % suggestions.length)
            } else if (evenement.key === 'ArrowUp') {
              evenement.preventDefault()
              setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1))
            } else if (evenement.key === 'Enter' && active >= 0) {
              const choisie = suggestions[active]
              if (choisie !== undefined) {
                evenement.preventDefault()
                choisir(choisie)
              }
            } else if (evenement.key === 'Escape') {
              evenement.preventDefault()
              setOuverte(false)
            }
          }}
        />
      </EnveloppeChamp>
      <ul
        id={idListe}
        role="listbox"
        aria-label="Adresses proposées"
        hidden={!visible}
        className="absolute inset-x-0 z-30 mt-1 overflow-hidden rounded-xl bg-surface shadow-lg ring-1 ring-bord"
      >
        {suggestions.map((suggestion, rang) => (
          <li
            key={`${suggestion.libelle}-${rang}`}
            id={`${idListe}-${rang}`}
            role="option"
            aria-selected={rang === active}
            // `onMouseDown` : le choix passe avant que le champ ne perde la main.
            onMouseDown={(evenement) => {
              evenement.preventDefault()
              choisir(suggestion)
            }}
            className={`flex min-h-11 cursor-pointer flex-col justify-center px-3 py-2 ${rang === active ? 'bg-accent-doux' : 'hover:bg-creux'}`}
          >
            <span className="text-encre">{suggestion.adresse}</span>
            <span className="text-sm text-encre-douce">
              {[suggestion.codePostal, suggestion.ville].filter((m) => m !== '').join(' ')}
            </span>
          </li>
        ))}
        <li
          role="presentation"
          className="border-t border-bord px-3 py-1.5 text-xs text-encre-douce"
        >
          Base Adresse Nationale
        </li>
      </ul>
    </div>
  )
}

/** Le code postal et la ville saisis ne servent que s'ils sont plausibles. */
function contexteRecherche(contexte: { codePostal: string; ville: string }): {
  code_postal?: string
  ville?: string
} {
  const codePostal = /^\d{5}$/.test(contexte.codePostal.trim()) ? contexte.codePostal.trim() : ''
  return { code_postal: codePostal, ville: contexte.ville.trim() }
}
