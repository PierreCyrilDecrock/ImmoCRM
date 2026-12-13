import { useState } from 'react'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import Liste from '../components/Liste'
import LigneListe from '../components/LigneListe'
import Page from '../components/Page'
import { seDeconnecter } from '../features/connexion/deconnexion'
import { useSession } from '../features/connexion/session-contexte'
import { libelleVersion, VERSION } from '../lib/version'

/**
 * Page « Plus » : le tableau de bord, la revue du vendredi, la prospection, le journal, les objectifs, Mon activité (formation, échéances, commissions et frais), les mandats, l'apparence, les réglages, le compte et la déconnexion. La page du
 * développeur, « Composants de l'interface », n'est pas dans ce menu : elle s'ouvre à son
 * adresse, `#/plus/composants`.
 */
export default function Plus() {
  const { session } = useSession()
  const [deconnexion, setDeconnexion] = useState(false)
  const courriel = session?.user.email

  function deconnecter() {
    setDeconnexion(true)
    // En cas de succès, l'écran de connexion remplace l'application.
    void seDeconnecter().finally(() => setDeconnexion(false))
  }

  return (
    <Page titre="Plus">
      <Liste>
        <LigneListe
          icone="tableauDeBord"
          titre="Tableau de bord"
          detailSurDeuxLignes
          detail="Effort, transformation, revenu, sources de contacts, hygiène"
          vers="/plus/tableau-de-bord"
        />
        <LigneListe
          icone="calendrier"
          titre="Revue du vendredi"
          detailSurDeuxLignes
          detail="Le parcours guidé de 20 minutes, et les revues passées"
          vers="/plus/revue"
        />
        <LigneListe
          icone="lieu"
          titre="Prospection"
          detailSurDeuxLignes
          detail="Zones, campagnes de boitage et de porte-à-porte, pige des annonces"
          vers="/plus/prospection"
        />
        <LigneListe
          icone="journal"
          titre="Journal"
          detailSurDeuxLignes
          detail="Appels, messages, visites et notes, du plus récent au plus ancien"
          vers="/plus/journal"
        />
        <LigneListe
          icone="objectif"
          titre="Objectifs"
          detailSurDeuxLignes
          detail="Honoraires visés : les ventes, mandats, estimations et contacts qu'il faut"
          vers="/plus/objectifs"
        />
        <LigneListe
          icone="euro"
          titre="Mon activité"
          detailSurDeuxLignes
          detail="Formation continue, échéances professionnelles, commissions et frais"
          vers="/plus/activite"
        />
        <LigneListe
          icone="cadenas"
          titre="Fiches inactives"
          detailSurDeuxLignes
          detail="Le tri du trimestre : relancer, anonymiser ou supprimer les fiches sans échange"
          vers="/plus/fiches-inactives"
        />
        <LigneListe
          icone="document"
          titre="Mandats"
          detailSurDeuxLignes
          detail="Désormais dans Biens : mandats en cours, leur date de fin ; mandats terminés"
          vers="/biens?vue=mandats"
        />
        <LigneListe
          icone="palette"
          titre="Apparence"
          detailSurDeuxLignes
          detail="Mode clair ou sombre, zoom ; thèmes : couleurs, police, taille, arrondis"
          vers="/plus/apparence"
        />
        <LigneListe
          icone="reglages"
          titre="Réglages"
          detail="Préférences de l'application"
          vers="/plus/reglages"
        />
      </Liste>
      <Carte titre="Compte">
        <div className="flex flex-col gap-4">
          {courriel !== undefined && (
            <p className="text-sm break-words text-encre-douce">Connecté : {courriel}</p>
          )}
          <Bouton variante="secondaire" pleineLargeur disabled={deconnexion} onClick={deconnecter}>
            {deconnexion ? 'Déconnexion…' : 'Se déconnecter'}
          </Bouton>
        </div>
      </Carte>
      <p className="text-center text-xs text-encre-douce">{libelleVersion(VERSION)}</p>
    </Page>
  )
}
