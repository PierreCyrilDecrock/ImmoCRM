# Données de la couche des découpages

Ces fichiers sont affichés **comme un fond de carte** (communes, quartiers, IRIS). Ils sont **préparés à la main** par `scripts/donnees-territoire/preparer.ts` ; ils ne sont jamais produits par la CI ni au chargement du site. **Ils ne contiennent aucune donnée personnelle et rien qui vienne des fiches d'ImmoCRM.** Une zone dessinée ne dépend pas de ces découpages : ils ne sont écrits nulle part en base.

## Sources et licences

- **Contours des communes et des IRIS** : Métropole de Lyon, service WFS de data.grandlyon.com, couches « Contours IRIS Grande Echelle de la Métropole de Lyon » (`ter_territoire.teriris_ge_latest`) et « Communes de la Métropole de Lyon et ses alentours (à partir de 2024) » (`adr_voie_lieu.adrcommunes_2024`, communes de la Métropole seulement, Lyon remplacée par ses neuf arrondissements). Licence : **Licence Ouverte / Open Licence version 2.0** (Etalab), d'après les fiches de ces jeux sur data.gouv.fr relues le 20/12/2026. La redistribution et l'adaptation sont permises, à condition de citer la source et la date de mise à jour.
- **Quartiers** : aucun fichier (aucune source de quartiers choisie). Le sélecteur de la carte ne propose alors que Communes et IRIS.
- **Population et part de propriétaires** : Insee, recensement de la population 2023, base infracommunale, « Population en 2023 » et « Logement en 2023 » (classeurs xlsx, onglets des IRIS et des communes non irisées, géographie au 1er janvier 2025, mis en ligne le 15/10/2026). **Aucune licence n'est nommée sur ces fiches** ; les conditions générales de réutilisation de l'Insee demandent de citer la source et la date de mise à jour et de ne pas altérer les données. Pour cette raison, **le fichier brut de l'Insee n'est pas copié** : seuls deux chiffres calculés par IRIS (habitants, part de propriétaires) et leur somme par commune sont publiés. Ce sont des chiffres du recensement, non modifiés, regroupés par nous.

## Ce que contient ce dossier

| Fichier | Taille |
| --- | --- |
| `communes.geojson` | 150 Ko |
| `iris.geojson` | 415 Ko |
| `chiffres.json` | 12 Ko |
| `index.json` | 1 Ko |
| **Total** | **578 Ko** |

Chaque fichier ne se charge que quand la couche correspondante est choisie sur la carte (et le fichier des IRIS à l'ouverture de la fiche d'une zone, pour estimer ses habitants).

- `communes.geojson`, `iris.geojson` (et `quartiers.geojson` s'il existe) : contours simplifiés ; propriétés `code`, `nom` (et `commune` pour un IRIS).
- `chiffres.json` : `code → [habitants, part des résidences principales occupées par leur propriétaire en %]`, pour les IRIS et les communes. Un chiffre absent (secret statistique) est `null`.
- `index.json` : les couches disponibles, le millésime et la mention affichée sur la carte.

## Millésime et dates

- Recensement : **2023**, géographie des IRIS au 1er janvier 2025.
- Fichiers téléchargés le **20/12/2026**.
- Pour la date de dernière mise à jour de chaque jeu, voir sa fiche sur data.gouv.fr et sur insee.fr (à reporter ici à chaque préparation).

## Transformations

1. Les contours sont **simplifiés** (algorithme de Douglas-Peucker, tolérance 5 m) et leurs coordonnées arrondies à 5 décimales (environ 1 m).
2. Seules les propriétés `code`, `nom` et `commune` sont gardées.
3. Les chiffres sont joints par **code IRIS** ; ceux d'une commune sont la **somme** de ses IRIS (part de propriétaires = propriétaires ÷ résidences principales de tous ses IRIS).
4. Les habitants et la part de propriétaires sont arrondis à l'entier (l'Insee les diffuse avec des décimales).

## Mention à afficher

La carte affiche, dans son attribution : « Contours : Métropole de Lyon (Licence Ouverte 2.0) · Chiffres : Insee, recensement de la population 2023, base infracommunale (calculs ImmoCRM, estimations) ».
Les estimations d'ImmoCRM (habitants d'une zone, nombre de biens dans une unité) sont signalées comme **estimées** et sont les nôtres, pas celles de l'Insee.

## Refaire la préparation

Voir `scripts/donnees-territoire/LISEZ-MOI.md`.
