import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Page from '../components/Page'

/**
 * Plus → Prospection : le travail de secteur. Les zones (étape 3.5) ; les campagnes et la
 * carte du secteur viendront s'y ajouter.
 */
export default function Prospection() {
  return (
    <Page titre="Prospection" retour={{ vers: '/plus', libelle: 'Plus' }}>
      <Liste>
        <LigneListe
          icone="lieu"
          titre="Zones"
          detailSurDeuxLignes
          detail="Secteurs, quartiers et rues : biens connus, contacts, dernière action, mandats et ventes"
          vers="/plus/prospection/zones"
        />
      </Liste>
    </Page>
  )
}
