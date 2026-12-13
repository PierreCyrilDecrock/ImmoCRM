import Message from '../../components/Message'
import { REGLE_PIGE } from './campagnes'

/** La règle du démarchage téléphonique, rappelée en tête des écrans de la pige (étape 1.3). */
export default function RegleDemarchage() {
  return (
    <Message genre="info">
      <span className="font-semibold">Pige et démarchage téléphonique. </span>
      {REGLE_PIGE}
    </Message>
  )
}
