import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Page from '../components/Page'

/**
 * Plus → Prospection : le travail de secteur. La carte du secteur (étape 3.7), les zones
 * (étape 3.5), les campagnes et la pige (étape 3.6).
 */
export default function Prospection() {
  return (
    <Page titre="Prospection" retour={{ vers: '/plus', libelle: 'Plus' }}>
      <Liste>
        <LigneListe
          icone="itineraire"
          titre="Carte"
          detailSurDeuxLignes
          detail="Chaque bien connu sur la carte, coloré selon sa situation : où prospecter"
          vers="/plus/prospection/carte"
        />
        <LigneListe
          icone="lieu"
          titre="Zones"
          detailSurDeuxLignes
          detail="Secteurs, quartiers et rues : biens connus, contacts, dernière action, mandats et ventes"
          vers="/plus/prospection/zones"
        />
        <LigneListe
          icone="objectif"
          titre="Campagnes"
          detailSurDeuxLignes
          detail="Boitage, porte-à-porte et appels : mode terrain, contacts venus, taux de retour, bilan"
          vers="/plus/prospection/campagnes"
        />
        <LigneListe
          icone="telephone"
          titre="Pige"
          detailSurDeuxLignes
          detail="Les annonces de particuliers saisies à la main, leurs appels et leurs rappels"
          vers="/plus/prospection/pige"
        />
      </Liste>
    </Page>
  )
}
