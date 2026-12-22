# Préparer les jeux de données supplémentaires de la carte

`preparer.ts` fabrique les fichiers de `public/donnees-couches/`. **Il se lance à la main, sur votre ordinateur** (Node 22.18 ou plus récent, aucune dépendance), jamais dans la CI ni au chargement du site. Il ne lit que des fichiers que vous avez téléchargés. Il utilise les contours de `public/donnees-territoire/` (préparés d'abord par `scripts/donnees-territoire/`).

`node scripts/donnees-couches/preparer.ts --aide` liste les options.

## Ventes passées (DVF)

Télécharger, pour chaque commune et chaque année voulue, le fichier géolocalisé : `https://files.data.gouv.fr/geo-dvf/latest/csv/<année>/communes/69/<code commune>.csv` (une soixantaine de communes pour la Métropole, environ 100 Ko chacune). Les ranger en `dvf/2023/69149.csv`, `dvf/2024/69149.csv`, etc.

```
node scripts/donnees-couches/preparer.ts dvf --dvf ~/telechargements/dvf --millesime 2023-2025
```

Les ventes de plusieurs logements, les prix hors de 500 à 20 000 €/m² et les surfaces sous 9 m² sont écartés. Seules des médianes (à partir de 5 ventes du même type) sont écrites : **jamais une vente, une adresse ni une parcelle** (conditions d'utilisation de DVF).

## Logement (Insee)

Télécharger « Logement en 2023 » (insee.fr, page 9061333, `base_ic_logement_2023_xlsx.zip`), enregistrer en CSV (séparateur point-virgule) l'onglet `IRIS_2023` et l'onglet `COM_2023_non_irisees` (on peut ne garder que les lignes du Rhône), puis :

```
node scripts/donnees-couches/preparer.ts logement --logement iris.csv,communes.csv
```

## DPE par commune

Fichier `dpe-france-communes-2026.csv` de la fiche « Diagnostics de performance énergétique (DPE) des logements en France, agrégats par commune, département et région 2026 » (data.gouv.fr).

```
node scripts/donnees-couches/preparer.ts dpe --dpe dpe-france-communes-2026.csv
```

## Parcelles d'une commune

Télécharger les parcelles de la commune (`https://cadastre.data.gouv.fr/bundler/cadastre-etalab/communes/<code>/geojson/parcelles`, fichier compressé à décompresser), puis :

```
node scripts/donnees-couches/preparer.ts parcelles --parcelles parcelles.json --commune 69149
```

Le script écrit `parcelles/<code>.json` et met à jour `parcelles/index.json` (les communes proposées sur la carte). Un fichier fait environ 1,5 Mo (200 Ko compressés) : ne préparer que vos communes.

## Après la préparation

Relire `public/donnees-couches/LISEZ-MOI.md` (dates, tailles), puis lancer `npm run lint`, `npm run test` et `npm run build`. **Ne rien ajouter qui vienne de vos fiches** : ces fichiers sont publics.
