# Données de la couche des découpages

> **Les fichiers de données ne sont pas encore dans ce dossier** : ils sont produits par `scripts/donnees-territoire/preparer.ts`, lancé à la main. Tant qu'ils manquent, la carte affiche « Les limites n'ont pas pu être chargées » quand on choisit une couche, et le reste fonctionne. Le script réécrit ce fichier avec les tailles, la date et le millésime réels.

Ces fichiers sont affichés **comme un fond de carte** (communes, quartiers, IRIS). Ils sont **préparés à la main** par `scripts/donnees-territoire/preparer.ts` ; ils ne sont jamais produits par la CI ni au chargement du site. **Ils ne contiennent aucune donnée personnelle et rien qui vienne des fiches d'ImmoCRM.** Une zone dessinée ne dépend pas de ces découpages : ils ne sont écrits nulle part en base.

## Sources et licences

- **Contours des communes et des IRIS** : Métropole de Lyon, jeux « Communes de la Métropole de Lyon (à partir de 2024) » et « Contours IRIS Grande Echelle de la Métropole de Lyon » sur data.gouv.fr. Licence : **Licence Ouverte / Open Licence version 2.0** (Etalab). La redistribution et l'adaptation sont permises, à condition de citer la source et la date de mise à jour.
- **Quartiers** : aucun fichier (aucune source de quartiers choisie). Le sélecteur de la carte ne propose alors que Communes et IRIS.
- **Population et part de propriétaires** : Insee, recensement de la population 2023, base infracommunale (population ; logement). **Aucune licence n'est nommée sur ces fiches** ; les conditions générales de réutilisation de l'Insee demandent de citer la source et la date de mise à jour et de ne pas altérer les données. Pour cette raison, **le fichier brut de l'Insee n'est pas copié** : seuls deux chiffres calculés par IRIS (habitants, part de propriétaires) et leur somme par commune sont publiés. Ce sont des chiffres du recensement, non modifiés, regroupés par nous.

## Ce que contient ce dossier

Les tailles seront écrites ici par le script (budget : moins de 5 Mo au total).

Chaque fichier ne se charge que quand la couche correspondante est choisie sur la carte (et le fichier des IRIS à l'ouverture de la fiche d'une zone, pour estimer ses habitants).

- `communes.geojson`, `iris.geojson` (et `quartiers.geojson` s'il existe) : contours simplifiés ; propriétés `code`, `nom` (et `commune` pour un IRIS).
- `chiffres.json` : `code → [habitants, part des résidences principales occupées par leur propriétaire en %]`, pour les IRIS et les communes. Un chiffre absent (secret statistique) est `null`.
- `index.json` : les couches disponibles, le millésime et la mention affichée sur la carte.

## Millésime et dates

- Recensement : **2023**, géographie des IRIS au 1er janvier 2025.
- Fichiers téléchargés le **(à renseigner : le script l’écrit au premier lancement)**.
- Pour la date de dernière mise à jour de chaque jeu, voir sa fiche sur data.gouv.fr et sur insee.fr (à reporter ici à chaque préparation).

## Transformations

1. Les contours sont **simplifiés** (algorithme de Douglas-Peucker, tolérance 5 m) et leurs coordonnées arrondies à 5 décimales (environ 1 m).
2. Seules les propriétés `code`, `nom` et `commune` sont gardées.
3. Les chiffres sont joints par **code IRIS** ; ceux d'une commune sont la **somme** de ses IRIS (part de propriétaires = propriétaires ÷ résidences principales de tous ses IRIS).
4. La part de propriétaires est arrondie à l'entier.

## Mention à afficher

La carte affiche, dans son attribution : « Découpages : IGN, Métropole de Lyon (Licence Ouverte 2.0) · Chiffres : Insee, recensement de la population 2023, base infracommunale (calculs ImmoCRM, estimations) ».
Les estimations d'ImmoCRM (habitants d'une zone, nombre de biens dans une unité) sont signalées comme **estimées** et sont les nôtres, pas celles de l'Insee.

## Refaire la préparation

Voir `scripts/donnees-territoire/LISEZ-MOI.md`.
