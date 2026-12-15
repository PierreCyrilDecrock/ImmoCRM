import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import ChoixSegmente from '../../components/ChoixSegmente'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import { lireModele, ordonnerModele, retablirModele } from './checklists'
import FenetreLigneModele from './FenetreLigneModele'
import {
  deplacerLigne,
  libelleCondition,
  libelleDelai,
  MODELES_CHECKLIST,
  rangSuivant,
  type LigneModele,
  type NomModele,
} from './regles-checklist'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; lignes: LigneModele[] }

/**
 * Réglages : les modèles de checklist (étape 2.5). La mise en vente, créée à la signature de
 * chaque mandat ; les pièces du dossier de vente, créées à l'ouverture de chaque vente. Chaque
 * ligne se renomme, se déplace, se retire (sauf les deux lignes de contrôle) ; on peut en
 * ajouter, ou revenir au modèle conseillé. Un changement vaut pour les prochains mandats et
 * les prochaines ventes : les checklists déjà créées ne bougent pas.
 */
export default function CarteModelesChecklists() {
  const { notifier } = useNotifications()
  const [modele, setModele] = useState<NomModele>('mise_en_vente')
  /** Le dernier modèle lu ; un autre modèle choisi s'affiche « en chargement » jusqu'à sa lecture. */
  const [lu, setLu] = useState<{ modele: NomModele; etat: Etat } | null>(null)
  const etat: Etat = lu !== null && lu.modele === modele ? lu.etat : { phase: 'chargement' }
  const [version, setVersion] = useState(0)
  const [fenetre, setFenetre] = useState<{ ligne: LigneModele | null } | null>(null)
  const [retablir, setRetablir] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const relire = () => setVersion((n) => n + 1)
  const description = MODELES_CHECKLIST.find((option) => option.valeur === modele)

  useEffect(() => {
    let actif = true
    void lireModele(exigerSupabase(), modele).then((resultat) => {
      if (!actif) return
      setLu({
        modele,
        etat: resultat.ok
          ? { phase: 'pret', lignes: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      })
    })
    return () => {
      actif = false
    }
  }, [modele, version])

  async function deplacer(lignes: LigneModele[], index: number, sens: -1 | 1) {
    const rangs = deplacerLigne(lignes, index, sens)
    if (rangs.length === 0) return
    setEnvoi(true)
    const resultat = await ordonnerModele(exigerSupabase(), rangs)
    setEnvoi(false)
    if (!resultat.ok) notifier('erreur', `Le déplacement a échoué. ${resultat.erreur.message}`)
    relire()
  }

  async function revenirAuConseille() {
    setEnvoi(true)
    const resultat = await retablirModele(exigerSupabase(), modele)
    setEnvoi(false)
    setRetablir(false)
    if (!resultat.ok) {
      notifier('erreur', `Le modèle n’a pas été rétabli. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Modèle conseillé rétabli')
    relire()
  }

  return (
    <Carte titre="Modèles de checklist">
      <div className="flex flex-col gap-4">
        <ChoixSegmente
          libelle="Modèle"
          options={MODELES_CHECKLIST}
          valeur={modele}
          onChange={(valeur) => setModele(valeur)}
        />
        <p className="text-sm text-encre-douce">
          {description?.aide} Vos changements valent pour les prochains mandats et les prochaines
          ventes ; les checklists déjà créées ne changent pas.
        </p>
        {etat.phase === 'chargement' ? (
          <EtatChargement />
        ) : etat.phase === 'erreur' ? (
          <Message genre="erreur">Le modèle n’a pas pu être lu. {etat.message}</Message>
        ) : (
          <ol className="-mx-2 divide-y divide-bord">
            {etat.lignes.map((ligne, index) => (
              <li key={ligne.id} className="flex items-center gap-1 px-2">
                <button
                  type="button"
                  onClick={() => setFenetre({ ligne })}
                  className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-1 py-1.5 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
                >
                  <span className="block text-base break-words text-encre">{ligne.libelle}</span>
                  <span className="block text-sm text-encre-douce">
                    {[
                      modele === 'mise_en_vente'
                        ? libelleDelai(ligne.delai_jours)
                        : libelleCondition(ligne.condition),
                      ligne.controle === 'annonce' ? 'Contrôle des mentions obligatoires' : null,
                      ligne.controle === 'diffusion' ? 'Bloquée pendant la rétractation' : null,
                      ligne.vigilance ? 'Vigilance' : null,
                    ]
                      .filter((morceau) => morceau !== null)
                      .join(' · ')}
                  </span>
                </button>
                <div className="flex shrink-0">
                  <Bouton
                    variante="sobre"
                    aria-label={`Monter « ${ligne.libelle} »`}
                    disabled={envoi || index === 0}
                    onClick={() => void deplacer(etat.lignes, index, -1)}
                  >
                    ↑
                  </Bouton>
                  <Bouton
                    variante="sobre"
                    aria-label={`Descendre « ${ligne.libelle} »`}
                    disabled={envoi || index === etat.lignes.length - 1}
                    onClick={() => void deplacer(etat.lignes, index, 1)}
                  >
                    ↓
                  </Bouton>
                </div>
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-col gap-2 md:flex-row">
          <Bouton
            variante="secondaire"
            icone="ajouter"
            disabled={etat.phase !== 'pret'}
            onClick={() => setFenetre({ ligne: null })}
          >
            Ajouter une ligne
          </Bouton>
          <Bouton variante="discret" disabled={envoi} onClick={() => setRetablir(true)}>
            Revenir au modèle conseillé
          </Bouton>
        </div>
      </div>

      {fenetre !== null && etat.phase === 'pret' && (
        <FenetreLigneModele
          modele={modele}
          ligne={fenetre.ligne}
          rang={rangSuivant(etat.lignes)}
          onFermer={() => setFenetre(null)}
          onFait={() => {
            setFenetre(null)
            relire()
          }}
        />
      )}
      <FenetreModale
        ouverte={retablir}
        titre="Revenir au modèle conseillé"
        onFermer={() => setRetablir(false)}
        pied={
          <>
            <Bouton pleineLargeur disabled={envoi} onClick={() => void revenirAuConseille()}>
              {envoi ? 'Enregistrement…' : 'Rétablir le modèle'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setRetablir(false)}>
              Annuler
            </Bouton>
          </>
        }
      >
        <p className="text-base text-encre">
          Les lignes que vous avez ajoutées ou modifiées dans « {description?.libelle} » seront
          remplacées par la liste conseillée. Les checklists déjà créées ne changent pas.
        </p>
      </FenetreModale>
    </Carte>
  )
}
