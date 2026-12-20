# Préparer les données de la couche des découpages

Ce script fabrique les fichiers de `public/donnees-territoire/` (contours des communes et des IRIS, éventuellement des quartiers, et deux chiffres par IRIS). **Il se lance à la main, sur votre ordinateur** : jamais dans la CI, jamais au chargement du site. Il ne lit que les fichiers que vous avez téléchargés et n'envoie rien nulle part.

Il demande **Node 22.18 ou plus récent** (il lit le TypeScript directement) et n'ajoute aucune dépendance.

## 1. Télécharger les fichiers (dans un dossier hors du dépôt)

| Fichier | Où le trouver | Licence |
| --- | --- | --- |
| Contours des IRIS (GeoJSON) | service WFS de data.grandlyon.com, couche `ter_territoire.teriris_ge_latest` (« Contours IRIS Grande Echelle de la Métropole de Lyon ») | Licence Ouverte 2.0 |
| Contours des communes (GeoJSON) | même service, couche `adr_voie_lieu.adrcommunes_2024` (« Communes de la Métropole de Lyon et ses alentours ») | Licence Ouverte 2.0 |
| Population par IRIS | insee.fr, page « Population en 2023 » (numéro 9054332, fichier `base_ic_population_2023_xlsx.zip`) | aucune licence nommée : voir `public/donnees-territoire/LISEZ-MOI.md` |
| Logement par IRIS | insee.fr, page « Logement en 2023 » (numéro 9061333, fichier `base_ic_logement_2023_xlsx.zip`) | idem |
| Quartiers (GeoJSON), facultatif | seulement si vous avez une source ; aucune n'a été trouvée pour Oullins | à vérifier avant de s'en servir |

Les contours se téléchargent avec une adresse de ce type (à adapter à la couche) :

```
https://data.grandlyon.com/geoserver/metropole-de-lyon/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&outputFormat=application/json&SRSNAME=EPSG:4326&typeNames=metropole-de-lyon:ter_territoire.teriris_ge_latest
```

Les classeurs de l'Insee sont des fichiers Excel (plusieurs dizaines de Mo). Ouvrez chacun et **enregistrez en CSV** (séparateur point-virgule) l'onglet `IRIS_2023`, puis l'onglet `COM_2023_non_irisees` (les communes non découpées en IRIS : leur code à 5 chiffres est complété par `0000`). Vous pouvez ne garder que les lignes dont le code commence par `69` (Rhône), le script ignore le reste. Les contours et la base Insee doivent être de **la même géographie** (IRIS au 1er janvier 2025). Notez la date de téléchargement.

## 2. Lancer le script, depuis la racine du dépôt

```
node scripts/donnees-territoire/preparer.ts \
  --communes ~/telechargements/communes.geojson \
  --iris ~/telechargements/iris.geojson \
  --population ~/telechargements/pop-iris.csv,~/telechargements/pop-communes.csv \
  --logement ~/telechargements/log-iris.csv,~/telechargements/log-communes.csv \
  --filtre-communes communegl=true --exclure-communes 69123
```

`--filtre-communes communegl=true` ne garde que les communes de la Métropole (le fichier contient aussi ses voisines) ; `--exclure-communes 69123` écarte Lyon entière, qui doublonne ses neuf arrondissements. `--aide` liste toutes les options. Le script :

1. lit les tables de l'Insee et les joint par code IRIS (colonnes « Code géographique », « Population (princ) », « Résid principales (princ) » et « Résid princ occupées Propriétaires (princ) ») ;
2. simplifie les contours (tolérance de 5 m, réglable avec `--tolerance`) et ne garde que le code, le nom et la commune ;
3. écrit `communes.geojson`, `iris.geojson`, `quartiers.geojson` (si fourni), `chiffres.json`, `index.json` et `LISEZ-MOI.md` dans `public/donnees-territoire/`, puis affiche la taille de chaque fichier.

**Si une colonne ou une propriété a un autre nom** (un autre millésime, une autre source), le script le dit en listant ce qu'il a trouvé : donnez alors le bon nom avec `--col-iris`, `--col-pop`, `--col-rp`, `--col-prop` (Insee) ou `--prop-code-iris`, `--prop-nom-iris`, `--prop-code-commune`… (contours).

## 3. Vérifier, puis enregistrer

- Le script prévient s'il manque des chiffres pour certains IRIS (géographies différentes) ou si le total dépasse 5 Mo (préparer alors un département à la fois, ou augmenter `--tolerance`).
- Relire `public/donnees-territoire/LISEZ-MOI.md` : la date de téléchargement et le millésime doivent être exacts ; y reporter la date de dernière mise à jour de chaque fiche.
- Commiter les fichiers dans une pull request. **Ne rien y ajouter qui vienne de vos fiches** : ces fichiers sont publics.

## Les parties testées

Les fonctions pures (lecture du CSV, jointure, part de propriétaires, somme par commune, simplification, mise en couche, texte du LISEZ-MOI) sont dans `lib.ts` et testées dans `lib.test.ts` (`npm run test`).
