# Carte du secteur en deux onglets

Référence de la refonte de la page « Carte du secteur » (maquette [maquettes/carte-deux-onglets.html](maquettes/carte-deux-onglets.html), validée par Pierre-Cyril le 21/12/2026). Aucune migration, rien de nouveau en base.

## Les deux onglets

Le choix est gardé dans l'adresse (`/carte?onglet=donnees`) ; **Prospection** est l'onglet par défaut. Les anciennes adresses de la carte (`?tracer=<id>`, `?couche=iris&zone=<id>`, « Nouvelle zone sur la carte » depuis Zones et Campagnes) ouvrent toutes l'onglet Prospection.

### Prospection : créer et visualiser les zones et les biens

- Ordinateur : un panneau à gauche (« Nouvelle zone sur la carte », recherche d'une zone ou d'une rue, « Afficher sur la carte » : Zones et Biens, « Filtrer les biens » (puces Situation et Type de bien, avec leur nombre), « Mes zones ») et la carte sur toute la hauteur restante. Pendant un tracé, le panneau de gauche devient celui du tracé (décompte en direct, nom, boutons), comme avant.
- Sur la carte, des outils flottants : « Tracer », « Ma position », le compte des biens et des zones. Au téléphone et à la tablette, « Filtres » ouvre le même panneau dans une feuille, la légende reste sur la carte et le tracé garde sa barre du bas.
- **Ce qui se touche** : les biens (leur résumé, « Ouvrir la fiche », « Itinéraire » : à garder pour le terrain). Les contours des zones sont un fond, sans clic ; les découpages officiels ne sont plus dessinés ici (ils sont dans l’onglet Données et statistiques). **Écart avec la maquette**, où rien n'était cliquable : retirer le clic sur les biens supprimerait l'accès à la fiche et à l'itinéraire depuis la carte ; il suffit de passer `interactive: false` aux points de `CarteSecteur.tsx` pour le retirer.
- « Mes zones » : clic sur une ligne = même geste que l'ancien filtre « Zone » (la zone est surlignée, les biens hors zone sont estompés) ; la flèche ouvre la fiche de la zone.

- **« À une date »** (étape J.11) : un curseur, sous la carte, recolore les biens selon leur situation à une date passée, de fin de mois en fin de mois depuis le 31/12/2026. Un bandeau l'indique et tout ce qui crée ou modifie est masqué ; « Revenir à aujourd'hui » rend la carte du jour. Règles : [historique.md](historique.md), « La carte à une date passée ».

### Données et statistiques : le seul onglet dont la carte se clique

- À gauche : la **couche** (Communes, IRIS ; « Parcelles cadastrales » est annoncée, pas encore choisissable), l'**indicateur** de coloration (Population, Part de propriétaires, Densité, Mes biens), « Superposer » (Mes zones, Mes biens) et une liste « Choisir dans la liste » (même geste que le clic, au clavier et au doigt).
- Au centre : la carte colorée par classes de même effectif (5 teintes, légende avec le minimum et le maximum ; gris clair = valeur inconnue). Le survol donne le nom, **le clic sélectionne**, un clic dans le vide efface.
- À droite : le **détail** de l'élément (habitants, densité, mes biens, surface, part de propriétaires, mes zones concernées) et « **Créer une zone depuis ce contour** ». Ce bouton ouvre l'onglet Prospection **en mode tracé, contour déjà fermé et nommé** : on le retouche, on l'enregistre ou on abandonne. Le contour d'une zone est un seul polygone sans trou (`zones-dessinees.md`) : le plus grand morceau de l'élément est repris, simplifié à 160 sommets au plus sans se croiser (`contourDepuisElement`), et un message le dit quand tout n'est pas repris.
- Au téléphone et à la tablette : « Couches » ouvre le panneau en feuille ; un clic sur un élément ouvre son détail en feuille.
- Données : celles de l'étape I.6 (`public/donnees-territoire/`, Métropole de Lyon). Les chiffres sont des estimations calculées (population, part de propriétaires) : pas de revenu ni de logements vacants, la licence des fichiers INSEE bruts n'étant pas nommée (voir `zones-dessinees.md`).

## Où est le code

| Fichier | Rôle |
| --- | --- |
| `src/pages/CarteProspection.tsx` | La page : chargement des biens et des zones, en-tête, onglets, placement des biens |
| `src/features/carte/OngletProspection.tsx` | L'onglet Prospection (ancienne page, remise en page) |
| `src/features/carte/PanneauProspection.tsx` | Le panneau de gauche de l'onglet Prospection |
| `src/features/carte/carte-passee.ts` (+ test), `lecture-passe.ts`, `use-carte-passee.ts`, `BandeauDate.tsx` | La carte à une date passée : calcul, lecture unique, curseur et bandeau |
| `src/features/carte/OngletDonnees.tsx` | L'onglet Données et statistiques |
| `src/features/carte/PanneauDonnees.tsx`, `DetailElement.tsx` | Son panneau de gauche et le détail à droite |
| `src/features/carte/CarteDonnees.tsx` | La carte cliquable (Leaflet, chargée à la demande) |
| `src/features/carte/donnees-carte.ts` (+ test) | Le catalogue des couches, les indicateurs, la coloration, les zones touchées, le contour proposé : fonctions pures |
| `src/features/carte/hauteur-restante.ts` | La hauteur de la carte sous l'en-tête (partagée) |

## Ajouter une couche

1. Produire ses éléments au format `ElementDonnees` (`id`, `nom`, `sousTitre`, `polygones`, `rect`, `valeurs` par indicateur, `surfaceKm2`) : un chargeur qui lit le fichier (ou la source) et appelle une fonction comme `elementsDepuisUnites`.
2. L'ajouter à `COUCHES_DONNEES` (`etat: 'disponible'`, ses `indicateurs`) ; si elle a un indicateur nouveau, l'ajouter à `INDICATEURS` / `IdIndicateur`.
3. Brancher le chargeur dans `OngletDonnees.tsx` (aujourd'hui `useCoucheDecoupage`, qui lit communes et IRIS).

La liste, la coloration, la légende, le clic et le détail suivent sans autre changement. Le détail (`DetailElement.tsx`) affiche les tuiles d'`INDICATEURS` ; une couche de parcelles voudra y ajouter ses propres lignes (référence, usage, surface bâtie).

## Jeux de données à tester (étape I.10)

Dans le panneau de gauche des communes et des IRIS, la rubrique « Jeux de données à ajouter » permet de cocher des jeux ; chacun ajoute ses indicateurs à la liste de coloration et ses tuiles au détail, et ne se télécharge que s'il est coché (choix gardé sur l'appareil). Catalogue et indicateurs : `src/features/carte/jeux-donnees.ts` et `donnees-carte.ts`. Fichiers, sources, licences et poids : `public/donnees-couches/LISEZ-MOI.md`. Préparation : `scripts/donnees-couches/LISEZ-MOI.md`.

| Jeu | Échelle | Poids | Intérêt |
| --- | --- | --- | --- |
| Ventes passées (DVF) | communes, IRIS | 15 Ko | prix au m² réels, pour estimer et argumenter |
| Logement (Insee) | communes, IRIS | 15 Ko | vacance, maisons, parc ancien, ménages stables, fioul |
| Passoires thermiques (DPE) | communes | 2 Ko | argument de prospection (F et G) |
| Mon activité | communes, IRIS | 0 (calculé) | mandats, ventes, biens jamais contactés, part contactée |
| Parcelles cadastrales | couche à part, Oullins d'abord | 1,5 Mo (200 Ko compressés) par commune | contour et surface de chaque parcelle |

Non ajoutés (source ou licence à clarifier) : transports TCL (licence « domaine public / autre » à confirmer), équipements de la base permanente des équipements, permis de construire, zonage du PLU-H (licence Ouverte 2.0, à préparer à part).

## Parcelles cadastrales (ajoutées à l'étape I.10 ; la proposition d'origine est conservée ci-dessous)

- **Source** : le Plan cadastral informatisé de la DGFiP, republié par Etalab (« Cadastre », data.gouv.fr). Licence : **Licence Ouverte 2.0 d'Etalab** (réutilisation libre, y compris commerciale, avec mention de la source ; à reconfirmer sur la fiche data.gouv.fr avant toute reprise, la fiche n'ayant pas pu être lue depuis l'environnement de travail).
- **Taille** (relevée le 21/12/2026 sur `cadastre.data.gouv.fr`, fichier GeoJSON des parcelles d'une commune, compressé) : Oullins-Pierre-Bénite environ **0,6 Mo**, Lyon 8e environ **0,8 Mo**. Les 59 communes de la Métropole : de l'ordre de **30 à 40 Mo** compressés, donc **trop lourd pour le dépôt** (le dossier `public/donnees-territoire/` pèse 0,6 Mo en tout).
- **Appel direct depuis le navigateur** : le serveur ne renvoie pas d'en-tête CORS lors de nos essais, donc non utilisable tel quel depuis le site publié.
- **Proposition** : un script (comme `scripts/donnees-territoire/preparer.ts`) qui prépare **seulement les communes de l'utilisateur** (Oullins d'abord), allège les parcelles (références, surface, géométrie arrondie) et les publie en un fichier par commune, chargé **à la demande** à l'ouverture d'un IRIS (comme dans la maquette : « s'affichent à l'ouverture d'un IRIS »). Environ 0,3 à 0,5 Mo par commune une fois allégé. Aucune donnée de client dedans.
- **À décider** : communes à inclure ; ce qu'on affiche (référence cadastrale, surface, usage ? l'usage n'est pas dans le fichier des parcelles) ; et si l'on relie une parcelle à un bien (adresse → parcelle, hors périmètre de cette étape).
