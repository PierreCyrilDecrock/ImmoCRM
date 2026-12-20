# Préparer les données de la couche des découpages

Ce script fabrique les fichiers de `public/donnees-territoire/` (contours des communes et des IRIS, éventuellement des quartiers, et deux chiffres par IRIS). **Il se lance à la main, sur votre ordinateur** : jamais dans la CI, jamais au chargement du site. Il ne lit que les fichiers que vous avez téléchargés et n'envoie rien nulle part.

Il demande **Node 22.18 ou plus récent** (il lit le TypeScript directement) et n'ajoute aucune dépendance.

## 1. Télécharger les fichiers (dans un dossier hors du dépôt)

| Fichier | Où le trouver | Licence |
| --- | --- | --- |
| Contours des communes (GeoJSON) | data.gouv.fr, « Communes de la Métropole de Lyon (à partir de 2024) » | Licence Ouverte 2.0 |
| Contours des IRIS (GeoJSON) | data.gouv.fr, « Contours IRIS Grande Echelle de la Métropole de Lyon » | Licence Ouverte 2.0 |
| Population par IRIS (CSV) | insee.fr, « Population en 2023 », base infracommunale | aucune licence nommée : voir `public/donnees-territoire/LISEZ-MOI.md` |
| Logement par IRIS (CSV) | insee.fr, « Logement en 2023 », base infracommunale | idem |
| Quartiers (GeoJSON), facultatif | seulement si vous avez une source ; aucune n'a été trouvée pour Oullins | à vérifier avant de s'en servir |

Les contours et la base INSEE doivent être de **la même géographie** (IRIS au 1er janvier 2025). Notez la date de téléchargement et celle de dernière mise à jour de chaque fiche.

## 2. Lancer le script, depuis la racine du dépôt

```
node scripts/donnees-territoire/preparer.ts \
  --communes ~/telechargements/communes.geojson \
  --iris ~/telechargements/iris.geojson \
  --population ~/telechargements/base-ic-population-2023.csv \
  --logement ~/telechargements/base-ic-logement-2023.csv
```

`--aide` liste toutes les options. Le script :

1. lit les deux tables de l'INSEE et les joint par code IRIS (`P23_POP` pour la population, `P23_RP` et `P23_RP_PROP` pour les résidences principales et celles occupées par leur propriétaire) ;
2. simplifie les contours (tolérance de 5 m, réglable avec `--tolerance`) et ne garde que le code, le nom et la commune ;
3. écrit `communes.geojson`, `iris.geojson`, `quartiers.geojson` (si fourni), `chiffres.json`, `index.json` et `LISEZ-MOI.md` dans `public/donnees-territoire/`, puis affiche la taille de chaque fichier.

**Si une colonne ou une propriété a un autre nom** (les noms exacts se lisent dans la documentation de chaque fichier), le script le dit en listant ce qu'il a trouvé : donnez alors le bon nom avec `--col-iris`, `--col-pop`, `--col-rp`, `--col-prop` (INSEE) ou `--prop-code-iris`, `--prop-nom-iris`, `--prop-code-commune`… (contours). Le script ne comprend que les tables « larges » de l'INSEE (une ligne par IRIS) ; les fichiers « en ligne » de type `DS_RP_…` ne sont pas gérés.

## 3. Vérifier, puis enregistrer

- Le script prévient s'il manque des chiffres pour certains IRIS (géographies différentes) ou si le total dépasse 5 Mo (préparer alors un département à la fois, ou augmenter `--tolerance`).
- Relire `public/donnees-territoire/LISEZ-MOI.md` : la date de téléchargement et le millésime doivent être exacts ; y reporter la date de dernière mise à jour de chaque fiche.
- Commiter les fichiers dans une pull request. **Ne rien y ajouter qui vienne de vos fiches** : ces fichiers sont publics.

## Les parties testées

Les fonctions pures (lecture du CSV, jointure, part de propriétaires, somme par commune, simplification, mise en couche, texte du LISEZ-MOI) sont dans `lib.ts` et testées dans `lib.test.ts` (`npm run test`).
