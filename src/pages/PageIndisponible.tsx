import Bouton from '../components/Bouton'
import Message from '../components/Message'
import Page from '../components/Page'

/**
 * Une page qui n'a pas pu s'afficher : le plus souvent, son chargement a échoué (réseau
 * coupé, ou nouvelle version publiée depuis l'ouverture). Recharger suffit.
 */
export default function PageIndisponible() {
  return (
    <Page titre="Page indisponible">
      <Message genre="erreur">
        Cette page n’a pas pu être chargée. Vérifiez le réseau, puis rechargez l’application.
      </Message>
      <Bouton onClick={() => window.location.reload()}>Recharger</Bouton>
    </Page>
  )
}
