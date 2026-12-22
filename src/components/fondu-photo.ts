import { animer, mouvementReduit } from '../lib/mouvement'

/** En `ref` d'une photo : elle apparaît en fondu quand elle a fini de charger. */
export function fonduPhoto(photo: HTMLImageElement | null) {
  if (photo === null || photo.complete || mouvementReduit()) return
  photo.style.opacity = '0'
  const montrer = () => {
    photo.style.opacity = ''
    animer(photo, [{ opacity: 0 }, { opacity: 1 }])
  }
  photo.addEventListener('load', montrer, { once: true })
  photo.addEventListener('error', montrer, { once: true })
  return () => {
    photo.removeEventListener('load', montrer)
    photo.removeEventListener('error', montrer)
  }
}
