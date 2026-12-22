/**
 * Un grand chiffre qui monte de zéro à sa valeur : le texte affiché (« 42 500 € », « 3,5 % »,
 * « 248 ») est découpé autour de son nombre, qu'on réécrit au même format à chaque image.
 */
export function chiffreA(texte: string, part: number): string {
  const trouve = /\d+(?:[\s\u00a0\u202f]\d{3})*(?:,\d+)?/.exec(texte)
  if (trouve === null || part >= 1) return texte
  const [nombre] = trouve
  const separateur = /[\s\u00a0\u202f]/.exec(nombre)?.[0]
  const decimales = nombre.includes(',') ? nombre.length - nombre.indexOf(',') - 1 : 0
  const valeur = Number(nombre.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'))
  const [entier = '0', fraction] = (valeur * Math.max(0, part)).toFixed(decimales).split('.')
  const groupe = separateur === undefined ? entier : entier.replace(/\B(?=(\d{3})+$)/g, separateur)
  const ecrit = fraction === undefined ? groupe : `${groupe},${fraction}`
  return texte.slice(0, trouve.index) + ecrit + texte.slice(trouve.index + nombre.length)
}
